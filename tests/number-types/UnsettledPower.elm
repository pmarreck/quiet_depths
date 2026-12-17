module Main exposing (main)

import Sim.Finite as F


bad : F.NonNegative -> F.Finite
bad base =
    F.power base (F.literal 1024)


main : Program () F.Finite Never
main =
    Platform.worker { init = \_ -> ( F.zero, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
