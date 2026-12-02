module SonarPlot exposing (layoutDecoder, rangeFraction, trace)

{-| Range geometry and hydrophone traces for the sonar canvases.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


layoutDecoder : D.Decoder E.Value
layoutDecoder =
    D.map3 layout
        (D.field "width" D.float)
        (D.field "height" D.float)
        (D.field "mini" D.bool)


layout : Float -> Float -> Bool -> E.Value
layout width height mini =
    let
        ( cy, radius ) =
            if mini then
                ( height * 0.49, M.min (width * 0.35) (height * 0.32) )

            else
                let
                    top : Float
                    top =
                        if height >= 190 then
                            55

                        else if height >= 140 then
                            32

                        else
                            18

                    room : Float
                    room =
                        M.max 0 (height - top - 48)
                in
                ( (height + top) / 2, M.min (M.max 0 (width / 2 - 34)) (room / 2) )
    in
    E.object [ ( "cx", E.float (width / 2) ), ( "cy", E.float cy ), ( "radius", E.float radius ) ]


{-| A passive bearing stays on its spoke when the distance scale changes.
-}
rangeFraction : Bool -> Float -> Float -> E.Value
rangeFraction fixed distance scale =
    if not fixed then
        E.float 0.78

    else if distance <= scale then
        E.float (distance / scale)

    else
        E.null


{-| The host passes its native exponential. This preserves the trace at the
precision of the original renderer while Elm owns the accumulation.
-}
strength : (Float -> Float) -> List Float -> Float -> Float
strength exponential angles bearing =
    let
        combine : List Float -> Float -> Float
        combine remaining total =
            case remaining of
                angle :: rest ->
                    let
                        degrees : Float
                        degrees =
                            signedAngle angle bearing
                    in
                    -- At 123 degrees the exponential rounds to zero in
                    -- binary64. These samples cannot change the sum.
                    if degrees < -123 || degrees > 123 then
                        combine rest total

                    else
                        let
                            scaled : Float
                            scaled =
                                degrees / 4.5
                        in
                        combine rest (total + exponential (negate (scaled * scaled)))

                [] ->
                    if 1 < total then
                        1

                    else
                        total
    in
    combine angles 0


signedAngle : Float -> Float -> Float
signedAngle angle bearing =
    let
        turn : Float
        turn =
            angle - bearing + 540
    in
    -- Canvas bearings occupy 0..360 and contacts normally -180..180.
    -- Reduce the usual turns directly. Keep the same remainder for input
    -- outside that range, including nonfinite numbers in the test harness.
    if 0 <= turn && turn < 360 then
        turn - 180

    else if 360 <= turn && turn < 720 then
        turn - 360 - 180

    else
        M.remainder turn 360 - 180


trace : (Float -> Float) -> List Float -> Float -> Float -> Float -> List Float
trace exponential angles width height time =
    let
        sample : Int -> Float
        sample index =
            let
                x : Float
                x =
                    toFloat index * 2

                noise : Float
                noise =
                    sin (x * 1.53 + time * 3) * sin (x * 0.31 + time * 1.4)
            in
            height * (0.78 + 0.1 * noise - 0.68 * strength exponential angles (x / width * 360))

        collect : Int -> List Float -> List Float
        collect index levels =
            if index < 0 then
                levels

            else
                collect (index - 1) (sample index :: levels)
    in
    collect (floor (width / 2)) []
