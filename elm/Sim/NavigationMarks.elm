module Sim.NavigationMarks exposing (Kind(..), Mark, RaceGate, lighthouse, marks, raceCourse)

import Sim.Greybank as Greybank exposing (Point)


type Kind
    = Nun
    | Can
    | SafeWater


type alias Mark =
    { name : String, kind : Kind, point : Point, bell : Bool }


lighthouse : Point
lighthouse =
    { x = -3740, y = 2850 }


type alias RaceGate =
    { mark : Mark, rounding : Point }


{-| Pass outside the triangle. The buoys stay to port as boats round them.
-}
raceCourse : List RaceGate
raceCourse =
    [ RaceGate (Mark "A" SafeWater { x = -3230, y = 2550 } True) { x = -3203, y = 2550 }
    , RaceGate (Mark "B" SafeWater { x = -3470, y = 2720 } False) { x = -3470, y = 2747 }
    , RaceGate (Mark "C" SafeWater { x = -3690, y = 2510 } True) { x = -3714, y = 2501 }
    ]


marks : List Mark
marks =
    let
        base : Point
        base =
            Greybank.navalBase

        -- Returning west into harbor puts the red nuns to starboard.
        gate : Float -> String -> String -> List Mark
        gate east green red =
            [ Mark green Can { x = base.x + east, y = base.y - 60 } False
            , Mark red Nun { x = base.x + east, y = base.y + 60 } False
            ]
    in
    gate 290 "1" "2" ++ gate 105 "3" "4" ++ List.map .mark raceCourse
