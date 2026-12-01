module Main exposing (main)

import Sim.Finite as F


bad : F.NonNegative
bad =
    F.NonNegative -1


main : Program () F.NonNegative Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
