module SchoolFish exposing (shape)

{-| One indexed mesh for the whole fish school. The browser instances
the resulting geometry. The snout faces local negative Z.
-}

import Json.Encode as E


type alias Point =
    { x : Float, y : Float, z : Float }


type alias Vertex =
    { point : Point, color : Point }


type alias Section =
    { z : Float, width : Float, height : Float }


back : Point
back =
    Point 0.09 0.24 0.26


flank : Point
flank =
    Point 0.43 0.63 0.6


belly : Point
belly =
    Point 0.7 0.77 0.66


sections : List Section
sections =
    [ Section -0.82 0.018 0.045
    , Section -0.7 0.135 0.19
    , Section -0.48 0.22 0.31
    , Section -0.13 0.26 0.34
    , Section 0.17 0.21 0.28
    , Section 0.42 0.13 0.18
    , Section 0.62 0.05 0.07
    , Section 0.71 0.028 0.052
    ]


sides : Int
sides =
    12


ring : Section -> List Vertex
ring section =
    List.range 0 (sides - 1)
        |> List.map
            (\side ->
                let
                    angle : Float
                    angle =
                        toFloat side * pi * 2 / toFloat sides

                    up : Float
                    up =
                        sin angle

                    color : Point
                    color =
                        if up > 0.45 then
                            back

                        else if up < -0.4 then
                            belly

                        else
                            flank
                in
                Vertex (Point (cos angle * section.width) (up * section.height) section.z) color
            )


bodyIndices : Int -> List Int
bodyIndices count =
    let
        last : Int
        last =
            (count - 1) * sides

        between : Int -> Int -> List Int
        between section side =
            let
                a : Int
                a =
                    (section - 1) * sides + side

                b : Int
                b =
                    (section - 1) * sides + modBy sides (side + 1)
            in
            [ a, b, a + sides, b, b + sides, a + sides ]
    in
    List.concatMap (\section -> List.concatMap (between section) (List.range 0 (sides - 1))) (List.range 1 (count - 1))
        ++ List.concatMap (\side -> [ 0, side + 1, side, last, last + side, last + side + 1 ]) (List.range 1 (sides - 2))


triangle : Point -> Point -> Point -> Point -> List Vertex
triangle color a b c =
    [ Vertex a color, Vertex b color, Vertex c color ]


eye : Float -> Float -> Float -> Point -> List Vertex
eye side radius offset color =
    let
        center : Point
        center =
            Point (side * 0.204 + side * offset) 0.07 -0.54

        rim : Float -> Point
        rim angle =
            Point center.x (center.y + radius * sin angle) (center.z + radius * cos angle)
    in
    List.range 0 7
        |> List.concatMap (\index -> triangle color center (rim (toFloat index * pi / 4)) (rim (toFloat (index + 1) * pi / 4)))


flippers : Float -> List Vertex
flippers side =
    let
        root : Point
        root =
            Point 0 (0.055 * side) 0.62

        notch : Point
        notch =
            Point 0 (0.045 * side) 0.85

        gill : Point
        gill =
            Point (side * 0.233) 0.015 -0.395

        edge : Point
        edge =
            Point (side * 0.235) 0.015 -0.379
    in
    triangle back root (Point 0 (0.32 * side) 1.02) notch
        ++ triangle flank root notch (Point 0 0 0.71)
        ++ triangle back (Point (0.2 * side) -0.03 -0.35) (Point (0.31 * side) -0.18 -0.03) (Point (0.18 * side) -0.09 -0.11)
        ++ eye side 0.056 0.001 (Point 0.66 0.7 0.44)
        ++ eye side 0.036 0.003 (Point 0.012 0.023 0.025)
        ++ triangle back (Point (side * 0.204) 0.13 -0.44) gill edge
        ++ triangle back gill (Point (side * 0.185) -0.17 -0.45) edge


flatten : Point -> List Float
flatten p =
    [ p.x, p.y, p.z ]


shape : E.Value
shape =
    let
        body : List Vertex
        body =
            List.concatMap ring sections

        details : List Vertex
        details =
            List.concatMap flippers [ -1, 1 ]
                ++ triangle back (Point 0 0.3 -0.27) (Point 0 0.5 -0.17) (Point 0 0.27 0.18)
                ++ triangle flank (Point 0 -0.22 0.14) (Point 0 -0.33 0.23) (Point 0 -0.13 0.43)

        vertices : List Vertex
        vertices =
            body ++ details
    in
    E.object
        [ ( "positions", E.list E.float (List.concatMap (.point >> flatten) vertices) )
        , ( "colors", E.list E.float (List.concatMap (.color >> flatten) vertices) )
        , ( "indices", E.list E.int (bodyIndices (List.length sections) ++ List.range (List.length body) (List.length vertices - 1)) )
        ]
