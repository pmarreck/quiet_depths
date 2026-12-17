module Main exposing (main)

import Sim.PatrolTime as PatrolTime


bad : Float
bad =
    PatrolTime.timestamp PatrolTime.start


main : Program () Float Never
main =
    Platform.worker { init = \_ -> ( bad, Cmd.none ), update = \msg _ -> never msg, subscriptions = \_ -> Sub.none }
