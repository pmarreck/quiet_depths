module ModelPlan exposing (Part, Point, Shape(..), coordinates, encode, part, rotated, scaled)

{-| Statically planned parts that the native scene turns into meshes.
-}

import Json.Encode as E


type alias Point =
    ( Float, Float, Float )


type Shape
    = Box Point
    | Column Float Float Float Int
    | Plate (List ( Float, Float )) Float
    | Sphere Float Int Int


type alias Part =
    { name : String
    , shape : Shape
    , color : Int
    , position : Point
    , rotation : Maybe Point
    , scale : Maybe Point
    }


part : String -> Shape -> Int -> Point -> Part
part name shape color position =
    Part name shape color position Nothing Nothing


rotated : Point -> Part -> Part
rotated rotation base =
    { base | rotation = Just rotation }


scaled : Point -> Part -> Part
scaled scale base =
    { base | scale = Just scale }


encode : Part -> E.Value
encode model =
    E.object
        [ ( "name", E.string model.name )
        , ( "geometry", shapeValue model.shape )
        , ( "color", E.int model.color )
        , ( "position", point model.position )
        , ( "rotation", model.rotation |> Maybe.map point |> Maybe.withDefault E.null )
        , ( "scale", model.scale |> Maybe.map point |> Maybe.withDefault E.null )
        ]


coordinates : Point -> List Float
coordinates ( x, y, z ) =
    [ x, y, z ]


point : Point -> E.Value
point =
    E.list E.float << coordinates


shapeValue : Shape -> E.Value
shapeValue shape =
    case shape of
        Box size ->
            E.object [ ( "kind", E.string "box" ), ( "size", point size ) ]

        Column upper lower height segments ->
            E.object
                [ ( "kind", E.string "column" )
                , ( "size", E.list E.float [ upper, lower, height, toFloat segments ] )
                ]

        Sphere radius width height ->
            E.object
                [ ( "kind", E.string "sphere" )
                , ( "size", E.list E.float [ radius, toFloat width, toFloat height ] )
                ]

        Plate outline thickness ->
            E.object
                [ ( "kind", E.string "plate" )
                , ( "outline", E.list (\( x, y ) -> E.list E.float [ x, y ]) outline )
                , ( "thickness", E.float thickness )
                ]
