module SimHarness.ExtraPresentation exposing (function)

{-| Calls the production sonar, vehicle and phone display functions.
-}

import ContactsPanel
import Json.Decode as D
import Json.Encode as E
import MobileHelm
import MobileVitals
import PhotoDetails
import PhotoGallery
import ReconPanel
import RovTools
import SeedEntry
import SimHarness.Codec exposing (andMap, call1, maybe)
import SonarTools


sonar : D.Decoder SonarTools.Reading
sonar =
    D.succeed SonarTools.Reading
        |> andMap (D.field "view" D.string)
        |> andMap (D.field "instrument" D.string)
        |> andMap (D.field "profile" D.string)
        |> andMap (D.field "scans" (D.map2 SonarTools.Scans (D.field "scribbler" D.bool) (D.field "painter" D.bool)))
        |> andMap (D.field "transmitEnabled" D.bool)
        |> andMap (D.field "browsing" D.bool)
        |> andMap (D.field "cooldown" D.float)
        |> andMap (D.field "pingEnabled" D.bool)
        |> andMap (D.field "ranges" (D.list D.int))
        |> andMap (D.field "range" D.int)


encodeSonar : SonarTools.Display -> E.Value
encodeSonar r =
    E.object
        [ ( "shown", E.bool r.shown )
        , ( "imaging", E.bool r.imaging )
        , ( "imager"
          , E.object
                [ ( "profile", E.string r.imager.profile )
                , ( "transmitting", E.bool r.imager.transmitting )
                , ( "transmitEnabled", E.bool r.imager.transmitEnabled )
                , ( "scribbler", E.bool r.imager.scribbler )
                , ( "browsing", E.bool r.imager.browsing )
                ]
          )
        , ( "ping", E.string r.ping )
        , ( "pingEnabled", E.bool r.pingEnabled )
        , ( "ranges", E.list (\n -> E.object [ ( "value", E.int n.value ), ( "label", E.string n.label ) ]) r.ranges )
        , ( "range", E.int r.range )
        ]


vitals : D.Decoder MobileVitals.Reading
vitals =
    D.succeed MobileVitals.Reading
        |> andMap (D.field "rov" D.bool)
        |> andMap (D.field "below" D.float)
        |> andMap (D.field "hull" D.float)
        |> andMap (D.field "battery" D.float)
        |> andMap (D.field "oxygen" D.float)
        |> andMap (D.field "droneHull" D.float)
        |> andMap (D.field "droneBattery" D.float)
        |> andMap (D.field "link" D.float)
        |> andMap (D.field "suspicion" (D.nullable (D.map2 MobileVitals.Alert (D.field "label" D.string) (D.field "score" D.float))))


encodeVitals : MobileVitals.Display -> E.Value
encodeVitals r =
    let
        figure : MobileVitals.Figure -> E.Value
        figure f =
            E.object [ ( "label", E.string f.label ), ( "value", E.string f.value ), ( "danger", E.bool f.danger ) ]

        plain : MobileVitals.Plain -> E.Value
        plain s =
            E.object [ ( "text", E.string s.text ), ( "danger", E.bool s.danger ) ]
    in
    E.object
        [ ( "figures", E.list figure r.figures )
        , ( "sounding", plain r.sounding )
        , ( "suspicion", maybe plain r.suspicion )
        ]


rov : D.Decoder RovTools.Reading
rov =
    let
        drone : D.Decoder RovTools.Drone
        drone =
            D.map6 RovTools.Drone
                (D.field "mode" D.string)
                (D.field "nosePitch" (D.nullable D.float))
                (D.field "battery" D.float)
                (D.field "hull" D.float)
                (D.field "mobility" D.float)
                (D.field "buoyancy" D.float)

        controls : D.Decoder RovTools.Controls
        controls =
            D.map6 RovTools.Controls
                (D.field "deployEnabled" D.bool)
                (D.field "recallEnabled" D.bool)
                (D.field "photoEnabled" D.bool)
                (D.field "photoKey" D.string)
                (D.field "keyHint" D.string)
                (D.field "inverted" D.bool)
    in
    D.succeed RovTools.Reading
        |> andMap (D.field "mission" D.string)
        |> andMap (D.field "rov" D.bool)
        |> andMap (D.field "compact" D.bool)
        |> andMap (D.field "rovTouch" D.bool)
        |> andMap (D.field "active" D.bool)
        |> andMap (D.field "deployed" D.bool)
        |> andMap (D.field "outrunning" D.bool)
        |> andMap (D.field "warning" D.string)
        |> andMap (D.field "distance" D.float)
        |> andMap (D.field "instrumentDistance" D.float)
        |> andMap (D.field "drone" drone)
        |> andMap (D.field "controls" controls)


