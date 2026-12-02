module SonarPaperDisplay exposing (decoder)

{-| Recorder paper colors and annotations; the browser copies the image and
uses its font metrics when it draws the labels.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.PatrolCalendar exposing (daySeconds)
import Sim.SaveCodec exposing (andMap)


type alias Sheet =
    { width : Float
    , height : Float
    , range : Float
    , near : Float
    , scribbler : Bool
    , writing : Bool
    , browsing : Bool
    , blank : Bool
    }


type alias View =
    { width : Float, height : Float, x : Float, y : Float, now : Float, times : List (Maybe Float) }


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "palette" ->
                        D.succeed palette

                    "draw" ->
                        D.map2 render
                            (D.field "sheet"
                                (D.succeed Sheet
                                    |> andMap (D.field "width" D.float)
                                    |> andMap (D.field "height" D.float)
                                    |> andMap (D.field "range" D.float)
                                    |> andMap (D.field "near" D.float)
                                    |> andMap (D.field "scribbler" D.bool)
                                    |> andMap (D.field "writing" D.bool)
                                    |> andMap (D.field "browsing" D.bool)
                                    |> andMap (D.field "blank" D.bool)
                                )
                            )
                            (D.field "view"
                                (D.map6 View
                                    (D.field "width" D.float)
                                    (D.field "height" D.float)
                                    (D.field "x" D.float)
                                    (D.field "y" D.float)
                                    (D.field "now" D.float)
                                    (D.field "times" (D.list (D.nullable D.float)))
                                )
                            )

                    _ ->
                        D.fail ("Unknown sonar paper display " ++ kind)
            )


palette : E.Value
palette =
    let
        color : Int -> E.Value
        color intensity =
            let
                signal : Float
                signal =
                    toFloat intensity
            in
            E.list E.float [ 12 + signal * 0.96, 12 + signal * 0.63, 9 + signal * 0.22, 255 ]
    in
    E.list color (List.range 0 255)


render : Sheet -> View -> E.Value
render sheet view =
    let
        margin : Float
        margin =
            12

        top : Float
        top =
            if sheet.scribbler then
                68

            else
                56

        bottom : Float
        bottom =
            27

        scanWidth : Float
        scanWidth =
            M.max 1 (view.width - margin * 2)

        scanHeight : Float
        scanHeight =
            M.max 1 (view.height - top - bottom)

        ages : E.Value
        ages =
            if sheet.scribbler then
                E.list identity (timeline sheet.height view.now top scanHeight 0 (-1 / 0) view.times)

            else
                E.list identity []
    in
    E.object
        [ ( "margin", E.float margin )
        , ( "top", E.float top )
        , ( "scanWidth", E.float scanWidth )
        , ( "scanHeight", E.float scanHeight )
        , ( "legendY", E.float (view.height - 8) )
        , ( "tickY", E.float (view.height - bottom) )
        , ( "legendX", E.float (view.width - margin) )
        , ( "center", E.float (view.width / 2) )
        , ( "tickOffset", E.float (scanWidth / 4) )
        , ( "ages", ages )
        , ( "port"
          , E.string
                (if sheet.scribbler then
                    "PORT"

                 else
                    "PORT   /   BOW SECTOR"
                )
          )
        , ( "starboard"
          , E.string
                (if sheet.scribbler then
                    "STBD"

                 else
                    "STBD   " ++ String.fromFloat sheet.range ++ " m"
                )
          )
        , ( "limit", E.string ("MAX " ++ String.fromFloat sheet.range ++ " m") )
        , ( "near", E.string (String.fromFloat sheet.near ++ " m") )
        , ( "prompt"
          , if not sheet.writing && sheet.blank then
                E.string
                    (if sheet.scribbler then
                        "Seafloor strip · Start scan"

                     else
                        "Forward sweep · Start scan"
                    )

            else
                E.null
          )
        , ( "cursor"
          , if sheet.browsing then
                E.null

            else
                E.object
                    [ ( "x", E.float (margin + (view.x + 0.5) * scanWidth / sheet.width) )
                    , ( "y", E.float (top + (view.y + 0.5) * scanHeight / sheet.height) )
                    , ( "glow"
                      , E.int
                            (if sheet.writing then
                                7

                             else
                                3
                            )
                      )
                    , ( "color"
                      , E.string
                            (if sheet.writing then
                                "#fff6c2"

                             else
                                "#e6c789"
                            )
                      )
                    ]
          )
        ]


timeline : Float -> Float -> Float -> Float -> Int -> Float -> List (Maybe Float) -> List E.Value
timeline height now top span row last times =
    case times of
        stamp :: ((earlier :: _) as rest) ->
            let
                next : Float -> List E.Value
                next label =
                    timeline height now top span (row + 1) label rest
            in
            case stamp of
                Nothing ->
                    next last

                Just time ->
                    let
                        minute : Float
                        minute =
                            daySeconds / (24 * 60)

                        sameMinute : Bool
                        sameMinute =
                            Maybe.map (\before -> floor (time / minute) == floor (before / minute)) earlier
                                |> Maybe.withDefault False
                    in
                    if row /= 0 && sameMinute then
                        next last

                    else
                        let
                            position : Float
                            position =
                                top + (toFloat row + 0.5) * span / height

                            show : Bool
                            show =
                                14 <= position - last && position + 12 < top + span

                            label : E.Value
                            label =
                                if show then
                                    E.string (String.fromInt (max 0 (round ((now - time) / minute))) ++ "m ago")

                                else
                                    E.null
                        in
                        E.object [ ( "y", E.float position ), ( "label", label ) ]
                            :: next
                                (if show then
                                    position

                                 else
                                    last
                                )

        _ ->
            []
