module Main exposing (main)

import Sim.Finite as F


bad : F.Pending
bad =
    F.over (F.pending F.one) (F.pending F.zero)


main : Program () F.Pending Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
