module Sim.PowerPlant exposing
    ( DieselMode(..)
    , EngineMode(..)
    , Plant
    , Propulsion
    , automaticElectricNotice
    , batteryOutput
    , dieselModeLabel
    , dieselRoutingStatus
    , electricKnots
    , energyDraw
    , generatorOutput
    , propulsion
    , snorkelDepth
    , surfaceKnots
    , throttleDetent
    , throttleOrder
    , throttlePercent
    )

{-| The diesel-electric plant: how much the generator and battery can give,
the speeds they allow, battery charging and assist, and the energy each
second of running costs.
-}

import Sim.Equipment exposing (conditionFraction, operatingFraction)
import Sim.Finite as F
import Sim.Math as M exposing (cbrt)


surfaceKnots : Float
surfaceKnots =
    20.5


electricKnots : Float
electricKnots =
    16


snorkelDepth : Float
snorkelDepth =
    14


automaticElectricNotice : String
automaticElectricNotice =
    "Below snorkel depth. Switched to electric propulsion."


type EngineMode
    = Diesel
    | Electric


{-| Where the diesel's output goes: charging the battery, the shaft alone, or
the shaft with the battery's help.
-}
type DieselMode
    = Charge
    | Drive
    | Assist


dieselModeLabel : DieselMode -> String
dieselModeLabel mode =
    case mode of
        Charge ->
            "Charge"

        Drive ->
            "Drive"

        Assist ->
            "Battery assist"


{-| Only the system conditions the plant reads.
-}
type alias Plant a c =
    { a
        | engine : EngineMode
        , depth : Float
        , fuel : Float
        , battery : Float
        , systems : { c | diesel : Float, fuelTank : Float, batteryBank : Float, engine : Float, propeller : Float }
    }


{-| The diesel needs air, so it runs at snorkel depth or shallower.
-}
generatorOutput : Plant a c -> Float
generatorOutput s =
    if s.engine == Diesel && s.depth <= snorkelDepth && s.fuel > 0 then
        M.min (operatingFraction s.systems.diesel) (operatingFraction s.systems.fuelTank)

    else
        0


batteryOutput : Plant a c -> Float
batteryOutput s =
    if s.battery > 0 then
        operatingFraction s.systems.batteryBank

    else
        0


{-| The saved lever runs from -4 to 17; both directions reach full throttle.
-}
throttlePercent : Float -> Float
throttlePercent order =
    F.ratio (order * 100) (fullTravel order)
        |> Maybe.map (M.clamp -100 100)
        |> Maybe.withDefault 0


fullTravel : Float -> Float
fullTravel lever =
    if lever < 0 then
        4

    else
        17


throttleOrder : Float -> Float
throttleOrder percent =
    conditionFraction (percent * fullTravel percent)


{-| Moving a speed slider near zero engages its stop detent.
-}
throttleDetent : Float -> Float
throttleDetent speed =
    if M.abs speed <= 0.5 then
        0

    else
        speed


type alias Propulsion =
    { generator : Float, drive : Float, ahead : Float, astern : Float, chargeRate : Float, assistDrain : Float }


