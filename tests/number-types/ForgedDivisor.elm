module Main exposing (main)

import Sim.Finite as F


bad : F.NonZero
bad =
    F.NonZero 0


main : Program () F.NonZero Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
