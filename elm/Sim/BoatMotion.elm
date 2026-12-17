module Sim.BoatMotion exposing (updateBoat)

{-| The boat's tick: propulsion, steering, depth keeping, the plant's fuel,
battery and air, the periscope, then the seabed (`Sim.SeabedContact`),
pressure, and the crew's work (`Sim.DamageControl`). The TypeScript mutates
one record in place; here each step takes the state the step before it left.
-}

import Sim.DamageControl exposing (Moving, crewWork, lose)
import Sim.Electrical as Electrical
import Sim.Equipment as Equipment
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics exposing (LogKind(..))
import Sim.PatrolTime as PatrolTime
import Sim.Periscope as Periscope
import Sim.PowerPlant as Plant exposing (EngineMode(..), Propulsion)
import Sim.Pressure as Pressure
import Sim.SeabedContact exposing (seabed)
import Sim.Status as Status
import Sim.Stored as Stored


{-| One tick of `dt` seconds. Returns the state and whether the diesel ran.
-}
updateBoat : Float -> Moving w -> ( Moving w, Bool )
updateBoat dt start =
    if start.water >= 70 || start.hull <= 0 then
        ( lose start, False )

    else
        let
            powered : Bool
            powered =
                Electrical.online start

            ready : Moving w
            ready =
                switchBelowSnorkel powered start

            power : Propulsion
            power =
                availablePower powered ready

            moved : Moving w
            moved =
                ready |> drive dt powered power |> keepDepth dt powered

            afloat : Moving w
            afloat =
                switchBelowSnorkel powered moved

            plantPower : Propulsion
            plantPower =
                if afloat.engine == moved.engine then
                    power

                else
                    availablePower (Electrical.online afloat) afloat

            diesel : Bool
            diesel =
                plantPower.generator > 0
        in
        afloat
            |> runPlant dt plantPower diesel
            |> Result.map (afterPlant dt diesel)
            |> unwrap diesel


availablePower : Bool -> Moving w -> Propulsion
availablePower powered boat =
    if powered then
        Plant.propulsion boat

    else
        { generator = 0, drive = 0, ahead = 0, astern = 0, chargeRate = 0, assistDrain = 0 }


switchBelowSnorkel : Bool -> Moving w -> Moving w
switchBelowSnorkel powered boat =
    -- During a blackout, an emergency diesel start waits for the intake to clear.
    if powered && boat.engine == Diesel && Plant.snorkelDepth < boat.depth then
        Mechanics.recordLog Plant.automaticElectricNotice Info { boat | engine = Electric }

    else
        boat


unwrap : Bool -> Result (Moving w) (Moving w) -> ( Moving w, Bool )
unwrap diesel result =
    case result of
        Ok s ->
            ( s, diesel )

        Err s ->
            ( s, False )


drive : Float -> Bool -> Propulsion -> Moving w -> Moving w
drive dt powered power s =
    let
        lever : Float
        lever =
            Equipment.conditionFraction (Plant.throttlePercent s.targetSpeed)

        order : Float
        order =
            M.clamp
                (if s.silent then
                    -3

                 else
                    -4
                )
                (if s.silent then
                    3

                 else
                    power.ahead
                )
                (lever
                    * (if lever < 0 then
                        power.astern

                       else
                        power.ahead
                      )
                )

        accelerating : Bool
        accelerating =
            M.sign order == M.sign (order - s.speed)

        change : Float
        change =
            dt
                * 0.35
                * (if accelerating && not (M.isZero order) then
                    power.drive

                   else
                    1
                  )

        speed : Float
        speed =
            s.speed + M.clamp (negate change) change (order - s.speed)

        turn : Float
        turn =
            Mechanics.delta s.targetHeading s.heading

        steering : Float
        steering =
            if powered then
                Equipment.operatingFraction s.systems.rudder

            else
                0

        direction : Float
        direction =
            if M.truthy speed then
                speed

            else if M.truthy s.targetSpeed then
                s.targetSpeed

            else
                1

        helm : Float
        helm =
            steering * M.clamp -1 1 (turn * 0.125) * M.sign direction

        rudder : Float
        rudder =
            F.endFade (s.rudder + M.clamp (negate dt * 1.8) (dt * 1.8) (helm - s.rudder))

        yaw : Float
        yaw =
            if M.truthy steering then
                rudderYaw speed rudder dt

            else
                0

        swing : Float
        swing =
            if M.sign yaw == M.sign turn && M.abs turn < M.abs yaw then
                turn

            else
                yaw
    in
    { s | speed = speed, rudder = rudder, heading = M.remainder (s.heading + swing + 360) 360 }


