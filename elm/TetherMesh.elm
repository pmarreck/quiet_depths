module TetherMesh exposing (attachmentDecoder, deployed, plan)

{-| The line from the reel to the rover in a live or recorded picture.
The line pays out with shallow droop and underwater flutter.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.SurfaceMotion exposing (Point, Pose)
import Sim.VehicleStatus as Vehicle


deployed : String -> Bool
deployed mode =
    mode == "remote" || mode == "return"


attachmentDecoder : D.Decoder E.Value
attachmentDecoder =
    D.field "pose" pose |> D.map (Vehicle.tetherAttachment >> pointValue)


pose : D.Decoder Pose
pose =
    D.map6 Pose
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.field "heading" D.float)
        (D.field "depth" D.float)
        (D.field "pitch" D.float)
        (D.maybe (D.field "roll" D.float) |> D.map (Maybe.withDefault 0))


point : D.Decoder Point
point =
    D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)


pointValue : Point -> E.Value
pointValue p =
    E.object [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "depth", E.float p.depth ) ]


{-| Preserve the host's scalar exponential and hypotenuse in this display
calculation, including exact results when comparing recorded pictures.
-}
plan : (Float -> Float) -> (Float -> Float -> Float -> Float) -> D.Value -> E.Value
plan exponential hypot input =
    let
        decoder : D.Decoder E.Value
        decoder =
            D.map5 (line exponential hypot)
                (D.field "a" point)
                (D.field "b" point)
                (D.field "time" D.float)
                (D.field "count" D.float)
                (D.field "waveScale" D.float)
    in
    case D.decodeValue decoder input of
        Ok answer ->
            E.object [ ( "answer", answer ) ]

        Err problem ->
            E.object [ ( "problem", E.string (D.errorToString problem) ) ]


line : (Float -> Float) -> (Float -> Float -> Float -> Float) -> Point -> Point -> Float -> Float -> Float -> E.Value
line exponential hypot a b time count scale =
    let
        sag : Float
        sag =
            M.min 2.1 (0.35 + hypot (b.x - a.x) (b.y - a.y) (b.depth - a.depth) * 0.025)

        wave : Float
        wave =
            exponential (negate (M.max 0 ((a.depth + b.depth) / 2)) / 25) * scale * 0.35

        sample : Int -> Point
        sample i =
            let
                fraction : Float
                fraction =
                    toFloat i / (count - 1)

                bow : Float
                bow =
                    4 * fraction * (1 - fraction)

                flutter : Float
                flutter =
                    (0.18 + wave) * sin (time * 0.8 - fraction * 6.5)

                cross : Float
                cross =
                    (0.12 + wave * 0.7) * cos (time * 0.57 + fraction * 5.2)
            in
            { x = a.x + (b.x - a.x) * fraction + bow * flutter
            , y = a.y + (b.y - a.y) * fraction + bow * cross
            , depth = a.depth + (b.depth - a.depth) * fraction + bow * (sag + wave * 0.3 * sin (time * 0.6 - fraction * 4))
            }
    in
    if isNaN count || count < 1 then
        E.list pointValue []

    else
        E.list (sample >> pointValue) (List.range 0 (floor count - 1))
