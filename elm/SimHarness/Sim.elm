module SimHarness.Sim exposing (function)

{-| Harness entries for the simulation as the page drives it: a frame of
play tick by tick, and each action, from a saved patrol.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.FeedReadings as Feed
import Sim.PageReadings as PageReadings
import Sim.Patrol as Patrol
import Sim.PatrolCommand as PatrolCommand
import Sim.SaveCodec exposing (optional)
import Sim.WorldDecoder as WorldDecoder
import SimHarness.Codec exposing (arg)


{-| Missing and null health retain the old optional-health default; malformed
present fields are rejected.
-}
defaulted : a -> String -> D.Decoder a -> D.Decoder a
defaulted fallback key decoder =
    optional key (D.nullable decoder)
        |> D.map (Maybe.andThen identity >> Maybe.withDefault fallback)


feedConfig : D.Decoder Feed.Config
feedConfig =
    D.map6 Feed.Config
        (D.field "depth" D.float)
        (D.field "scope" D.bool)
        (defaulted 100 "systems" (defaulted 100 "periscope" D.float))
        (D.at [ "drone", "mode" ] D.string)
        (D.field "drone" (defaulted 100 "camera" D.float))
        (defaulted False "difficulty" (defaulted False "orbitCamera" D.bool))


{-| The functions this module answers for, by the TypeScript name each replaces.
-}
function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "sim.feeds" ->
            Just (D.map (Feed.availability >> Feed.encodeAvailability) (arg 0 feedConfig))

        "sim.readings" ->
            Just (D.map PageReadings.encode (arg 0 WorldDecoder.decoder))

        "sim.step" ->
            Just (D.map3 (\s dt frame -> E.list PatrolCommand.encodeTick (Patrol.step dt frame s)) (arg 0 WorldDecoder.decoder) (arg 1 D.float) (arg 2 PatrolCommand.input))

        "sim.act" ->
            Just (D.map2 (\s action -> PatrolCommand.encodeDone (Patrol.act action s)) (arg 0 WorldDecoder.decoder) (arg 1 PatrolCommand.action))

        _ ->
            Nothing