flowAtSpeed : Float -> Float
flowAtSpeed speed =
    F.ratio speed 5 |> Maybe.map M.tanh |> Maybe.withDefault 0


rudderYaw : Float -> Float -> Float -> Float
rudderYaw speed rudder dt =
    3 * flowAtSpeed speed * rudder * dt


planeFlow : Float -> Float
planeFlow speed =
    let
        flow : Float
        flow =
            flowAtSpeed speed
    in
    flow * flow


{-| Integrate vertical speed and depth alongside the horizontal speed, so
the compiled patrol can share the pitch sine and cosine.
-}
diveTravel : Float -> Float -> Float -> Float -> Float -> Float -> ( Float, Float, Float )
diveTravel verticalSpeed depth throughWater pitch buoyancy dt =
    let
        nextVertical : Float
        nextVertical =
            F.endFade (M.clamp -2.8 3.2 (verticalSpeed + (buoyancy + (negate throughWater * sin pitch - verticalSpeed) * 0.8) * dt))
    in
    ( nextVertical, F.endFade (M.clamp 0 330 (depth + nextVertical * dt)), throughWater * cos pitch )


keepDepth : Float -> Bool -> Moving w -> Moving w
keepDepth dt powered s =
    let
        error : Float
        error =
            s.targetDepth - s.depth

        v : Float
        v =
            s.verticalSpeed

        throughWater : Float
        throughWater =
            s.speed * 0.514444

        demand : Float
        demand =
            if M.isZero s.targetDepth && s.depth > 0 then
                M.min -4 error

            else
                error

        ballastAuthority : Float
        ballastAuthority =
            if powered then
                Equipment.operatingFraction s.systems.ballast

            else if M.isZero s.targetDepth then
                1

            else
                0

        ballast : Float
        ballast =
            F.endFade (s.ballast + M.clamp (negate dt * 0.24) (dt * 0.24) (ballastAuthority * M.clamp -1 1 (demand * 0.16 - v * 0.8) - s.ballast))

        planeAuthority : Float
        planeAuthority =
            if powered then
                Equipment.operatingFraction s.systems.planes

            else
                0

        planes : Float
        planes =
            F.endFade (s.planes + M.clamp (negate dt * 0.5) (dt * 0.5) (planeAuthority * M.clamp -0.55 0.55 (error * 0.09 - v * 0.65) * M.sign s.speed - s.planes))

        authority : Float
        authority =
            if M.truthy planeAuthority then
                planeFlow s.speed

            else
                0

        pitch : Float
        pitch =
            F.endFade (s.pitch + M.clamp (negate dt * 0.065) (dt * 0.065) (negate planes * authority * 0.54 - s.pitch))

        buoyancy : Float
        buoyancy =
            (if M.truthy ballastAuthority then
                ballast * 0.72

             else
                0
            )
                + s.water
                * 0.008

        ( verticalSpeed, depth, horizontal ) =
            diveTravel v s.depth throughWater pitch buoyancy dt

        ( x, y ) =
            Mechanics.project s.x s.y s.heading horizontal dt
    in
    { s
        | ballast = ballast
        , planes = planes
        , pitch = pitch
        , verticalSpeed =
            if M.isZero depth && verticalSpeed < 0 then
                0

            else
                verticalSpeed
        , depth = depth
        , x = x
        , y = y
    }