propulsion : Plant { a | dieselMode : DieselMode, targetSpeed : Float, silent : Bool } c -> Propulsion
propulsion s =
    let
        generator : Float
        generator =
            generatorOutput s

        battery : Float
        battery =
            batteryOutput s

        shaft : Float
        shaft =
            M.min (operatingFraction s.systems.engine) (operatingFraction s.systems.propeller)
    in
    case s.engine of
        Electric ->
            let
                drive : Float
                drive =
                    M.min battery shaft
            in
            { generator = generator, drive = drive, ahead = drive * electricKnots, astern = 4 * drive, chargeRate = 0, assistDrain = 0 }

        Diesel ->
            let
                submerged : Float
                submerged =
                    M.max 0 (M.min 1 ((s.depth - 1) * 0.25))

                rating : Float -> Float -> Float
                rating surface snorkeling =
                    surface + (snorkeling - surface) * submerged

                dieselRating : Float
                dieselRating =
                    rating surfaceKnots 13

                space : Float
                space =
                    M.max 0 (s.systems.batteryBank - s.battery)

                charging : Float
                charging =
                    if s.dieselMode == Charge && space > 0 then
                        operatingFraction s.systems.batteryBank

                    else
                        0

                reserve : Float
                reserve =
                    charging * M.min 1 (space * 0.5)

                drive : Float
                drive =
                    M.min generator shaft

                ( ahead, assistDrain ) =
                    if s.dieselMode == Assist && generator > 0 && battery > 0 then
                        let
                            genKnots : Float
                            genKnots =
                                drive * dieselRating

                            -- Shaft power goes roughly as speed cubed. Only demand above
                            -- the generator's capacity draws on the battery; both
                            -- sources share one motor.
                            combined : Float
                            combined =
                                combinedPropulsionSpeed genKnots (M.min battery shaft) electricKnots

                            assisted : Float
                            assisted =
                                M.min (shaft * rating 22 17) combined

                            demand : Float
                            demand =
                                M.min
                                    (if s.silent then
                                        3

                                     else
                                        assisted
                                    )
                                    (conditionFraction (M.max 0 (throttlePercent s.targetSpeed)) * assisted)
                        in
                        ( assisted, F.ratio (0.2 * M.max 0 (shaftPower demand - shaftPower genKnots)) (shaftPower electricKnots) |> Maybe.withDefault 0 )

                    else
                        let
                            allocated : Float
                            allocated =
                                generator * (dieselRating - reserve * (dieselRating - rating 18.5 9))
                        in
                        ( M.min (shaft * dieselRating) allocated, 0 )

                acceleration : Float
                acceleration =
                    if reserve > 0 || assistDrain > 0 then
                        F.ratio ahead dieselRating |> Maybe.withDefault 0

                    else
                        drive
            in
            { generator = generator, drive = acceleration, ahead = ahead, astern = 4 * drive, chargeRate = 0.12 * generator * charging, assistDrain = assistDrain }


dieselRoutingStatus : Plant { a | dieselMode : DieselMode } c -> Propulsion -> String
dieselRoutingStatus s plant =
    if not (M.truthy plant.generator) then
        ""

    else
        case s.dieselMode of
            Charge ->
                if plant.chargeRate > 0 then
                    "CHARGING"

                else if M.truthy (operatingFraction s.systems.batteryBank) then
                    "BATTERY FULL"

                else
                    "BATTERY OFFLINE"

            Drive ->
                "CHARGE OFF"

            Assist ->
                if not (M.truthy (batteryOutput s)) then
                    "ASSIST UNAVAILABLE"

                else if plant.assistDrain > 0 then
                    "BATTERY ASSIST ACTIVE"

                else
                    "BATTERY ASSIST READY"


{-| These speeds are magnitudes in knots. Use the same correctly rounded
cube as the linked energy and assist programs.
-}
shaftPower : Float -> Float
shaftPower speed =
    F.powerOf speed (F.literal 3) |> Maybe.withDefault 0


combinedPropulsionSpeed : Float -> Float -> Float -> Float
combinedPropulsionSpeed generatorKnots batteryFraction electricRating =
    cbrt (shaftPower generatorKnots + shaftPower (batteryFraction * electricRating))


{-| Patrol-scale energy per simulation second. The fixed load keeps the
lights, pumps and instruments running; propulsion follows a cubic
speed-power curve.
-}
energyDraw : Float -> Float -> Float -> { electric : Float, diesel : Float }
energyDraw speed chargeRate assistDrain =
    let
        ( electric, diesel ) =
            energyRates speed chargeRate assistDrain electricKnots surfaceKnots
    in
    { electric = electric, diesel = diesel }


energyRates : Float -> Float -> Float -> Float -> Float -> ( Float, Float )
energyRates speed chargeRate assistDrain electricRating surfaceRating =
    let
        knots : Float
        knots =
            M.abs speed

        demand : Float -> Float -> Float
        demand magnitude rating =
            F.ratio magnitude rating |> Maybe.map shaftPower |> Maybe.withDefault 0

        assist : Float
        assist =
            Maybe.withDefault 0 (F.ratio assistDrain 0.2) * demand electricRating surfaceRating
    in
    ( 0.009 + 0.18 * demand knots electricRating
    , 0.004 + 0.032 * M.max 0 (demand knots surfaceRating - assist) + 0.1 * chargeRate
    )
