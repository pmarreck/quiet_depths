module SimHarness.Helm exposing (function)

{-| Calls the production helm and exact order sheet displays.
-}

import HelmReadout
import Json.Decode as D
import Json.Encode as E
import OrderSheet
import SimHarness.Codec exposing (call1, call2)


helm : D.Decoder HelmReadout.Helm
helm =
    D.map6 HelmReadout.Helm
        (D.field "heading" D.float)
        (D.field "targetHeading" D.float)
        (D.field "depth" D.float)
        (D.field "targetDepth" D.float)
        (D.field "speed" D.float)
        (D.field "targetSpeed" D.float)


axis : D.Decoder HelmReadout.Axis
axis =
    D.string
        |> D.andThen
            (\name ->
                case HelmReadout.axis name of
                    Just which ->
                        D.succeed which

                    Nothing ->
                        D.fail ("Unknown helm axis " ++ name)
            )


reading : D.Decoder HelmReadout.Reading
reading =
    D.map5 HelmReadout.Reading
        (D.field "helm" helm)
        (D.field "drone" D.bool)
        (D.field "noise" D.float)
        (D.field "enabled" D.bool)
        (D.field "handled" D.int)


encodeAxis : HelmReadout.Display -> E.Value
encodeAxis r =
    E.object
        [ ( "value", E.string r.value )
        , ( "sublabel", E.string r.sublabel )
        , ( "sublabelColor", E.string r.sublabelColor )
        , ( "min", E.float r.min )
        , ( "max", E.float r.max )
        , ( "step", E.float r.step )
        , ( "requested", E.float r.requested )
        , ( "actual", E.float r.actual )
        , ( "actualPercent", E.float r.actualPercent )
        , ( "valueText", E.string r.valueText )
        , ( "ariaLabel", E.string r.ariaLabel )
        , ( "act", E.string r.act )
        , ( "req", E.string r.req )
        , ( "enabled", E.bool r.enabled )
        , ( "presets", E.list (\p -> E.object [ ( "label", E.string p.label ), ( "value", E.float p.value ) ]) r.presets )
        , ( "handled", E.int r.handled )
        ]


sheet : D.Decoder OrderSheet.Reading
sheet =
    D.map5 OrderSheet.Reading
        (D.field "axis" (D.nullable D.string))
        (D.field "helm" helm)
        (D.field "drone" D.bool)
        (D.field "enabled" D.bool)
        (D.field "handled" D.int)


encodeSheet : OrderSheet.Display -> E.Value
encodeSheet r =
    E.object
        [ ( "open", E.bool r.open )
        , ( "axis", E.string r.axis )
        , ( "title", E.string r.title )
        , ( "min", E.float r.min )
        , ( "max", E.float r.max )
        , ( "step", E.float r.step )
        , ( "requested", E.float r.requested )
        , ( "actual", E.string r.actual )
        , ( "enabled", E.bool r.enabled )
        , ( "presets", E.bool r.presets )
        , ( "handled", E.int r.handled )
        ]


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "helmReadout.describe" ->
            Just (call2 axis reading encodeAxis HelmReadout.describe)

        "orderSheet.describe" ->
            Just (call1 sheet encodeSheet OrderSheet.describe)

        _ ->
            Nothing
