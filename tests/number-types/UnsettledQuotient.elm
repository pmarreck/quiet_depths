module Main exposing (main)

import Sim.Finite as F


bad : Float
bad =
    case F.nonZero F.one of
        Nothing ->
            0

        Just divisor ->
            F.value (F.over (F.pending F.one) divisor)


main : Program () Float Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
