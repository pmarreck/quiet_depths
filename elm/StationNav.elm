port module StationNav exposing (Change, Model, Msg, Reading, Request, apply, main)

{-| Owns the current station, the station to return to from orbit, and pause.
The page applies the effects of each transition.
-}

import Browser
import Html exposing (Html, button, nav, span, text)
import Html.Attributes exposing (attribute, class, classList)
import Html.Events exposing (onClick)
import Json.Decode as D
import StationSave
import UiNavigation as Navigation
import UiStation exposing (Station(..))


type alias Reading =
    { scopeAvailable : Bool, rovAvailable : Bool, rovLost : Bool }


type alias Request =
    { id : Int
    , action : String
    , view : String
    , previous : String
    , surfaced : Bool
    , paused : Bool
    , available : Navigation.Availability
    }


type alias Change =
    { id : Int, view : String, previous : String, paused : Bool, effect : String, zoom : Maybe String }


type alias ValidationRequest =
    { id : Int, snapshot : D.Value }


type alias Validation =
    { id : Int, problem : Maybe String }


type alias Model =
    { reading : Reading, navigation : Navigation.State }


port stationNavReading : (Reading -> msg) -> Sub msg


port stationChosen : String -> Cmd msg


port stationRequested : (Request -> msg) -> Sub msg


port stationChanged : Change -> Cmd msg


port validateStation : (ValidationRequest -> msg) -> Sub msg


port stationValidated : Validation -> Cmd msg


type Msg
    = Read Reading
    | Choose Station
    | Navigate Request
    | Validate ValidationRequest


type alias Tab =
    { short : String, label : String }


tab : Station -> Tab
tab station =
    case station of
        Scope ->
            { short = "Scope", label = "PERISCOPE" }

        Sonar ->
            { short = "Sonar", label = "SONAR" }

        Chart ->
            { short = "Chart", label = "CHART" }

        Rov ->
            { short = "ROV", label = "DRONE" }

        Tower ->
            { short = "Tower", label = "CONNING TOWER" }

        Gun ->
            { short = "Gun", label = "DECK GUN" }

        Photos ->
            { short = "Photos", label = "PHOTOS" }


intent : Request -> Maybe Navigation.Intent
intent r =
    case r.action of
        "select" ->
            Maybe.map Navigation.Select (Navigation.fromKey r.view)

        "begin" ->
            Just (Navigation.Begin r.surfaced)

        "restore" ->
            Maybe.map2 Navigation.Restore
                (Navigation.fromKey r.view)
                (UiStation.fromKey r.previous)

        "orbit" ->
            Just Navigation.ToggleOrbit

        "scope-lost" ->
            Just Navigation.ScopeLost

        "toggle-pause" ->
            Just Navigation.TogglePause

        "pause" ->
            Just (Navigation.SetPause r.paused)

        _ ->
            Nothing


apply : Request -> Navigation.State -> ( Navigation.State, Change )
apply request current =
    let
        result : Navigation.Decision
        result =
            case intent request of
                Just next ->
                    Navigation.update request.available next current

                Nothing ->
                    { state = current, effect = Navigation.Stay }

        ( effect, zoom ) =
            case result.effect of
                Navigation.Stay ->
                    ( "stay", Nothing )

                Navigation.Switch requested ->
                    ( "switch", Just (Navigation.key requested) )

                Navigation.EnterOrbit ->
                    ( "enter-orbit", Just "orbit" )

                Navigation.LeaveOrbit requested ->
                    ( "leave-orbit", Maybe.map Navigation.key requested )

                Navigation.Fallback ->
                    ( "fallback", Nothing )

                Navigation.PauseChanged ->
                    ( "pause", Nothing )
    in
    ( result.state
    , { id = request.id
      , view = Navigation.key result.state.active
      , previous = UiStation.key result.state.previous
      , paused = result.state.paused
      , effect = effect
      , zoom = zoom
      }
    )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read next ->
            ( { model | reading = next }, Cmd.none )

        Choose station ->
            ( model, stationChosen (UiStation.key station) )

        Validate request ->
            ( model, stationValidated { id = request.id, problem = StationSave.problem request.snapshot } )

        Navigate request ->
            let
                ( next, change ) =
                    apply request model.navigation
            in
            ( { model | navigation = next }, stationChanged change )


stationButton : Navigation.View -> Reading -> Int -> Station -> Html Msg
stationButton current reading index station =
    let
        spec : Tab
        spec =
            tab station

        key : String
        key =
            UiStation.key station

        active : Bool
        active =
            current == Navigation.StationView station

        unavailable : Bool
        unavailable =
            (station == Scope && not reading.scopeAvailable) || (station == Rov && not reading.rovAvailable)

        lost : Bool
        lost =
            station == Rov && reading.rovLost
    in
    button
        [ attribute "data-view" key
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


view : Model -> Html Msg
view model =
    nav [ class "stations", attribute "aria-label" "Stations" ]
        (List.indexedMap (stationButton model.navigation.active model.reading) UiStation.all)


main : Program Bool Model Msg
main =
    Browser.element
        { init =
            \scene ->
                ( { reading = { scopeAvailable = True, rovAvailable = True, rovLost = False }
                  , navigation = Navigation.initial scene
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.batch [ stationNavReading Read, stationRequested Navigate, validateStation Validate ]
        }
