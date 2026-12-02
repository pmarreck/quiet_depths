module SimHarness.Presentation exposing (function)

{-| Test harness entries for page presentation rules shared with Elm views.
-}

import ChartTools
import GunControl
import GunTools
import Json.Decode as D
import Json.Encode as E
import LossLayer
import MobileBoatActions
import OrbitTools
import PeriscopeTools
import PingButton
import ServiceRecords
import SimHarness.Codec exposing (andMap, call1, call2, call3, maybe, position3, wholeNumber)
import StationNav
import StationSave
import StatusLines
import TorpedoCamera exposing (Choice(..))
import TransferSave
import UiNavigation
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
        |> andMap (D.field "shots" (D.list orbitShot))
        |> andMap (D.field "toggleKey" D.string)
        |> andMap (D.field "transmission" D.string)


orbitShot : D.Decoder OrbitTools.Shot
orbitShot =
    D.map2 OrbitTools.Shot (D.field "id" D.int) (D.field "owner" D.string)


trackingShot : D.Decoder TorpedoCamera.TrackingShot
trackingShot =
    D.map2 (\id p -> TorpedoCamera.TrackingShot id p.x p.y p.depth) (D.field "id" D.int) position3


trackReading : D.Decoder TorpedoCamera.Track
trackReading =
    D.map3 TorpedoCamera.Track
        (D.field "follow" (D.nullable D.int))
        (D.field "last" (D.nullable position3))
        (D.field "lostAt" (D.nullable D.float))


encodeFocus : TorpedoCamera.Focus -> E.Value
encodeFocus result =
    let
        position : TorpedoCamera.Position -> E.Value
        position p =
            E.object [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "depth", E.float p.depth ) ]

        track : TorpedoCamera.Track
        track =
            result.state
    in
    E.object
        [ ( "state", E.object [ ( "follow", maybe E.int track.follow ), ( "last", maybe position track.last ), ( "lostAt", maybe E.float track.lostAt ) ] )
        , ( "focus", maybe position result.focus )
        ]


encodeChoice : Choice -> E.Value
encodeChoice choice =
    E.object
        [ ( "change", E.bool (choice /= Unchanged) )
        , ( "target"
          , case choice of
                Torpedo id ->
                    E.int id

                _ ->
                    E.null
          )
        ]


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
    D.map6 StatusLines.HelmReading (D.field "heading" D.float) (D.field "targetHeading" D.float) (D.field "depth" D.float) (D.field "targetDepth" D.float) (D.field "speed" D.float) (D.field "targetSpeed" D.float)


pauseReading : D.Decoder StatusLines.PauseReading
pauseReading =
    D.map2 StatusLines.PauseReading (D.field "paused" D.bool) (D.field "key" D.string)


encodePause : StatusLines.Pause -> E.Value
encodePause r =
    E.object [ ( "text", E.string r.text ), ( "title", E.string r.title ), ( "label", E.string r.label ), ( "short", E.string r.short ) ]


resourcesReading : D.Decoder StatusLines.ResourcesReading
resourcesReading =
    D.map6 StatusLines.ResourcesReading (D.field "fuel" D.float) (D.field "fuelTank" D.float) (D.field "battery" D.float) (D.field "batteryBank" D.float) (D.field "oxygen" D.float) (D.field "ahead" D.float)


serviceReading : D.Decoder ServiceRecords.Totals
serviceReading =
    D.map3 ServiceRecords.Totals (D.field "ships" wholeNumber) (D.field "submarines" wholeNumber) (D.field "doubleHunts" wholeNumber)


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


periscopeReading : D.Decoder PeriscopeTools.Reading
periscopeReading =
    D.map5 PeriscopeTools.Reading
        (D.field "view" D.string)
        (D.field "active" D.bool)
        (D.field "alignEnabled" D.bool)
        (D.field "mast"
            (D.map5 PeriscopeTools.Mast (D.field "raised" D.bool) (D.field "key" D.string) (D.field "enabled" D.bool) (D.field "photoKey" D.string) (D.field "photoEnabled" D.bool))
        )
        (D.field "zoom" (D.map3 PeriscopeTools.Zoom (D.field "factor" D.float) (D.field "inEnabled" D.bool) (D.field "outEnabled" D.bool)))


