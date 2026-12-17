module Main exposing (main)

import Sim.Finite as F


bad : F.Settled
bad =
    F.power (F.literal -1) (F.literal 0.5)


main : Program () F.Settled Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