encodeRov : RovTools.Reading -> E.Value
encodeRov r =
    let
        tools : RovTools.Tools
        tools =
            RovTools.tools r

        monitor : RovTools.Monitor
        monitor =
            RovTools.monitor r

        instruments : RovTools.Instruments
        instruments =
            RovTools.instruments r

        steering : RovTools.Steering
        steering =
            RovTools.steering r
    in
    E.object
        [ ( "tools"
          , E.object
                [ ( "shown", E.bool tools.shown )
                , ( "deployEnabled", E.bool tools.deployEnabled )
                , ( "recallEnabled", E.bool tools.recallEnabled )
                , ( "photoLabel", E.string tools.photoLabel )
                , ( "photoKey", E.string tools.photoKey )
                , ( "photoEnabled", E.bool tools.photoEnabled )
                , ( "keyHint", E.string tools.keyHint )
                ]
          )
        , ( "monitor"
          , E.object
                [ ( "shown", E.bool monitor.shown )
                , ( "danger", E.bool monitor.danger )
                , ( "caution", E.bool monitor.caution )
                , ( "text", E.string monitor.text )
                , ( "recallEnabled", E.bool monitor.recallEnabled )
                ]
          )
        , ( "instruments", E.object [ ( "shown", E.bool instruments.shown ), ( "mode", E.string instruments.mode ), ( "lines", E.list E.string instruments.lines ) ] )
        , ( "steering", E.object [ ( "shown", E.bool steering.shown ), ( "text", E.string steering.text ) ] )
        ]


helm : D.Decoder MobileHelm.Reading
helm =
    let
        vehicle : D.Decoder MobileHelm.Vehicle
        vehicle =
            D.map6 MobileHelm.Vehicle
                (D.field "heading" D.float)
                (D.field "targetHeading" D.float)
                (D.field "depth" D.float)
                (D.field "targetDepth" D.float)
                (D.field "speed" D.float)
                (D.field "targetSpeed" D.float)
    in
    D.map6 MobileHelm.Reading
        (D.field "vehicle" vehicle)
        (D.field "rov" D.bool)
        (D.field "rovTouch" D.bool)
        (D.field "engineHint" D.string)
        (D.field "enabled" D.bool)
        (D.field "held" (D.list D.string))


encodeHelm : MobileHelm.Display -> E.Value
encodeHelm r =
    let
        axis : MobileHelm.Axis -> E.Value
        axis v =
            E.object [ ( "actual", E.string v.actual ), ( "requested", E.string v.requested ) ]
    in
    E.object
        [ ( "heading", axis r.heading )
        , ( "depth", axis r.depth )
        , ( "speed", axis r.speed )
        , ( "speedOrderLabel", E.string r.speedOrderLabel )
        , ( "slider"
          , E.object
                [ ( "min", E.float r.slider.min )
                , ( "max", E.float r.slider.max )
                , ( "value", E.float r.slider.value )
                , ( "valueText", E.string r.slider.valueText )
                , ( "label", E.string r.slider.label )
                , ( "vertical", E.bool r.slider.vertical )
                , ( "actual", E.float r.slider.actual )
                , ( "title", E.string r.slider.title )
                ]
          )
        , ( "stepsEnabled", E.bool r.stepsEnabled )
        , ( "held", E.list E.string r.held )
        , ( "rovStop", E.bool r.rovStop )
        ]


contactsReading : D.Decoder ContactsPanel.Reading
contactsReading =
    let
        fix : D.Decoder ContactsPanel.Fix
        fix =
            D.map2 ContactsPanel.Fix (D.field "source" D.string) (D.field "time" D.float)

        observation : D.Decoder ContactsPanel.Observation
        observation =
            D.succeed ContactsPanel.Observation
                |> andMap (D.field "id" D.string)
                |> andMap (D.field "label" D.string)
                |> andMap (D.field "name" (D.nullable D.string))
                |> andMap (D.field "kind" D.string)
                |> andMap (D.field "identified" D.bool)
                |> andMap (D.field "fix" (D.nullable fix))
                |> andMap (D.field "affiliation" D.string)
                |> andMap (D.field "bearing" D.float)
                |> andMap (D.field "range" (D.nullable D.float))

        torpedo : D.Decoder ContactsPanel.Torpedo
        torpedo =
            D.map6 ContactsPanel.Torpedo
                (D.field "id" D.float)
                (D.field "distance" D.float)
                (D.field "depth" D.float)
                (D.field "speed" D.float)
                (D.field "course" (D.nullable D.float))
                (D.field "heardAt" D.float)
    in
    D.map7 ContactsPanel.Reading
        (D.field "time" D.float)
        (D.field "heading" D.float)
        (D.field "lampContact" (D.nullable D.string))
        (D.field "selected" (D.nullable D.string))
        (D.field "contacts" (D.list observation))
        (D.field "tracks" (D.list torpedo))
        (D.field "handled" D.int)


