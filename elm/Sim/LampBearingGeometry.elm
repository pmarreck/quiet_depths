module Sim.LampBearingGeometry exposing (withinRegion)

{-| Tests whether a measured bearing can pass through a reported region.
-}

import Sim.Finite as F
import Sim.Math as M


radiansDivisor : Maybe F.NonZero
radiansDivisor =
    F.divisor pi


degrees : F.NonZero -> Float -> Maybe Float
degrees divisor radians =
    F.divide (radians * 180) divisor |> within |> Maybe.map F.value


within : F.Settled -> Maybe F.Finite
within result =
    case result of
        F.Within value ->
            Just value

        _ ->
            Nothing


withinRegion : Float -> Float -> Float -> Float -> Bool
withinRegion radius dx dy bearing =
    let
        range : Float
        range =
            M.hypot2 dx dy
    in
    if range <= radius || radius < 0 then
        False

    else
        case ( F.divisor range, radiansDivisor ) of
            ( Just distance, Just piDivisor ) ->
                let
                    halfAngle : Maybe Float
                    halfAngle =
                        F.divide radius distance
                            |> within
                            |> Maybe.andThen F.unit
                            |> Maybe.andThen (F.arcsine >> F.value >> degrees piDivisor)

                    center : Maybe Float
                    center =
                        degrees piDivisor (atan2 dx dy)
                in
                Maybe.map2 (\half middle -> M.abs (M.remainder (bearing - middle + 540) 360 - 180) <= half + 4) halfAngle center
                    |> Maybe.withDefault False

            _ ->
                False
