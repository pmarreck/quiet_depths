module StationSound exposing (decoder)

{-| Sound presentation at the current view, from the exterior camera to the
interior listening stations.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "interior" ->
                        D.map (interior >> E.bool) (D.field "view" D.string)

                    "weather" ->
                        D.map4
                            (\depth drone view camera ->
                                weatherMix M.exp
                                    depth
                                    view
                                    (camera /= Nothing)
                                    (Maybe.withDefault 0 camera)
                                    (drone /= Nothing)
                                    (Maybe.withDefault 0 drone)
                            )
                            (D.field "depth" D.float)
                            (D.maybe (D.field "droneDepth" D.float))
                            (D.field "view" D.string)
                            (D.maybe (D.field "cameraDepth" D.float))

                    "source" ->
                        D.map3 sourceMix
                            (D.field "type" D.string)
                            (D.field "sound" source)
                            (D.field "mix" station)

                    _ ->
                        D.fail ("Unknown station sound " ++ kind)
            )


interior : String -> Bool
interior view =
    view == "scope" || view == "sonar" || view == "chart" || view == "photos"


weatherMix : (Float -> Float) -> Float -> String -> Bool -> Float -> Bool -> Float -> E.Value
weatherMix exponential boatDepth view hasCamera cameraDepth hasDrone droneDepth =
    let
        external : Bool
        external =
            view == "drone" || view == "orbit" || view == "replay"

        depth : Float
        depth =
            if external then
                if hasCamera then
                    cameraDepth

                else if view == "drone" && hasDrone then
                    droneDepth

                else
                    boatDepth

            else
                boatDepth

        openAir : Bool
        openAir =
            ((view == "tower" || view == "gun") && atMost 1 boatDepth) || (external && atMost 0 depth)
    in
    if openAir then
        weather True 0.4 4400 1.45 2.5 2.2

    else if atMost 2 depth then
        weather False 0.05 850 0.38 1 1

    else
        let
            absorption : Float
            absorption =
                exponential (-depth / 200)
        in
        weather False (0.05 * (0.4 * absorption)) 330 0.38 (0.18 * absorption) 1


atMost : Float -> Float -> Bool
atMost limit value =
    value < limit || value == limit


weather : Bool -> Float -> Float -> Float -> Float -> Float -> E.Value
weather openAir rain cutoff thunder sea seaCutoff =
    E.object
        [ ( "openAir", E.bool openAir )
        , ( "rain", E.float rain )
        , ( "cutoff", E.float cutoff )
        , ( "thunder", E.float thunder )
        , ( "sea", E.float sea )
        , ( "seaCutoff", E.float seaCutoff )
        ]


type alias Source =
    { gain : Float, cutoff : Float, distance : Float }


source : D.Decoder Source
source =
    D.map3 Source (D.field "gain" D.float) (D.field "cutoff" D.float) (D.field "distance" D.float)


type alias Station =
    { openAir : Bool, cutoff : Float, thunder : Float }


station : D.Decoder Station
station =
    D.map3 Station (D.field "openAir" D.bool) (D.field "cutoff" D.float) (D.field "thunder" D.float)


sourceMix : String -> Source -> Station -> E.Value
sourceMix kind sound mix =
    if kind == "thunder" then
        response (sound.gain * mix.thunder) (M.min sound.cutoff mix.cutoff)

    else if mix.openAir && List.member kind [ "blast", "detonation", "implosion", "collapse", "creak", "settling" ] then
        let
            distance : Float
            distance =
                M.clamp 0 1 ((sound.distance - 80) / 600)
        in
        response (sound.gain * (1 - 0.79 * distance)) (sound.cutoff * (1 - 0.68 * distance))

    else
        E.null


response : Float -> Float -> E.Value
response gain cutoff =
    E.object [ ( "gain", E.float gain ), ( "cutoff", E.float cutoff ) ]
