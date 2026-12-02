module SimHarness.AlertDisplays exposing (function)

{-| Calls the beacon, pressure warning and patrol notices used by the page.
-}

import Json.Decode as D
import Json.Encode as E
import PressureWarning
import RedBeacon
import SimHarness.Codec exposing (andMap, arg, call1)
import StatusTicker


context : D.Decoder StatusTicker.Context
context =
    D.succeed StatusTicker.Context
        |> andMap (D.field "status" D.string)
        |> andMap (D.field "blackout" D.bool)
        |> andMap (D.field "opticalActive" D.bool)
        |> andMap (D.field "soundOn" D.bool)
        |> andMap (D.field "showSuspicion" D.bool)
        |> andMap (D.field "airSupport" D.bool)
        |> andMap (D.field "view" D.string)
        |> andMap (D.field "rate" D.float)
        |> andMap (D.field "paused" D.bool)
        |> andMap (D.field "time" D.float)
        |> andMap (D.field "startHour" D.float)
        |> andMap (D.field "heading" D.float)
        |> andMap (D.field "targetHeading" D.float)
        |> andMap (D.field "speed" D.float)
        |> andMap (D.field "x" D.float)
        |> andMap (D.field "y" D.float)
        |> andMap (D.field "strike" (D.nullable (D.map3 StatusTicker.Strike (D.field "x" D.float) (D.field "y" D.float) (D.field "time" D.float))))


notice : D.Decoder StatusTicker.Notice
notice =
    D.map3 StatusTicker.Notice (D.field "id" D.string) (D.field "text" D.string) (D.field "critical" (D.nullable D.bool))


facts : D.Decoder StatusTicker.Facts
facts =
    D.succeed StatusTicker.Facts
        |> andMap (D.field "threats" (D.list (D.map2 StatusTicker.Threat (D.field "id" D.float) (D.field "arrival" (D.nullable D.float)))))
        |> andMap (D.field "hazards" (D.list notice))
        |> andMap (D.field "transmission" D.string)
        |> andMap (D.field "damage" (D.list notice))
        |> andMap (D.field "suspicion" (D.nullable D.float))
        |> andMap (D.field "suspicionLabel" D.string)
        |> andMap (D.field "fleet" (D.nullable notice))
        |> andMap (D.field "hailRequested" D.bool)
        |> andMap (D.field "hail" (D.nullable D.string))
        |> andMap (D.field "telegram" (D.nullable notice))
        |> andMap (D.field "air" (D.nullable notice))
        |> andMap (D.field "reports" (D.list notice))


encodeNotice : StatusTicker.Notice -> E.Value
encodeNotice n =
    E.object
        ([ ( "id", E.string n.id ), ( "text", E.string n.text ) ]
            ++ (case n.critical of
                    Just mark ->
                        [ ( "critical", E.bool mark ) ]

                    Nothing ->
                        []
               )
        )


beacon : D.Decoder RedBeacon.Reading
beacon =
    D.map5 RedBeacon.Reading
        (D.field "blackout" D.bool)
        (D.field "criticalBattery" D.bool)
        (D.field "pressureAlarm" D.float)
        (D.field "seriousRepairs" D.bool)
        (D.field "threats" D.int)


encodeBeacon : RedBeacon.Model -> E.Value
encodeBeacon r =
    E.object [ ( "lit", E.bool r.lit ), ( "label", E.string r.label ) ]


pressure : D.Decoder PressureWarning.Reading
pressure =
    D.map4 PressureWarning.Reading
        (D.field "station" D.string)
        (D.field "status" D.string)
        (D.field "level" D.float)
        (D.field "limit" D.float)


encodePressure : PressureWarning.Model -> E.Value
encodePressure r =
    E.object [ ( "shown", E.bool r.shown ), ( "critical", E.bool r.critical ), ( "text", E.string r.text ) ]


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "statusTicker.describe" ->
            Just (call1 (D.map2 StatusTicker.Reading (D.field "context" context) (D.field "facts" facts)) (E.list encodeNotice) StatusTicker.describe)

        "statusTicker.etaText" ->
            Just (D.map4 (\arrival now rate paused -> E.string (StatusTicker.etaText arrival now rate paused)) (arg 0 D.float) (arg 1 D.float) (arg 2 D.float) (arg 3 D.bool))

        "redBeacon.describe" ->
            Just (call1 beacon encodeBeacon RedBeacon.describe)

        "pressureWarning.describe" ->
            Just (call1 pressure encodePressure PressureWarning.describe)

        _ ->
            Nothing
