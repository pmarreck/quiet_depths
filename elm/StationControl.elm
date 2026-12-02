module StationControl exposing (decoder)

{-| Interpret outgoing station view events against the current controls.
The host performs viewport, paper recorder and worker effects.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import StationSave
import UiTime


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "sonar" ->
                        D.map4 sonar
                            (D.field "tool" D.string)
                            (D.field "instrument" D.string)
                            (D.maybe (D.field "value" StationSave.profile))
                            (D.field "range" D.float)

                    "chart" ->
                        D.map chart (D.field "tool" D.string)

                    "cycleTime" ->
                        D.map (UiTime.next >> E.int) (D.field "rate" D.float)

                    "telegraph" ->
                        D.map2 (\view lever -> E.bool (view == "drone" && M.isZero lever))
                            (D.field "view" D.string)
                            (D.field "lever" D.float)

                    "quiet" ->
                        D.map2 quietSettings
                            (D.field "view" D.string)
                            (D.field "quiet" (D.nullable D.bool))

                    "orderSheet" ->
                        D.map5 orderSheet
                            (D.field "order" D.string)
                            (D.field "axis" D.string)
                            (D.field "active" (D.nullable D.string))
                            (D.field "drone" D.bool)
                            (D.field "view" D.string)

                    _ ->
                        D.fail ("Unknown station control " ++ kind)
            )


action : String -> List ( String, E.Value ) -> E.Value
action kind fields =
    E.object (( "kind", E.string kind ) :: fields)


sonar : String -> String -> Maybe String -> Float -> E.Value
sonar tool instrument profile range =
    case tool of
        "profile" ->
            if instrument /= "bearings" then
                Maybe.map (\value -> action "profile" [ ( "profile", E.string value ) ]) profile
                    |> Maybe.withDefault E.null

            else
                E.null

        "clear" ->
            if instrument == "scribbler" then
                action "clear" []

            else
                E.null

        "live" ->
            if instrument == "scribbler" then
                action "live" []

            else
                E.null

        "range" ->
            if List.member range StationSave.sonarRanges then
                action "range" [ ( "range", E.float range ) ]

            else
                E.null

        _ ->
            E.null


chart : String -> E.Value
chart tool =
    case tool of
        "zoomIn" ->
            action "zoom" [ ( "factor", E.float 1.4 ) ]

        "zoomOut" ->
            action "zoom" [ ( "factor", E.float (1 / 1.4) ) ]

        "center" ->
            action "center" []

        _ ->
            E.null


quietSettings : String -> Maybe Bool -> E.Value
quietSettings view quiet =
    E.object
        (case ( view, quiet ) of
            ( "drone", _ ) ->
                []

            ( _, Just True ) ->
                [ ( "silent", E.bool True ), ( "engine", E.string "electric" ) ]

            ( _, Just False ) ->
                [ ( "silent", E.bool False ) ]

            _ ->
                []
        )


orderSheet : String -> String -> Maybe String -> Bool -> String -> E.Value
orderSheet order axis active drone view =
    E.string
        (if order == "close" then
            "close"

         else if order == "set" && active == Just axis && not (String.isEmpty axis) && drone == (view == "drone") && view /= "orbit" then
            "set"

         else
            "ignore"
        )
