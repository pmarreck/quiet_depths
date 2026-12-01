port module StationNav exposing (Msg, Reading, main)

{-| The station tabs and their equipment-dependent labels. The host applies a
station change to the camera, input, and save state.
-}

import Browser
import Html exposing (Html, button, nav, span, text)
import Html.Attributes exposing (attribute, class, classList)
import Html.Events exposing (onClick)


type alias Reading =
    { active : String, scopeAvailable : Bool, rovAvailable : Bool, rovLost : Bool }


port stationNavReading : (Reading -> msg) -> Sub msg


port stationChosen : String -> Cmd msg


type Station
    = Scope
    | Sonar
    | Chart
    | Rov
    | Tower
    | Gun
    | Photos


type Msg
    = Read Reading
    | Choose Station


stations : List Station
stations =
    [ Scope, Sonar, Chart, Rov, Tower, Gun, Photos ]


type alias Tab =
    { key : String, short : String, label : String }


tab : Station -> Tab
tab station =
    case station of
        Scope ->
            { key = "scope", short = "Scope", label = "PERISCOPE" }

        Sonar ->
            { key = "sonar", short = "Sonar", label = "SONAR" }

        Chart ->
            { key = "chart", short = "Chart", label = "CHART" }

        Rov ->
            { key = "drone", short = "ROV", label = "DRONE" }

        Tower ->
            { key = "tower", short = "Tower", label = "CONNING TOWER" }

        Gun ->
            { key = "gun", short = "Gun", label = "DECK GUN" }

        Photos ->
            { key = "photos", short = "Photos", label = "PHOTOS" }


update : Msg -> Reading -> ( Reading, Cmd Msg )
update msg reading =
    case msg of
        Read next ->
            ( next, Cmd.none )

        Choose station ->
            ( reading, stationChosen (tab station).key )


stationButton : Reading -> Int -> Station -> Html Msg
stationButton reading index station =
    let
        spec : Tab
        spec =
            tab station

        active : Bool
        active =
            reading.active == spec.key

        unavailable : Bool
        unavailable =
            (station == Scope && not reading.scopeAvailable) || (station == Rov && not reading.rovAvailable)

        lost : Bool
        lost =
            station == Rov && reading.rovLost
    in
    button
        [ attribute "data-view" spec.key
        , attribute "data-short" spec.short
        , attribute "aria-pressed"
            (if active then
                "true"

             else
                "false"
            )
        , classList [ ( "active", active ), ( "hidden", unavailable ), ( "damaged", lost ) ]
        , onClick (Choose station)
        ]
        ([ span [] [ text ("0" ++ String.fromInt (index + 1)) ]
         , text
            (if lost then
                " DRONE LOST"

             else
                " " ++ spec.label
            )
         ]
            ++ (if station == Scope then
                    [ span [ class "wide-label" ] [ text " & CONTROLS" ] ]

                else
                    []
               )
        )


view : Reading -> Html Msg
view reading =
    nav [ class "stations", attribute "aria-label" "Stations" ]
        (List.indexedMap (stationButton reading) stations)


main : Program () Reading Msg
main =
    Browser.element
        { init = \() -> ( { active = "scope", scopeAvailable = True, rovAvailable = True, rovLost = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> stationNavReading Read
        }