encodeContacts : ContactsPanel.Display -> E.Value
encodeContacts r =
    let
        contact : ContactsPanel.Contact -> E.Value
        contact c =
            E.object
                [ ( "id", E.string c.id )
                , ( "selected", E.bool c.selected )
                , ( "icon", E.string c.icon )
                , ( "title", E.string c.title )
                , ( "detail", E.string c.detail )
                , ( "bearing", E.string c.bearing )
                ]
    in
    E.object
        [ ( "count", E.string r.count )
        , ( "contacts", E.list contact r.contacts )
        , ( "tracks", E.list (\t -> E.object [ ( "id", E.string t.id ), ( "text", E.string t.text ) ]) r.tracks )
        , ( "handled", E.int r.handled )
        ]


photoMeta : D.Decoder PhotoDetails.Metadata
photoMeta =
    D.map7 PhotoDetails.Metadata
        (D.field "source" D.string)
        (D.field "takenAt" D.float)
        (D.field "receivedAt" (D.nullable D.float))
        (D.field "bearing" D.float)
        (D.field "depth" D.float)
        (D.field "coverage" (D.nullable D.float))
        (D.field "night" D.bool)


photo : D.Decoder PhotoGallery.Photo
photo =
    D.map4 PhotoGallery.Photo (D.field "id" D.string) (D.field "image" D.string) (D.field "caption" D.string) (D.field "meta" photoMeta)


encodeCard : PhotoGallery.Card -> E.Value
encodeCard c =
    E.object [ ( "id", E.string c.id ), ( "image", E.string c.image ), ( "caption", E.string c.caption ), ( "details", E.string c.details ) ]


reconReading : D.Decoder ReconPanel.Reading
reconReading =
    let
        status : D.Decoder ReconPanel.Status
        status =
            D.map6 ReconPanel.Status
                (D.field "title" D.string)
                (D.field "detail" D.string)
                (D.field "linkLabel" D.string)
                (D.field "progress" D.float)
                (D.field "phase" D.string)
                (D.field "cooldownRemaining" D.float)
    in
    D.map5 ReconPanel.Reading
        (D.field "satellite" D.bool)
        (D.field "placing" D.bool)
        (D.field "areaChosen" D.bool)
        (D.field "requestEnabled" D.bool)
        (D.field "status" status)


encodeRecon : ReconPanel.Display -> E.Value
encodeRecon r =
    E.object
        [ ( "shown", E.bool r.shown )
        , ( "title", E.string r.title )
        , ( "detail", E.string r.detail )
        , ( "link", E.string r.link )
        , ( "progress", E.float r.progress )
        , ( "phase", E.string r.phase )
        , ( "loading", E.bool r.loading )
        , ( "requestEnabled", E.bool r.requestEnabled )
        ]


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "sonarTools.describe" ->
            Just (call1 sonar encodeSonar SonarTools.describe)

        "mobileVitals.describe" ->
            Just (call1 vitals encodeVitals MobileVitals.describe)

        "rovTools.describe" ->
            Just (call1 rov identity encodeRov)

        "mobileHelm.describe" ->
            Just (call1 helm encodeHelm MobileHelm.describe)

        "contactsPanel.describe" ->
            Just (call1 contactsReading encodeContacts ContactsPanel.describe)

        "photoGallery.cards" ->
            Just (call1 (D.list photo) (E.list encodeCard) PhotoGallery.cards)

        "photoDetails.text" ->
            Just (call1 photoMeta E.string PhotoDetails.text)

        "reconPanel.describe" ->
            Just (call1 reconReading encodeRecon ReconPanel.describe)

        "seedEntry.parse" ->
            Just (call1 D.string (\seed -> E.object [ ( "valid", E.bool seed.valid ), ( "value", maybe E.int seed.value ) ]) SeedEntry.parse)

        _ ->
            Nothing
