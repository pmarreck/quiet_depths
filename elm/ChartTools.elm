port module ChartTools exposing (Home, Model, Msg, Reading, main)

{-| The chart's tools: zoom in and out, center on the sub, clear the route,
plot home (extraction, or the gate on the crossing), and place the recon
area when the patrol has satellite support. JavaScript words the home
button, says what may be used, and checks the commands when they arrive;
zoom and centering move only the chart's view.
-}

import Browser
import Html exposing (Html, button, div, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id)
import Html.Events exposing (onClick)


{-| The home button, which a convoy patrol does not have.
-}
type alias Home =
    { shown : Bool, label : String, enabled : Bool }


type alias Reading =
    { shown : Bool, clearEnabled : Bool, home : Home, recon : Bool, reconEnabled : Bool }


port chartToolsReading : (Reading -> msg) -> Sub msg


{-| zoomIn, zoomOut, center, clear, home or recon.
-}
port chartToolsOrder : String -> Cmd msg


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
            ( model, chartToolsOrder kind )


view : Model -> Html Msg
view r =
    div [ id "chart-tools", class "chart-tools", classList [ ( "hidden", not r.shown ) ] ]
        [ button [ id "chart-zoom-out", attribute "aria-label" "Zoom chart out", onClick (Give "zoomOut") ] [ text "−" ]
        , button [ id "chart-zoom-in", attribute "aria-label" "Zoom chart in", onClick (Give "zoomIn") ] [ text "+" ]
        , button [ id "center-chart", onClick (Give "center") ] [ text "CENTER SUB" ]
        , button [ id "clear-route", disabled (not r.clearEnabled), onClick (Give "clear") ] [ text "CLEAR ROUTE" ]
        , button [ id "plot-home", hidden (not r.home.shown), disabled (not r.home.enabled), onClick (Give "home") ] [ text r.home.label ]
        , button [ id "recon-place", classList [ ( "hidden", not r.recon ) ], disabled (not r.reconEnabled), onClick (Give "recon") ] [ text "RECON AREA" ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { shown = False, clearEnabled = False, home = { shown = True, label = "PLOT EXTRACTION", enabled = False }, recon = False, reconEnabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> chartToolsReading Read
        }
