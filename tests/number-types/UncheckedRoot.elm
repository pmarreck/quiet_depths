module Main exposing (main)

import Sim.Finite as F


bad : F.Finite
bad =
    F.squareRoot F.one


main : Program () F.Finite Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
