module Main exposing (main)

import Sim.Stored as Stored


bad : Maybe (Stored.Value Stored.Fraction)
bad =
    Stored.signed -10


main : Program () (Maybe (Stored.Value Stored.Fraction)) Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
