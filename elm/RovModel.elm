module RovModel exposing (model)

{-| Dimensions and parts of the inspection rover. The camera faces local
negative Z, and the cable gland shares its position with the tether.
-}

import Json.Encode as E
import Sim.RovFlight as Rov


type Shape
    = Box
    | Sphere
    | Duct


type Paint
    = Yellow
    | Frame
    | Housing
    | Port
    | Lamp


type alias Point =
    ( Float, Float, Float )


type alias Part =
    { name : String, shape : Shape, paint : Paint, position : Point, scale : Point }


model : E.Value
model =
    E.object
        [ ( "parts", E.list encodePart parts )
        , ( "surfaces", E.object (List.map encodeSurface [ Yellow, Frame, Housing, Port, Lamp ]) )
        , ( "shapes"
          , E.object
                [ ( shapeKey Box, encodePoint ( 1, 1, 1 ) )
                , ( shapeKey Sphere, encodePoint ( 1, 16, 10 ) )
                , ( shapeKey Duct, E.list E.float [ 0.25, 0.065, 8, 18 ] )
                ]
          )
        ]


parts : List Part
parts =
    [ Part "Pressure housing" Sphere Housing ( 0, 0, 0 ) ( 0.43, 0.38, 1.03 )
    , Part "Camera port" Sphere Port ( 0, 0, -0.96 ) ( 0.24, 0.22, 0.16 )
    ]
        ++ List.concatMap sideParts [ -1, 1 ]
        ++ List.map (\z -> Part "Crossrail" Box Frame ( 0, -0.53, z ) ( 1.52, 0.1, 0.1 )) [ -0.78, 0.78 ]
        ++ [ Part "Cable gland" Sphere Yellow ( Rov.cableGland.side, negate Rov.cableGland.down, negate Rov.cableGland.forward ) ( 0.13, 0.13, 0.17 ) ]


sideParts : Float -> List Part
sideParts side =
    let
        x : Float
        x =
            side * 0.73
    in
    [ Part "Buoyancy float" Sphere Yellow ( x, 0.4, 0 ) ( 0.26, 0.26, 1.15 )
    , Part "Skid" Box Frame ( x, -0.55, 0 ) ( 0.12, 0.11, 2.3 )
    ]
        ++ List.map (\z -> Part "Frame upright" Box Frame ( x, -0.09, z ) ( 0.08, 0.88, 0.08 )) [ -0.78, 0.78 ]
        ++ [ Part "Thruster duct" Duct Housing ( x, -0.03, 0.68 ) ( 1, 1, 1 )
           , Part "Propeller" Box Frame ( x, -0.03, 0.7 ) ( 0.36, 0.09, 0.05 )
           , Part "Headlamp" Sphere Lamp ( x, 0.35, -0.97 ) ( 0.16, 0.15, 0.13 )
           ]


shapeKey : Shape -> String
shapeKey shape =
    case shape of
        Box ->
            "box"

        Sphere ->
            "sphere"

        Duct ->
            "duct"


surface : Paint -> ( String, Int )
surface paint =
    case paint of
        Yellow ->
            ( "yellow", 0x00FFBB25 )

        Frame ->
            ( "frame", 0x00596365 )

        Housing ->
            ( "housing", 0x0024323B )

        Port ->
            ( "port", 0x00364F62 )

        Lamp ->
            ( "lamp", 0x00FFEDB8 )


encodeSurface : Paint -> ( String, E.Value )
encodeSurface paint =
    let
        ( name, color ) =
            surface paint
    in
    ( name
    , E.object
        (( "color", E.int color )
            :: (if paint == Lamp then
                    [ ( "toneMapped", E.bool False ) ]

                else
                    [ ( "metalness", E.float 0.2 ), ( "roughness", E.float 0.65 ) ]
               )
        )
    )


encodePart : Part -> E.Value
encodePart part =
    E.object
        [ ( "name", E.string part.name )
        , ( "shape", E.string (shapeKey part.shape) )
        , ( "paint", E.string (Tuple.first (surface part.paint)) )
        , ( "position", encodePoint part.position )
        , ( "scale", encodePoint part.scale )
        ]


encodePoint : Point -> E.Value
encodePoint ( x, y, z ) =
    E.list E.float [ x, y, z ]