{-| The propeller, the noise, and the plant's fuel, battery and air. When both
energy reserves are spent, the patrol ends with `Err`.
-}
runPlant : Float -> Propulsion -> Bool -> Moving w -> Result (Moving w) (Moving w)
runPlant dt power diesel s =
    let
        powered : Bool
        powered =
            Electrical.online s

        prop : { rpm : Float, sigma : Maybe Float, cavitation : Float }
        prop =
            Mechanics.propellerState s.speed s.depth s.systems.propeller

        gunLoud : Float
        gunLoud =
            Maybe.map PatrolTime.timestamp s.gunLoudUntil |> Maybe.withDefault 0

        loud : Float
        loud =
            (if diesel then
                65

             else if not powered then
                1

             else
                8
            )
                + s.speed
                * s.speed
                * 0.39
                + (if s.flood > 0 then
                    12

                   else
                    0
                  )
                + prop.cavitation
                * 23
                - (if s.silent then
                    7

                   else
                    0
                  )

        noise : Float
        noise =
            M.clamp
                (if powered then
                    2

                 else
                    0.4
                )
                100
                (M.max loud
                    (if s.time < gunLoud then
                        80

                     else
                        0
                    )
                )

        draw : { electric : Float, diesel : Float }
        draw =
            Plant.energyDraw s.speed power.chargeRate power.assistDrain

        turning : Moving w
        turning =
            { s
                | propAngle =
                    M.remainder (Stored.read s.propAngle + Mechanics.angularSpeed prop.rpm * dt) (2 * pi)
                        |> Stored.signed
                        |> Maybe.withDefault s.propAngle
                , cavitation = Stored.fraction (F.endFade prop.cavitation)
                , propRpm = Stored.signed (F.endFade prop.rpm)
                , noise = noise
            }

        fed : Moving w
        fed =
            if diesel then
                { turning
                    | fuel = M.clamp 0 turning.systems.fuelTank (turning.fuel - dt * draw.diesel)
                    , battery = M.clamp 0 turning.systems.batteryBank (turning.battery + dt * (power.chargeRate - power.assistDrain))
                    , oxygen = M.clamp 0 100 (turning.oxygen + dt * 0.35)
                }

            else
                { turning
                    | fuel = M.min turning.fuel turning.systems.fuelTank
                    , battery =
                        if powered then
                            M.clamp 0 turning.systems.batteryBank (turning.battery - dt * draw.electric)

                        else
                            turning.battery
                    , oxygen =
                        let
                            drawAir : Float
                            drawAir =
                                dt * (0.024 + (1 - Equipment.operatingFraction turning.systems.oxygen) * 0.1)
                        in
                        M.clamp 0
                            100
                            (turning.oxygen
                                - (if not powered && turning.depth >= 2 then
                                    2 * drawAir

                                   else
                                    drawAir
                                  )
                            )
                }
    in
    if M.isZero fed.battery && M.isZero fed.fuel then
        Err (Mechanics.log "Ship’s power exhausted. Command recalled the patrol." Damage { fed | status = Status.Expired })

    else if not (Electrical.online fed) then
        case fed.unpoweredSince of
            Nothing ->
                Ok { fed | unpoweredSince = PatrolTime.at fed.time }

            Just _ ->
                Ok fed

    else
        Ok { fed | unpoweredSince = Nothing }


afterPlant : Float -> Bool -> Moving w -> Moving w
afterPlant dt diesel s =
    let
        surfacing : Moving w
        surfacing =
            if s.depth < 2 then
                { s | oxygen = M.clamp 0 100 (s.oxygen + dt * 0.45) }

            else
                s

        scoped : Moving w
        scoped =
            (if surfacing.depth > 15 || not (M.truthy (Equipment.operatingFraction surfacing.systems.periscope)) then
                Periscope.orderScope False surfacing

             else
                surfacing
            )
                |> Periscope.advanceScope dt

        pressed : Moving w
        pressed =
            Pressure.updatePressure dt (seabed dt scoped)
    in
    if pressed.status == Status.Lost then
        pressed

    else
        crewWork dt diesel pressed
