port module ChartTools exposing (Display, Home, Model, Msg, Reading, describe, main)

{-| The chart's tools: zoom in and out, center on the sub, clear the route,
plot home (extraction, or the gate on the crossing), and place the recon
area when the patrol has satellite support. Elm words the home button.
The page checks each command on arrival. Zoom and centering move the chart.
-}

import Browser
import Html exposing (Html, button, div, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id)
import Html.Events exposing (onClick)
import UiStation exposing (Station(..))


{-| The home button, which a convoy patrol does not have.
-}
type alias Home =
    { shown : Bool, label : String, enabled : Bool }


type alias Reading =
    { view : String, mission : String, extracting : Bool, convoy : Bool, clearEnabled : Bool, homeEnabled : Bool, recon : Bool, reconEnabled : Bool }


type alias Display =
    { shown : Bool, clearEnabled : Bool, home : Home, recon : Bool, reconEnabled : Bool }


describe : Reading -> Display
describe r =
    let
        homeLabel : String
        homeLabel =
            if r.mission == "sneaky-seamen" then
                "PLOT GATE B"

            else if r.mission == "tiebreaker" && not r.extracting then
                "AWAIT FLEET CLEARANCE"

            else
                "PLOT EXTRACTION"
    in
    { shown = UiStation.fromKey r.view == Just Chart
    , clearEnabled = r.clearEnabled
    , home = { shown = not r.convoy, label = homeLabel, enabled = r.homeEnabled }
    , recon = r.recon
    , reconEnabled = r.reconEnabled
    }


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
view model =
    let
        r : Display
        r =
            describe model
    in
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
        { init = \_ -> ( { view = "", mission = "", extracting = False, convoy = False, clearEnabled = False, homeEnabled = False, recon = False, reconEnabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> chartToolsReading Read
        }
