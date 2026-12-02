module UiText exposing (clock, compass, elapsed, wrapHeading)

{-| Shared formatting for patrol headings and clocks.
-}

import Sim.Math as Math


pad : Int -> Int -> String
pad width =
    String.fromInt >> String.padLeft width '0'


compass : Float -> String
compass degrees =
    pad 3 (modBy 360 (round (wrapHeading degrees)))


wrapHeading : Float -> Float
wrapHeading degrees =
    Math.remainder (Math.remainder degrees 360 + 360) 360


clock : Float -> String
clock hour =
    let
        seconds : Int
        seconds =
            modBy 86400 (floor (hour * 3600))
    in
    pad 2 (seconds // 3600) ++ pad 2 (modBy 60 (seconds // 60))


elapsed : Float -> String
elapsed seconds =
    pad 2 (floor (seconds / 60)) ++ ":" ++ pad 2 (floor (Math.remainder seconds 60))
