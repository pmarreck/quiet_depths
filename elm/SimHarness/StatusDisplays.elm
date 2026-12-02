module SimHarness.StatusDisplays exposing (function)

{-| Calls the soundings, weather, resource and footer displays.
-}

import FooterStatus
import Json.Decode as D
import Json.Encode as E
import ResourcePanel
import SimHarness.Codec exposing (call1)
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

        _ ->
            Nothing