encodePeriscope : PeriscopeTools.Reading -> E.Value
encodePeriscope r =
    let
        z : PeriscopeTools.ZoomDisplay
        z =
            PeriscopeTools.zoomDisplay r

        m : PeriscopeTools.Mast
        m =
            r.mast
    in
    E.object
        [ ( "atScope", E.bool (PeriscopeTools.atScope r) )
        , ( "alignEnabled", E.bool r.alignEnabled )
        , ( "mast", E.object [ ( "raised", E.bool m.raised ), ( "key", E.string m.key ), ( "enabled", E.bool m.enabled ), ( "photoKey", E.string m.photoKey ), ( "photoEnabled", E.bool m.photoEnabled ) ] )
        , ( "zoom", E.object [ ( "shown", E.bool z.shown ), ( "readout", E.string z.readout ), ( "inEnabled", E.bool z.inEnabled ), ( "outEnabled", E.bool z.outEnabled ), ( "binoculars", E.bool z.binoculars ) ] )
        ]


chartReading : D.Decoder ChartTools.Reading
chartReading =
    D.succeed ChartTools.Reading
        |> andMap (D.field "view" D.string)
        |> andMap (D.field "mission" D.string)
        |> andMap (D.field "extracting" D.bool)
        |> andMap (D.field "convoy" D.bool)
        |> andMap (D.field "clearEnabled" D.bool)
        |> andMap (D.field "homeEnabled" D.bool)
        |> andMap (D.field "recon" D.bool)
        |> andMap (D.field "reconEnabled" D.bool)


encodeChart : ChartTools.Display -> E.Value
encodeChart r =
    E.object
        [ ( "shown", E.bool r.shown )
        , ( "clearEnabled", E.bool r.clearEnabled )
        , ( "home", E.object [ ( "shown", E.bool r.home.shown ), ( "label", E.string r.home.label ), ( "enabled", E.bool r.home.enabled ) ] )
        , ( "recon", E.bool r.recon )
        , ( "reconEnabled", E.bool r.reconEnabled )
        ]


gunReading : D.Decoder GunTools.Reading
gunReading =
    D.succeed GunTools.Reading
        |> andMap (D.field "gun" D.bool)
        |> andMap (D.field "active" D.bool)
        |> andMap (D.field "fireKey" D.string)
        |> andMap (D.field "canIssue" D.bool)
        |> andMap (D.field "held" D.bool)
        |> andMap (D.field "aimEnabled" D.bool)
        |> andMap (D.field "ammo" D.int)
        |> andMap (D.field "elevation" D.float)
        |> andMap (D.field "output" D.float)


encodeGun : GunTools.Display -> E.Value
encodeGun r =
    E.object
        [ ( "shown", E.bool r.shown )
        , ( "fireKey", E.string r.fireKey )
        , ( "triggerEnabled", E.bool r.triggerEnabled )
        , ( "held", E.bool r.held )
        , ( "aimEnabled", E.bool r.aimEnabled )
        , ( "sight", E.string r.sight )
        ]


boatActionsReading : D.Decoder MobileBoatActions.Reading
boatActionsReading =
    D.map5 MobileBoatActions.Reading
        (D.field "engine" D.string)
        (D.field "silent" D.bool)
        (D.field "dieselMode" D.string)
        (D.field "dieselModes" (D.list (D.map2 MobileBoatActions.Option (D.field "value" D.string) (D.field "label" D.string))))
        (D.field "enabled"
            (D.map6 MobileBoatActions.Enabled
                (D.field "engine" D.bool)
                (D.field "silent" D.bool)
                (D.field "stop" D.bool)
                (D.field "decoy" D.bool)
                (D.field "repair" D.bool)
                (D.field "diesel" D.bool)
            )
        )


encodeBoatActions : MobileBoatActions.Display -> E.Value
encodeBoatActions r =
    E.object
        [ ( "engine", E.string r.engine )
        , ( "silent", E.bool r.silent )
        , ( "diesel", E.bool r.diesel )
        , ( "dieselMode", E.string r.dieselMode )
        , ( "dieselModes", E.list (\o -> E.object [ ( "value", E.string o.value ), ( "label", E.string o.label ) ]) r.dieselModes )
        , ( "enabled"
          , E.object
                [ ( "engine", E.bool r.enabled.engine )
                , ( "silent", E.bool r.enabled.silent )
                , ( "stop", E.bool r.enabled.stop )
                , ( "decoy", E.bool r.enabled.decoy )
                , ( "repair", E.bool r.enabled.repair )
                , ( "diesel", E.bool r.enabled.diesel )
                ]
          )
        ]


