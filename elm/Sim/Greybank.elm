module Sim.Greybank exposing (Point, airbase, island, navalBase)


type alias Point =
    { x : Float, y : Float }


island : Point
island =
    { x = -3800, y = 4000 }


airbase : Point
airbase =
    { x = -3200, y = 3400 }


navalBase : Point
navalBase =
    { x = -2620, y = 3400 }
