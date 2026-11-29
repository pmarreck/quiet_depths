port module ReconPanel exposing (Model, Msg, Reading, main)

{-| The classified orbital recon panel: the task's stage and what it needs
next, its progress, the radio link, requesting a task, and the chart to
choose its square. The page words it and checks a request as the command
it is when it arrives.
-}

import Browser
import Html exposing (Html, b, button, div, i, p, section, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id, style)
import Html.Events exposing (onClick)


type alias Reading =
    { shown : Bool, title : String, detail : String, link : String, progress : Float, phase : String, loading : Bool, requestEnabled : Bool }


port reconReading : (Reading -> msg) -> Sub msg


{-| request or chart.
-}
port reconOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give kind ->
            ( model, reconOrder kind )


view : Model -> Html Msg
view r =
    section [ id "recon-panel", class "recon-panel", classList [ ( "hidden", not r.shown ), ( "loading", r.loading ) ], attribute "data-phase" r.phase ]
        [ div [ class "section-heading" ] [ text "CLASSIFIED ORBITAL RECON" ]
        , b [ id "recon-title" ] [ text r.title ]
        , p [ id "recon-detail" ] [ text r.detail ]
        , div
            [ class "recon-meter"
            , attribute "role" "progressbar"
            , attribute "aria-label" "Reconnaissance stage progress"
            , attribute "aria-valuemin" "0"
            , attribute "aria-valuemax" "100"
            , attribute "aria-valuenow" (String.fromInt (round r.progress))
            ]
            [ i [ id "recon-progress", style "width" (String.fromFloat r.progress ++ "%") ] [] ]
        , span [ id "recon-link" ] [ text r.link ]
        , button [ id "request-recon", attribute "data-command" "true", disabled (not r.requestEnabled), onClick (Give "request") ] [ text "REQUEST 10 KM RECON" ]
        , button [ id "show-recon-chart", classList [ ( "hidden", not r.shown ) ], onClick (Give "chart") ] [ text "CHART / AREA" ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { shown = True, title = "PLACE A SEARCH AREA", detail = "", link = "", progress = 0, phase = "idle", loading = False, requestEnabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> reconReading Read
        }
