module Sim.GunBallistics exposing (Aim, Target, advance, aim, dispersion, mount, muzzleSpeed)

{-| Deck-gun flight in game meters and seconds. A constant gravity term and
linear drag can be integrated over a tick and inverted over the same flight.
-}

import Sim.CombatGeometry exposing (wrap)
import Sim.Finite as F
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
            F.ratio (negate (M.expm1 (-drag * seconds))) drag |> Maybe.withDefault seconds
    in
    { fraction = fraction
    , distance = distance
    , drop = F.ratio (gravity * (seconds - distance)) drag |> Maybe.withDefault (0.5 * gravity * seconds * seconds)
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
        , vx = F.endFade (round.vx * curve.fraction)
        , vy = F.endFade (round.vy * curve.fraction)
        , vz = F.endFade (round.vz * curve.fraction - gravity * curve.distance)
    }


square : Float -> Float
square n =
    n * n


degrees : Float -> Maybe Float
degrees angle =
    F.ratio (angle * 180) pi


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
            square point.x + square point.y + square (point.altitude + curve.drop) <= square (muzzleSpeed * curve.distance)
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

                    elevation : Maybe Float
                    elevation =
                        degrees (atan2 (point.altitude + (flight seconds).drop) (M.hypot2 point.x point.y))
                in
                elevation
                    |> Maybe.andThen
                        (\angle ->
                            if -15 <= angle && angle <= 85 then
                                degrees (atan2 point.x point.y) |> Maybe.map (\bearing -> Aim (wrap bearing) angle)

                            else
                                Nothing
                        )
            )


firstWindow : (Float -> Bool) -> Int -> Maybe ( Float, Float )
firstWindow reachable tick =
    let
        seconds : Float
        seconds =
            toFloat tick * 0.25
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
                (before + after) * 0.5
        in
        if reachable middle then
            converge reachable (remaining - 1) before middle

        else
            converge reachable (remaining - 1) middle after
