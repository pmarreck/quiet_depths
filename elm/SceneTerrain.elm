module SceneTerrain exposing (decoder)

{-| Seabed coloring and visual particles placed in world coordinates.
The scene supplies its current chart and the buffers Three.js owns.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point)
import Sim.Coast as Coast exposing (Coastline)
import Sim.Math as M
import Sim.Seafloor as Seafloor
import Sim.SurfaceMotion as Motion exposing (hash01)


type alias Paint =
    { height : Float, color : Int, shade : Float }


type alias Sample =
    { east : Float, north : Float }


tile : Float -> Float -> Sample
tile x y =
    let
        step : Float
        step =
            Seafloor.floorWidth / 2
    in
    Sample (toFloat (round (x / step)) * step) (toFloat (round (y / step)) * step)


surface : Maybe Coastline -> Float -> Float -> Paint
surface chart x north =
    let
        depth : Float
        depth =
            Coast.chartDepth chart x north

        patch : Float
        patch =
            sin (x / 95 + cos (north / 140)) * cos (north / 81 + x / 300)
    in
    Paint
        -depth
        (if depth < 0 then
            0x0081917D

         else
            0x009EB1A7
        )
        (0.88 + 0.12 * patch)


stretch : Float -> Float
stretch coordinate =
    let
        u : Float
        u =
            coordinate / 15000
    in
    -- A one-meter grid at the hull resolves the traveling wake. Stretch
    -- only the outer half toward the 15 km horizon.
    160 * u + M.sign u * 14840 * M.max 0 (2 * M.abs u - 1) ^ 6


paintMesh : (Int -> Bool -> a -> Float) -> (Int -> Float -> Int -> Float -> a -> a) -> Maybe Coastline -> Float -> Float -> Int -> a -> a
paintMesh read write chart east north count buffer =
    let
        apply : Int -> a -> a
        apply index data =
            if index >= count then
                data

            else
                let
                    paint : Paint
                    paint =
                        surface chart (east + read index True data) (north + read index False data)
                in
                apply (index + 1) (write index paint.height paint.color paint.shade data)
    in
    apply 0 buffer


driftCount : Int
driftCount =
    72


readCenter : D.Decoder Point
readCenter =
    D.map3 (\x y z -> ( x, y, z )) (D.field "x" D.float) (D.field "y" D.float) (D.field "z" D.float)


type alias Drift =
    { chart : Maybe Coastline, seed : Float, time : Float, center : Point, sea : Motion.Sea {} }


driftDecoder : Maybe Coastline -> D.Decoder Drift
driftDecoder chart =
    D.map4 (Drift chart)
        (D.field "seed" D.float)
        (D.field "time" D.float)
        (D.field "camera" readCenter)
        (D.field "sea" Motion.seaDecoder)


driftBuffer : (Int -> Float -> Float -> Float -> a -> a) -> Maybe Coastline -> D.Value -> a -> ( Int, a )
driftBuffer write chart input buffer =
    case D.decodeValue (driftDecoder chart) input of
        Ok frame ->
            drift write frame buffer

        Err _ ->
            ( -1, buffer )


drift : (Int -> Float -> Float -> Float -> a -> a) -> Drift -> a -> ( Int, a )
drift write frame buffer =
    let
        snap : Float -> Float
        snap n =
            toFloat (floor (n / 80)) * 80

        ( cameraX, cameraY, cameraZ ) =
            frame.center

        originX : Float
        originX =
            snap cameraX

        originY : Float
        originY =
            snap cameraY

        originZ : Float
        originZ =
            snap cameraZ

        -- The wake is clamped to one meter. Only particles in the
        -- surface band need the five waves and traveling packet.
        limit : Float
        limit =
            Motion.heightBound frame.sea.waveScale + 1

        submerged : Float -> Float -> Float -> Bool
        submerged x y z =
            y < -limit || (y < limit && y < Motion.surfaceHeight x -z frame.time frame.sea)

        draw : Int -> ( Int, a ) -> ( Int, a )
        draw index ( count, data ) =
            let
                i : Float
                i =
                    toFloat index

                seed : Float
                seed =
                    frame.seed + i

                age : Float
                age =
                    M.remainder (frame.time + hash01 seed 732 * 28) 28
            in
            if age > 18 then
                ( count, data )

            else
                let
                    x : Float
                    x =
                        originX + (hash01 seed 733 - 0.25) * 160 + sin (frame.time * 0.8 + i) * 0.7

                    y : Float
                    y =
                        originY + (hash01 seed 734 - 0.25) * 95 + age * 0.45

                    z : Float
                    z =
                        originZ + (hash01 seed 735 - 0.25) * 160 + cos (frame.time * 0.75 + i) * 0.7
                in
                if submerged x y z && y > -(Coast.chartDepth frame.chart x -z) then
                    ( count + 1, write count x y z data )

                else
                    ( count, data )
    in
    List.foldl draw ( 0, buffer ) (List.range 0 (driftCount - 1))


particleSeeds : E.Value
particleSeeds =
    E.object
        [ ( "cavitation"
          , E.list E.float
                (List.concatMap (\i -> [ hash01 13 i, hash01 19 i, hash01 23 i ]) (List.map toFloat (List.range 0 255)))
          )
        , ( "dust"
          , E.list E.float
                (List.concatMap
                    (\i -> [ (hash01 904 i - 0.5) * 600, (hash01 905 i - 0.5) * 220, (hash01 906 i - 0.5) * 600 ])
                    (List.map toFloat (List.range 0 799))
                )
          )
        , ( "driftCount", E.int driftCount )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "tile" ->
                        D.map2
                            (\x y ->
                                let
                                    center : Sample
                                    center =
                                        tile x y
                                in
                                E.object [ ( "east", E.float center.east ), ( "north", E.float center.north ) ]
                            )
                            (D.field "x" D.float)
                            (D.field "y" D.float)

                    "stretch" ->
                        D.map (E.float << stretch) (D.field "coordinate" D.float)

                    "seeds" ->
                        D.succeed particleSeeds

                    "paint" ->
                        D.map3
                            (\chart x north ->
                                paintMesh
                                    (\_ axis _ ->
                                        if axis then
                                            x

                                        else
                                            north
                                    )
                                    (\_ height color shade _ -> E.object [ ( "height", E.float height ), ( "color", E.int color ), ( "shade", E.float shade ) ])
                                    chart
                                    0
                                    0
                                    1
                                    E.null
                            )
                            (D.field "seed" (D.nullable D.float) |> D.map (Maybe.map Coast.coastline))
                            (D.field "x" D.float)
                            (D.field "north" D.float)

                    "drift" ->
                        D.map2
                            (\chart input -> driftBuffer (\_ _ _ _ data -> data) chart input () |> Tuple.first |> E.int)
                            (D.field "chartSeed" (D.nullable D.float) |> D.map (Maybe.map Coast.coastline))
                            D.value

                    _ ->
                        D.fail ("Unknown ocean terrain " ++ kind)
            )
