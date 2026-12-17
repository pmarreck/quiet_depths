module Main exposing (main)

import Sim.SaveFields as Save


bad : Float -> Float
bad seconds =
    Save.time seconds


main : Program () Float Never
main =
    Platform.worker { init = \_ -> ( bad 0, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
