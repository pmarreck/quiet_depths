module SimHarness.Presentation exposing (function)

{-| Test harness entries for page presentation rules shared with Elm views.
-}

import Json.Decode as D
import Json.Encode as E
import OrbitTools
import SimHarness.Codec exposing (andMap, call1)
import StatusLines
import UiText
import ViewHeader
import ViewHints
import WatchStrip


orbitReading : D.Decoder OrbitTools.Reading
orbitReading =
    D.succeed OrbitTools.Reading
        |> andMap (D.field "orbitAllowed" D.bool)
        |> andMap (D.field "torpedoCamAllowed" D.bool)
        |> andMap (D.field "sceneAvailable" D.bool)
        |> andMap (D.field "inOrbit" D.bool)
        |> andMap (D.field "paused" D.bool)
        |> andMap (D.field "follow" (D.nullable D.int))
        |> andMap (D.field "shots" (D.list (D.map2 OrbitTools.Shot (D.field "id" D.int) (D.field "owner" D.string))))
        |> andMap (D.field "toggleKey" D.string)
        |> andMap (D.field "transmission" D.string)


encodeOrbitDisplay : OrbitTools.Display -> E.Value
encodeOrbitDisplay display =
    let
        button : OrbitTools.Follow -> E.Value
        button follow =
            E.object [ ( "digit", E.int follow.digit ), ( "label", E.string follow.label ), ( "pressed", E.bool follow.pressed ) ]
    in
    E.object
        [ ( "available", E.bool display.available )
        , ( "openTitle", E.string display.openTitle )
        , ( "shown", E.bool display.shown )
        , ( "paused", E.bool display.paused )
        , ( "transmission", E.string display.transmission )
        , ( "followShown", E.bool display.followShown )
        , ( "follows", E.list button display.follows )
        ]


headerReading : D.Decoder ViewHeader.Reading
headerReading =
    D.succeed ViewHeader.Reading
        |> andMap (D.field "view" D.string)
        |> andMap (D.field "active" D.bool)
        |> andMap (D.field "paused" D.bool)
        |> andMap (D.field "zoom" D.float)
        |> andMap (D.field "look" D.float)
        |> andMap (D.field "chartZoom" D.float)
        |> andMap (D.field "chartFollow" D.bool)
        |> andMap (D.field "archived" D.int)
        |> andMap (D.field "gunAmmo" D.int)
        |> andMap (D.field "gunElevation" D.float)
        |> andMap (D.field "droneMode" D.string)
        |> andMap (D.field "droneBattery" D.float)
        |> andMap (D.field "lensAwash" D.bool)
        |> andMap (D.field "scopeAngle" D.float)
        |> andMap (D.field "scopeBearing" D.float)
        |> andMap (D.field "scopeTurning" D.bool)
        |> andMap (D.field "heading" D.float)
        |> andMap (D.field "telegram" (D.nullable (D.map3 ViewHeader.Lamp (D.field "sender" D.string) (D.field "number" D.int) (D.field "copied" D.int))))


encodeHeaderDisplay : ViewHeader.Display -> E.Value
encodeHeaderDisplay r =
    E.object
        [ ( "label", E.string r.label )
        , ( "subtitle", E.string r.subtitle )
        , ( "lamp", E.string r.lamp )
        , ( "lampShown", E.bool r.lampShown )
        , ( "tag", E.string r.tag )
        , ( "bowShown", E.bool r.bowShown )
        , ( "bearings", E.string r.bearings )
        , ( "relative", E.string r.relative )
        , ( "turning", E.bool r.turning )
        , ( "compassShown", E.bool r.compassShown )
        , ( "marks", E.list E.string r.marks )
        , ( "look", E.string r.look )
        ]


hintsReading : D.Decoder ViewHints.Reading
hintsReading =
    D.succeed ViewHints.Reading
        |> andMap (D.field "view" D.string)
        |> andMap (D.field "active" D.bool)
        |> andMap (D.field "archived" D.int)
        |> andMap (D.field "instrument" D.string)
        |> andMap (D.field "chartZoom" D.float)
        |> andMap (D.field "opticalRange" D.float)
        |> andMap (D.field "droneHeading" D.float)
        |> andMap (D.field "droneSpeed" D.float)
        |> andMap (D.field "droneDepth" D.float)


watchReading : D.Decoder WatchStrip.Reading
watchReading =
    D.map4 WatchStrip.Reading (D.field "date" D.string) (D.field "hour" D.float) (D.field "patrolSeconds" D.float) (D.field "depthLimit" D.float)


helmReading : D.Decoder StatusLines.HelmReading
helmReading =
    D.map6 StatusLines.HelmReading (D.field "heading" D.float) (D.field "targetHeading" D.float) (D.field "depth" D.float) (D.field "targetDepth" D.float) (D.field "speed" D.float) (D.field "throttle" D.float)


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "orbitTools.describe" ->
            Just (call1 orbitReading encodeOrbitDisplay OrbitTools.describe)

        "viewHeader.describe" ->
            Just (call1 headerReading encodeHeaderDisplay ViewHeader.describe)

        "viewHints.describe" ->
            Just (call1 hintsReading (\r -> E.object [ ( "hint", E.string r.hint ), ( "range", E.string r.range ) ]) ViewHints.describe)

        "watchStrip.describe" ->
            Just (call1 watchReading (\r -> E.object [ ( "time", E.string r.time ), ( "elapsed", E.string r.elapsed ), ( "limit", E.string r.limit ) ]) WatchStrip.describe)

        "statusLines.helmText" ->
            Just (call1 helmReading E.string StatusLines.helmText)

        "uiText.clock" ->
            Just (call1 D.float E.string UiText.clock)

        _ ->
            Nothing
