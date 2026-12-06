module RenderTerrain exposing (chartDecoder, decoder)

{-| The chart, terrain mesh, and simulation all sample the same coast.
The native renderer holds an opaque chart context between calls.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Coast as Coast exposing (Coastline, Outcrop)
import Sim.Greybank as Greybank
import Sim.Seafloor as Seafloor


chartContext : Bool -> Float -> Maybe Coastline
chartContext seeded seed =
    if seeded then
        Just (Coast.coastline seed)

    else
        Nothing


floorSample : Maybe Coastline -> Float -> Float -> E.Value
floorSample chart x north =
    let
        surface : { height : Float, slopeX : Float, slopeZ : Float }
        surface =
            Seafloor.floorSurface chart x north
    in
    E.object
        [ ( "height", E.float surface.height )
        , ( "slopeX", E.float surface.slopeX )
        , ( "slopeZ", E.float surface.slopeZ )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "floorConstants" ->
                        D.succeed
                            (E.object
                                [ ( "width", E.float Seafloor.floorWidth )
                                , ( "segments", E.float Seafloor.floorSegments )
                                ]
                            )

                    "depth" ->
                        D.map3 (\chart x y -> E.float (Coast.chartDepth chart x y))
                            chartDecoder
                            (D.field "x" D.float)
                            (D.field "y" D.float)

                    "floor" ->
                        D.map3 floorSample chartDecoder (D.field "x" D.float) (D.field "y" D.float)

                    "land" ->
                        D.map
                            (\chart ->
                                E.object
                                    [ ( "greybank", E.object [ ( "x", E.float Greybank.island.x ), ( "y", E.float Greybank.island.y ) ] )
                                    , ( "coast", Coast.encodeChart chart )
                                    ]
                            )
                            chartDecoder

                    "outcrops" ->
                        D.map3
                            (\x y seed -> E.list encodeOutcrop (Coast.shelfOutcrops { x = x, y = y } seed))
                            (D.at [ "site", "x" ] D.float)
                            (D.at [ "site", "y" ] D.float)
                            (D.field "seed" D.float)

                    _ ->
                        D.fail ("Unknown terrain geometry " ++ kind)
            )


chartDecoder : D.Decoder (Maybe Coastline)
chartDecoder =
    D.maybe (D.field "seed" D.float)
        |> D.map
            (\seed ->
                case seed of
                    Just value ->
                        chartContext True value

                    Nothing ->
                        chartContext False 0
            )


encodeOutcrop : Outcrop -> E.Value
encodeOutcrop outcrop =
    E.object
        [ ( "x", E.float outcrop.x )
        , ( "y", E.float outcrop.y )
        , ( "length", E.float outcrop.length )
        , ( "width", E.float outcrop.width )
        , ( "height", E.float outcrop.height )
        , ( "heading", E.float outcrop.heading )
        ]
