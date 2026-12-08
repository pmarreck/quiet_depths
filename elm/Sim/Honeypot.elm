module Sim.Honeypot exposing (guideShips, setup, tallyAircraft, update)

{-| The mission owns the lure and relief clocks. Enemy aircraft and ships still
use the normal combat systems once they reach the player.
-}

import Sim.AirSupport exposing (AirSupport, Aircraft, Sortie(..))
import Sim.AircraftPhase exposing (Phase(..))
import Sim.HoneypotSortie as Sortie
import Sim.HoneypotState as State exposing (Operation)
import Sim.Math as M
import Sim.Mechanics as Mechanics exposing (LogKind(..))
import Sim.Ship as Ship exposing (Ship)
import Sim.Status exposing (Status(..))
import Sim.Systems as Systems
import Sim.Vessel exposing (Kind(..), Side(..), SurfaceShip(..))
import Sim.World exposing (World)


setup : World -> World
setup s =
    let
        escort : String -> String -> Float -> Float -> Float -> Ship
        escort id name x y attack =
            let
                ship : Ship
                ship =
                    Ship.fresh { id = id, name = name, kind = Surface Escort, x = x, y = y, heading = 180, speed = 0 }
            in
            { ship | military = Just True, side = Just Hostile, patrolSpeed = Just 0, attack = attack }
    in
    { s
        | ships = [ escort "lure-kite" "Kite" 0 2820 0, escort "lure-adder" "Adder" -320 2940 3, escort "lure-gannet" "Gannet" 320 3030 6 ]
        , honeypot = Just State.initial
        , heading = 180
        , targetHeading = 180
        , speed = 0
        , targetSpeed = 0
    }
        |> Mechanics.log "Surface here to draw out the aircraft. The enemy ships are to the north." Info


guideShips : World -> World
guideShips s =
    case s.honeypot |> Maybe.andThen .arrival of
        Just _ ->
            let
                track : { x : Float, y : Float }
                track =
                    s.airSupport.lastKnown
                        |> Maybe.map (\report -> { x = report.x, y = report.y })
                        |> Maybe.withDefault { x = s.x, y = s.y }

                guide : Ship -> Ship
                guide ship =
                    if 0 < ship.hull && ship.disabled /= Just True && ship.report == Nothing then
                        { ship | heading = Mechanics.bearing ship track, speed = 24.5 }

                    else
                        ship
            in
            { s | ships = List.map guide s.ships }

        Nothing ->
            s


launch : World -> World
launch s =
    let
        scout : String -> Float -> Float -> Aircraft
        scout id x y =
            { id = id
            , name = "Enemy aircraft"
            , x = x
            , y = y
            , altitude = 180
            , heading = Mechanics.bearing { x = x, y = y } s
            , speed = 64
            , hull = 100
            , phase = Approach
            , takeoffUntil = s.time
            , attack = 0
            , bank = 0
            , bombDropped = id /= "lure-air-1"
            , previous = Nothing
            , egress = Nothing
            }

        air : AirSupport
        air =
            s.airSupport
    in
    { s
        | aircraft =
            [ scout "lure-air-1" (s.x + 850) (s.y - 3050)
            , scout "lure-air-2" (s.x + 1190) (s.y - 3200)
            , scout "lure-air-3" (s.x + 1470) (s.y - 3360)
            ]
        , airSupport = { air | status = Airborne, launchAt = Just s.time }
    }
        |> markReport
        |> Mechanics.log "Enemy aircraft are airborne. Hold the ships well astern of the air search." Warning


markReport : World -> World
markReport s =
    let
        air : AirSupport
        air =
            s.airSupport
    in
    { s
        | airSupport =
            { air
                | lastKnown =
                    Just
                        { x = s.x
                        , y = s.y
                        , depth = Just s.depth
                        , heading = Just s.heading
                        , speed = Just s.speed
                        , time = s.time
                        , reason = Just "a surfaced sighting"
                        }
            }
    }


