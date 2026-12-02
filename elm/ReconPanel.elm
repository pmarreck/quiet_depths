port module ReconPanel exposing (Display, Model, Msg, Reading, Status, describe, main)

{-| The classified orbital recon panel: the task's stage and what it needs
next, its progress, the radio link, requesting a task, and the chart to
choose its square. Elm renders those readings and the page checks each
request on arrival.
-}

import Browser
import Html exposing (Html, b, button, div, i, p, section, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id, style)
import Html.Events exposing (onClick)


type alias Reading =
    { satellite : Bool, placing : Bool, areaChosen : Bool, requestEnabled : Bool, status : Status }


type alias Status =
    { title : String, detail : String, linkLabel : String, progress : Float, phase : String, cooldownRemaining : Float }


type alias Display =
    { shown : Bool, title : String, detail : String, link : String, progress : Float, phase : String, loading : Bool, requestEnabled : Bool }


describe : Reading -> Display
describe r =
    let
        status : Status
        status =
            r.status

        area : String
        area =
            if r.placing then
                " Tap the chart to place the square."

            else if not r.areaChosen then
                " Select a search square first."

            else
                ""

        cooldown : String
        cooldown =
            if status.cooldownRemaining > 0 && List.member status.phase [ "complete", "idle" ] then
                " Next task in " ++ String.fromInt (ceiling status.cooldownRemaining) ++ " s."

            else
                ""

        progress : Float
        progress =
            status.progress * 100
    in
    { shown = r.satellite
    , title = String.toUpper status.title
    , detail = status.detail ++ area ++ cooldown
    , link =
        status.linkLabel
            ++ (if status.phase == "idle" then
                    ""

                else
                    " · " ++ String.fromInt (round progress) ++ "%"
               )
    , progress = progress
    , phase = status.phase
    , loading = not (List.member status.phase [ "idle", "complete", "failed" ])
    , requestEnabled = r.requestEnabled
    }


port reconReading : (Reading -> msg) -> Sub msg


{-| request or chart.
-}
port reconOrder : String -> Cmd msg


type alias Model =
    Display


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( describe r, Cmd.none )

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
