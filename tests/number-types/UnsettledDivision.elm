module Main exposing (main)

import Sim.Finite as F


bad : F.NonZero -> Float
bad denominator =
    F.divide 1 denominator


main : Program () (F.NonZero -> Float) Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
