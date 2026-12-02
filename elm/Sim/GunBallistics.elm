module Sim.GunBallistics exposing (Aim, Target, advance, aim, dispersion, mount, muzzleSpeed)

{-| Deck-gun flight in game meters and seconds. A constant gravity term and
linear drag can be integrated over a tick and inverted over the same flight.
-}

import Sim.CombatGeometry exposing (wrap)
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.Ordnance exposing (Aloft, Round)


muzzleSpeed : Float
muzzleSpeed =
    600


drag : Float
drag =
    0.12


gravity : Float
gravity =
    9.81


type alias Aim =
    { bearing : Float, elevation : Float }


type alias Target =
    { x : Float, y : Float, altitude : Float, vx : Float, vy : Float, vz : Float }


dispersion : { a | daylight : Float, rain : Float, fog : Float, storm : Float } -> Float
dispersion weather =
    0.8 * (1 - weather.daylight) + 0.35 * weather.rain + 0.6 * weather.fog + 1.25 * weather.storm


mount : { a | x : Float, y : Float, heading : Float, depth : Float } -> Aloft
mount boat =
    let
        angle : Float
        angle =
            rad boat.heading
    in
    { x = boat.x + sin angle * 16, y = boat.y + cos angle * 16, altitude = 6 - boat.depth }


type alias Flight =
    { fraction : Float, distance : Float, drop : Float }


flight : Float -> Flight
flight seconds =
    let
        fraction : Float
        fraction =
            M.exp (-drag * seconds)

        distance : Float
        distance =
            -(M.expm1 (-drag * seconds)) / drag
    in
    { fraction = fraction
    , distance = distance
    , drop = gravity * (seconds - distance) / drag
    }


advance : Float -> Round -> Round
advance seconds round =
    let
        curve : Flight
        curve =
            flight seconds
    in
    { round
        | x = round.x + round.vx * curve.distance
        , y = round.y + round.vy * curve.distance
        , altitude = round.altitude + round.vz * curve.distance - curve.drop
        , vx = round.vx * curve.fraction
        , vy = round.vy * curve.fraction
        , vz = round.vz * curve.fraction - gravity * curve.distance
    }


aim : Aloft -> Target -> Maybe Aim
aim origin target =
    let
        offset : Float -> Aloft
        offset seconds =
            { x = target.x - origin.x + target.vx * seconds
            , y = target.y - origin.y + target.vy * seconds
            , altitude = target.altitude - origin.altitude + target.vz * seconds
            }

        reachable : Float -> Bool
        reachable seconds =
            let
                curve : Flight
                curve =
                    flight seconds

                point : Aloft
                point =
                    offset seconds
            in
            point.x ^ 2 + point.y ^ 2 + (point.altitude + curve.drop) ^ 2 <= (muzzleSpeed * curve.distance) ^ 2
    in
    firstWindow reachable 1
        |> Maybe.andThen
            (\( before, after ) ->
                let
                    seconds : Float
                    seconds =
                        converge reachable 20 before after

                    point : Aloft
                    point =
                        offset seconds

                    elevation : Float
                    elevation =
                        atan2 (point.altitude + (flight seconds).drop) (M.hypot2 point.x point.y) * 180 / pi
                in
                if -15 <= elevation && elevation <= 85 then
                    Just { bearing = wrap (atan2 point.x point.y * 180 / pi), elevation = elevation }

                else
                    Nothing
            )


firstWindow : (Float -> Bool) -> Int -> Maybe ( Float, Float )
firstWindow reachable tick =
    let
        seconds : Float
        seconds =
            toFloat tick / 4
    in
    if reachable seconds then
        Just ( seconds - 0.25, seconds )

    else if tick < 24 then
        firstWindow reachable (tick + 1)

    else
        Nothing


converge : (Float -> Bool) -> Int -> Float -> Float -> Float
converge reachable remaining before after =
    if remaining <= 0 then
        after

    else
        let
            middle : Float
            middle =
                (before + after) / 2
        in
        if reachable middle then
            converge reachable (remaining - 1) before middle

        else
            converge reachable (remaining - 1) middle after
