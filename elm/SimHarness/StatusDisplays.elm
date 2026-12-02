module SimHarness.StatusDisplays exposing (function)

{-| Calls the soundings, weather, resource, footer, log and sound displays.
-}

import CaptainsLog
import FooterStatus
import Json.Decode as D
import Json.Encode as E
import ResourcePanel
import SimHarness.Codec exposing (call1)
import SoundToggle
import Soundings
import StationStrip


soundings : D.Decoder Soundings.Reading
soundings =
    D.map4 Soundings.Reading (D.field "drone" D.bool) (D.field "belowKeel" D.float) (D.field "waterDepth" D.float) (D.field "wind" D.float)


encodeSoundings : Soundings.Display -> E.Value
encodeSoundings r =
    E.object
        [ ( "drone", E.bool r.drone )
        , ( "belowKeel", E.float r.belowKeel )
        , ( "belowKeelText", E.string r.belowKeelText )
        , ( "waterDepthText", E.string r.waterDepthText )
        , ( "windText", E.string r.windText )
        ]


station : D.Decoder StationStrip.Reading
station =
    D.map8 StationStrip.Reading
        (D.field "bottomed" D.bool)
        (D.field "depth" D.float)
        (D.field "silent" D.bool)
        (D.field "phase" D.string)
        (D.field "weather" D.string)
        (D.field "seaState" D.float)
        (D.field "date" D.string)
        (D.field "hour" D.float)


encodeStation : StationStrip.Display -> E.Value
encodeStation r =
    E.object
        [ ( "bottomed", E.bool r.bottomed )
        , ( "surfaced", E.bool r.surfaced )
        , ( "depth", E.float r.depth )
        , ( "silent", E.bool r.silent )
        , ( "weather", E.string r.weather )
        , ( "date", E.string r.date )
        , ( "hour", E.float r.hour )
        ]


resources : D.Decoder ResourcePanel.Reading
resources =
    D.map5 ResourcePanel.Reading
        (D.field "battery" D.float)
        (D.field "oxygen" D.float)
        (D.field "fuel" D.float)
        (D.field "batteryBank" D.float)
        (D.field "fuelTank" D.float)


encodeGauge : ResourcePanel.Gauge -> E.Value
encodeGauge r =
    E.object [ ( "key", E.string r.key ), ( "level", E.float r.level ), ( "text", E.string r.text ) ]


footer : D.Decoder FooterStatus.Reading
footer =
    D.map5 FooterStatus.Reading
        (D.field "show" D.bool)
        (D.field "alert" D.float)
        (D.field "suspicion" D.string)
        (D.field "noise" D.float)
        (D.field "belowKeel" D.float)


encodeFooter : FooterStatus.Display -> E.Value
encodeFooter r =
    E.object
        [ ( "show", E.bool r.show )
        , ( "alert", E.float r.alert )
        , ( "alertText", E.string r.alertText )
        , ( "noiseText", E.string r.noiseText )
        , ( "clearanceText", E.string r.clearanceText )
        ]


logEntries : D.Decoder CaptainsLog.Reading
logEntries =
    D.list
        (D.map4 CaptainsLog.Entry
            (D.field "key" D.string)
            (D.field "kind" D.string)
            (D.field "seconds" D.float)
            (D.field "text" D.string)
        )


encodeLog : CaptainsLog.Display -> E.Value
encodeLog r =
    E.object
        [ ( "count", E.string r.count )
        , ( "entries"
          , E.list
                (\row -> E.object [ ( "key", E.string row.key ), ( "kind", E.string row.kind ), ( "time", E.string row.time ), ( "text", E.string row.text ) ])
                r.entries
          )
        ]


sound : D.Decoder SoundToggle.Reading
sound =
    let
        receipt : D.Decoder SoundToggle.Receipt
        receipt =
            D.map6 SoundToggle.Receipt
                (D.field "kind" (D.nullable D.string))
                (D.field "delay" D.float)
                (D.field "gain" D.float)
                (D.field "cutoff" D.float)
                (D.field "currentGain" (D.nullable D.float))
                (D.field "currentCutoff" (D.nullable D.float))

        status : D.Decoder SoundToggle.Status
        status =
            D.map4 SoundToggle.Status
                (D.field "context" D.string)
                (D.field "engines" D.int)
                (D.field "effects" D.int)
                (D.field "last" (D.nullable receipt))
    in
    D.map2 SoundToggle.Reading (D.field "on" D.bool) (D.field "status" (D.nullable status))


encodeSound : SoundToggle.Model -> E.Value
encodeSound r =
    E.object
        [ ( "on", E.bool r.on )
        , ( "audio", E.list (\a -> E.object [ ( "name", E.string a.name ), ( "value", E.string a.value ) ]) r.audio )
        ]


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "soundings.describe" ->
            Just (call1 soundings encodeSoundings Soundings.describe)

        "stationStrip.describe" ->
            Just (call1 station encodeStation StationStrip.describe)

        "resourcePanel.gauges" ->
            Just (call1 resources (E.list encodeGauge) ResourcePanel.gauges)

        "footerStatus.describe" ->
            Just (call1 footer encodeFooter FooterStatus.describe)

        "captainsLog.describe" ->
            Just (call1 logEntries encodeLog CaptainsLog.describe)

        "soundToggle.describe" ->
            Just (call1 sound encodeSound SoundToggle.describe)

        _ ->
            Nothing