tallyAircraft : World -> World -> World
tallyAircraft before after =
    let
        downed : Int
        downed =
            List.length
                (List.filter
                    (\plane -> plane.hull <= 0 && List.any (\old -> old.id == plane.id && 0 < old.hull) before.aircraft)
                    after.aircraft
                )
    in
    if downed <= 0 then
        after

    else
        { after | aircraftDowned = Just (Maybe.withDefault 0 after.aircraftDowned + downed) }


update : Float -> Float -> World -> World
update dt previous s =
    case s.honeypot of
        Just state ->
            if s.status == Patrol then
                lure dt previous state s

            else
                s

        Nothing ->
            s


lure : Float -> Float -> Operation -> World -> World
lure dt previous old s =
    let
        exposed : Bool
        exposed =
            s.depth <= 2

        clearOfShips : Bool
        clearOfShips =
            List.all (\ship -> ship.hull <= 0 || 1450 <= Mechanics.distance s ship) s.ships

        ( state, launched ) =
            if not old.launched && exposed && clearOfShips then
                ( { old | launched = True }, launch s )

            else
                ( old, s )

        seeing : Bool
        seeing =
            exposed
                && (List.any (\plane -> 0 < plane.hull && Mechanics.distance launched plane < 2050) launched.aircraft
                        || ((state.arrival /= Nothing || launched.aircraftDowned /= Nothing)
                                && List.any (\ship -> 0 < ship.hull && Mechanics.distance launched ship < 3150) launched.ships
                           )
                   )

        suspicion : Float
        suspicion =
            if seeing then
                M.min 100 (previous + 12 * dt)

            else
                let
                    fade : Float
                    fade =
                        if s.depth < 14 then
                            1.9

                        else
                            2.5
                in
                M.max 0 (previous - fade * dt)

        spotted : World
        spotted =
            if exposed && state.launched then
                markReport { launched | alert = suspicion }

            else
                { launched | alert = suspicion }

        ( armed, noticed ) =
            if state.arrival == Nothing && 100 <= suspicion then
                ( { state | arrival = Just (s.time + 180) }
                , Mechanics.log "Enemy committed. Relief flight in three minutes. Keep suspicion at 50% or higher." Warning spotted
                )

            else
                ( state, spotted )
    in
    case armed.arrival of
        Nothing ->
            if armed.launched && not (enemiesAfloat noticed) then
                { noticed | honeypot = Just armed, status = Won }
                    |> Systems.addDebrief "The sub cleared the enemy force before relief was needed."

            else
                { noticed | honeypot = Just armed }

        Just arrival ->
            relief dt arrival armed noticed


enemiesAfloat : World -> Bool
enemiesAfloat s =
    List.any (\p -> 0 < p.hull) s.aircraft || List.any (\v -> 0 < v.hull) s.ships


relief : Float -> Float -> Operation -> World -> World
relief dt arrival op s =
    let
        enemiesRemain : Bool
        enemiesRemain =
            enemiesAfloat s
    in
    if enemiesRemain && s.alert < 50 then
        Systems.addDebrief "Enemy suspicion fell below 50%. The ambush lost its screen." { s | status = Compromised, honeypot = Just op }

    else
        let
            updateFlight : Operation -> World -> World
            updateFlight prepared patrol =
                let
                    ( covered, flown ) =
                        Sortie.advance dt prepared patrol
                in
                { flown | honeypot = Just covered }

            updated : World
            updated =
                if arrival <= s.time then
                    if List.isEmpty op.wings then
                        updateFlight { op | wings = Sortie.arriving s } (Mechanics.log "Relief flight overhead. Friendlies are making their first pass." Success s)

                    else
                        updateFlight op s

                else
                    { s | honeypot = Just op }
        in
        if s.time < arrival || enemiesRemain then
            updated

        else
            case op.clearAt of
                Nothing ->
                    { updated | honeypot = Maybe.map (\state -> { state | clearAt = Just s.time }) updated.honeypot }
                        |> Mechanics.log "The enemy force is down. All stations, stand by." Success

                Just clearAt ->
                    if clearAt + 7 <= s.time then
                        { updated | status = Won }
                            |> Systems.addDebrief "The sub held the enemy in the open until the relief flight cleared the area."

                    else
                        updated
