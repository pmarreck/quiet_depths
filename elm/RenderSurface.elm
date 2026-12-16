module RenderSurface exposing (decoder, encodePoint, pointDecoder, poseDecoder)

{-| The renderer reads the same wave, hull-axis and seeded calculations as
the simulation. Height has a scalar entry for sampling many render vertices.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.SurfaceMotion as Motion exposing (Offset, Point, Pose)


height : Float -> Float -> Float -> Float -> Float -> Bool -> Float -> Float -> Float
height x y time scale speed phased phase sampled =
    Motion.surfaceHeight x
        y
        time
        { waveScale = scale
        , waveSpeed = speed
        , wavePhase =
            if phased then
                Just phase

            else
                Nothing
        , sampledAt = Just sampled
        , wake = []
        }


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "metadata" ->
                        D.succeed
                            (E.object
                                [ ( "periscopeDepth", E.float Motion.periscopeDepth )
                                , ( "waves", E.list encodeWave Motion.waveComponents )
                                ]
                            )

                    "height" ->
                        D.map2
                            (\( x, y, time ) sea ->
                                case sea.wake of
                                    [] ->
                                        E.float (height x y time sea.waveScale sea.waveSpeed (sea.wavePhase /= Nothing) (Maybe.withDefault 0 sea.wavePhase) (Maybe.withDefault time sea.sampledAt))

                                    _ ->
                                        E.float (Motion.surfaceHeight x y time sea)
                            )
                            (D.map3 (\x y t -> ( x, y, t )) (D.field "x" D.float) (D.field "y" D.float) (D.field "time" D.float))
                            (D.field "sea" Motion.seaDecoder)

                    "heights" ->
                        D.map3 (\time sea points -> E.list E.float (Motion.surfaceHeights time sea points))
                            (D.field "time" D.float)
                            (D.field "sea" Motion.seaDecoder)
                            (D.field "points" (D.list (D.map2 Tuple.pair (D.index 0 D.float) (D.index 1 D.float))))

                    "phase" ->
                        D.map2 (\time sea -> E.float (Motion.wavePhaseAt time sea)) (D.field "time" D.float) (D.field "sea" Motion.seaDecoder)

                    "heightBound" ->
                        D.map (E.float << Motion.heightBound) (D.field "scale" D.float)

                    "motion" ->
                        D.map3 (\boat sea time -> encodePose (Motion.surfaceMotion boat sea time))
                            (D.field "boat" poseDecoder)
                            (D.field "sea" Motion.seaDecoder)
                            (D.field "time" D.float)

                    "point" ->
                        D.map2 (\boat offset -> encodePoint (Motion.boatPoint boat offset))
                            (D.field "boat" poseDecoder)
                            (D.field "offset" offsetDecoder)

                    "local" ->
                        D.map2 (\boat point -> encodeOffset (Motion.boatLocal boat point))
                            (D.field "boat" poseDecoder)
                            (D.field "point" pointDecoder)

                    "hash" ->
                        D.map2 (\seed draw -> E.float (Motion.hash01 seed draw)) (D.field "seed" D.float) (D.field "draw" D.float)

                    _ ->
                        D.fail ("Unknown surface geometry " ++ kind)
            )


poseDecoder : D.Decoder Pose
poseDecoder =
    D.map6 Pose
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.field "heading" D.float)
        (D.field "depth" D.float)
        (D.field "pitch" D.float)
        (optionalFloat "roll")


pointDecoder : D.Decoder Point
pointDecoder =
    D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)


offsetDecoder : D.Decoder Offset
offsetDecoder =
    D.map3 Offset (optionalFloat "side") (optionalFloat "forward") (optionalFloat "down")


optionalFloat : String -> D.Decoder Float
optionalFloat field =
    D.maybe (D.field field D.float) |> D.map (Maybe.withDefault 0)


encodeWave : Motion.Wave -> E.Value
encodeWave w =
    E.object
        [ ( "kx", E.float w.kx ), ( "ky", E.float w.ky ), ( "omega", E.float w.omega ), ( "amplitude", E.float w.amplitude ) ]


encodePose : Pose -> E.Value
encodePose p =
    E.object
        [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "heading", E.float p.heading ), ( "depth", E.float p.depth ), ( "pitch", E.float p.pitch ), ( "roll", E.float p.roll ) ]


encodePoint : Point -> E.Value
encodePoint p =
    E.object [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "depth", E.float p.depth ) ]


encodeOffset : Offset -> E.Value
encodeOffset offset =
    E.object [ ( "side", E.float offset.side ), ( "forward", E.float offset.forward ), ( "down", E.float offset.down ) ]