stationRequest : D.Decoder StationNav.Request
stationRequest =
    D.map7 StationNav.Request
        (D.field "id" D.int)
        (D.field "action" D.string)
        (D.field "view" D.string)
        (D.field "previous" D.string)
        (D.field "surfaced" D.bool)
        (D.field "paused" D.bool)
        (D.field "available"
            (D.map4 UiNavigation.Availability (D.field "scope" D.bool) (D.field "rov" D.bool) (D.field "scene" D.bool) (D.field "canOrbit" D.bool))
        )


encodeStationChange : StationNav.Change -> E.Value
encodeStationChange change =
    E.object
        [ ( "id", E.int change.id )
        , ( "view", E.string change.view )
        , ( "previous", E.string change.previous )
        , ( "paused", E.bool change.paused )
        , ( "effect", E.string change.effect )
        , ( "zoom", Maybe.withDefault E.null (Maybe.map E.string change.zoom) )
        ]


stationSequence : Bool -> List StationNav.Request -> List StationNav.Change
stationSequence scene requests =
    List.foldl
        (\request ( state, replies ) ->
            let
                ( next, reply ) =
                    StationNav.apply request state
            in
            ( next, reply :: replies )
        )
        ( UiNavigation.initial scene, [] )
        requests
        |> Tuple.second
        |> List.reverse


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

        "serviceRecords.totals" ->
            Just
                (call1 (D.list D.string)
                    (\totals ->
                        E.object
                            [ ( "ships", E.int totals.ships )
                            , ( "submarines", E.int totals.submarines )
                            , ( "doubleHunts", E.int totals.doubleHunts )
                            ]
                    )
                    ServiceRecords.totals
                )

        "statusLines.stationMessage" ->
            Just (call1 messageReading encodeMessage StatusLines.stationMessage)

        "lossLayer.visible" ->
            Just (call1 D.string E.bool LossLayer.visible)

        "lossLayer.bubble" ->
            Just
                (call1 D.int
                    (\bubble ->
                        E.object
                            [ ( "x", E.float bubble.x )
                            , ( "size", E.int bubble.size )
                            , ( "duration", E.float bubble.duration )
                            , ( "delay", E.float bubble.delay )
                            ]
                    )
                    LossLayer.bubble
                )

        "pingButton.describe" ->
            Just (call1 pingReading (\r -> E.object [ ( "face", E.string r.face ), ( "key", E.string r.key ), ( "enabled", E.bool r.enabled ) ]) PingButton.describe)

        "periscopeTools.describe" ->
            Just (call1 periscopeReading identity encodePeriscope)

        "chartTools.describe" ->
            Just (call1 chartReading encodeChart ChartTools.describe)

        "gunTools.describe" ->
            Just (call1 gunReading encodeGun GunTools.describe)

        "gunControl.targetLabel" ->
            Just
                (call1
                    (D.map4 GunControl.Target (D.field "id" D.string) (D.field "name" D.string) (D.field "meters" D.float) (D.field "aircraft" D.bool))
                    E.string
                    GunControl.targetLabel
                )

        "mobileBoatActions.describe" ->
            Just (call1 boatActionsReading encodeBoatActions MobileBoatActions.describe)

        "stationNav.sequence" ->
            Just (call2 D.bool (D.list stationRequest) (E.list encodeStationChange) stationSequence)

        "stationSave.problem" ->
            Just (call1 D.value (maybe E.string) StationSave.problem)

        "transferSave.problem" ->
            Just (call2 D.string D.value (maybe E.string) TransferSave.problem)

        "transferSave.labels" ->
            Just
                (call1
                    (D.map4 TransferSave.LabelFacts
                        (D.field "mission" D.string)
                        (D.field "captain" D.string)
                        (D.field "time" (D.nullable D.float))
                        (D.field "seed" D.int)
                    )
                    (maybe
                        (\value ->
                            E.object
                                [ ( "mission", E.string value.mission )
                                , ( "patrol", E.string value.patrol )
                                , ( "slot", maybe E.string value.slot )
                                ]
                        )
                    )
                    TransferSave.labels
                )

        "torpedoCamera.choose" ->
            Just (call2 D.int (D.list orbitShot) encodeChoice TorpedoCamera.choose)

        "torpedoCamera.playerShots" ->
            Just (call1 (D.list orbitShot) (E.list (.id >> E.int)) TorpedoCamera.playerShots)

        "torpedoCamera.focus" ->
            Just (call3 trackReading (D.list trackingShot) D.float encodeFocus TorpedoCamera.focus)

        "torpedoCamera.enabled" ->
            Just (call2 D.bool D.bool E.bool TorpedoCamera.enabled)

        "uiText.clock" ->
            Just (call1 D.float E.string UiText.clock)

        _ ->
            Nothing
