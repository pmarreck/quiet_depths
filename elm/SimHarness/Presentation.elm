module SimHarness.Presentation exposing (function)

{-| Test harness entries for page presentation rules shared with Elm views.
-}

import Json.Decode as D
import Json.Encode as E
import OrbitTools
import PingButton
import SimHarness.Codec exposing (andMap, call1, call2, wholeNumber)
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


pauseReading : D.Decoder StatusLines.PauseReading
pauseReading =
    D.map2 StatusLines.PauseReading (D.field "paused" D.bool) (D.field "key" D.string)


encodePause : StatusLines.Pause -> E.Value
encodePause r =
    E.object [ ( "text", E.string r.text ), ( "title", E.string r.title ), ( "label", E.string r.label ), ( "short", E.string r.short ) ]


resourcesReading : D.Decoder StatusLines.ResourcesReading
resourcesReading =
    D.map6 StatusLines.ResourcesReading (D.field "fuel" D.float) (D.field "fuelTank" D.float) (D.field "battery" D.float) (D.field "batteryBank" D.float) (D.field "oxygen" D.float) (D.field "ahead" D.float)


serviceReading : D.Decoder StatusLines.ServiceReading
serviceReading =
    D.map3 StatusLines.ServiceReading (D.field "ships" wholeNumber) (D.field "submarines" wholeNumber) (D.field "doubleHunts" wholeNumber)


messageReading : D.Decoder StatusLines.MessageReading
messageReading =
    let
        stationMessage : D.Decoder StatusLines.StationMessage
        stationMessage =
            D.map4 StatusLines.StationMessage (D.field "headline" D.string) (D.field "detail" D.string) (D.field "mastHint" D.bool) (D.field "touchHint" D.string)
    in
    D.map4 StatusLines.MessageReading
        (D.field "view" D.string)
        (D.field "shown" D.bool)
        (D.field "mastKey" D.string)
        (D.field "messages" (D.map4 StatusLines.StationMessages (D.field "scope" stationMessage) (D.field "tower" stationMessage) (D.field "gun" stationMessage) (D.field "drone" stationMessage)))


encodeMessage : StatusLines.Message -> E.Value
encodeMessage r =
    E.object [ ( "shown", E.bool r.shown ), ( "headline", E.string r.headline ), ( "detail", E.string r.detail ), ( "keyHint", E.string r.keyHint ), ( "touchHint", E.string r.touchHint ) ]


pingReading : D.Decoder PingButton.Reading
pingReading =
    D.map3 PingButton.Reading (D.field "cooldown" D.float) (D.field "key" D.string) (D.field "enabled" D.bool)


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

        "statusLines.pauseText" ->
            Just (call1 pauseReading encodePause StatusLines.pauseText)

        "statusLines.resourcesText" ->
            Just (call2 D.string resourcesReading E.string StatusLines.resourcesText)

        "statusLines.serviceText" ->
            Just (call1 serviceReading E.string StatusLines.serviceText)

        "statusLines.stationMessage" ->
            Just (call1 messageReading encodeMessage StatusLines.stationMessage)

        "pingButton.describe" ->
            Just (call1 pingReading (\r -> E.object [ ( "face", E.string r.face ), ( "key", E.string r.key ), ( "enabled", E.bool r.enabled ) ]) PingButton.describe)

        "uiText.clock" ->
            Just (call1 D.float E.string UiText.clock)

        _ ->
            Nothing
