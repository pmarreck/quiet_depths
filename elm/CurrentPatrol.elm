port module CurrentPatrol exposing (Conditions, Display, Entry, Model, Msg, Reading, Setup, SetupFacts, describe, main, setup)

{-| The current patrol in the briefing, shown when there is one: its
captain and mission, its seed (pressing it copies the seed), reusing its
setup for a new patrol, continuing it when it can be resumed, and the
status of the last of those. The browser supplies saved patrol facts and
carries out clipboard and storage effects.
-}

import Browser
import Html exposing (Html, b, button, div, section, small, span, text)
import Html.Attributes exposing (attribute, class, classList, hidden, id, title, type_)
import Html.Events exposing (onClick)
import PatrolMission
import Sim.Environment as Environment


type alias SetupFacts =
    { mission : String, seed : Int, startHour : Float, startWeather : String, changing : Bool }


type alias Entry =
    { captain : String, status : String, facts : SetupFacts }


type alias Reading =
    { patrol : Maybe Entry, status : String }


type alias Display =
    { shown : Bool, mission : String, seed : String, status : String, resumable : Bool }


type alias Conditions =
    { timeOfDay : String, weather : String, changing : Bool }


type alias Setup =
    { mission : String, seed : Int, conditions : Conditions }


port currentPatrolReading : (Reading -> msg) -> Sub msg


{-| Copy the seed or resume the current patrol.
-}
port currentPatrolOrder : String -> Cmd msg


port currentPatrolReuse : Setup -> Cmd msg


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

        Give "reuse" ->
            ( model, Maybe.map (.facts >> setup >> currentPatrolReuse) model.patrol |> Maybe.withDefault Cmd.none )

        Give kind ->
            ( model, currentPatrolOrder kind )


describe : Reading -> Display
describe reading =
    case reading.patrol of
        Nothing ->
            Display False "" "" reading.status False

        Just patrol ->
            let
                name : String
                name =
                    PatrolMission.fromId patrol.facts.mission
                        |> Maybe.map (PatrolMission.briefing >> .name)
                        |> Maybe.withDefault "Unknown mission"
            in
            Display True ("Captain " ++ patrol.captain ++ " · " ++ name) (String.fromInt patrol.facts.seed) reading.status (patrol.status == "patrol")


setup : SetupFacts -> Setup
setup facts =
    let
        startsAt : String -> Bool
        startsAt id =
            Environment.timeHours id |> Maybe.map (\entry -> entry.hour == facts.startHour) |> Maybe.withDefault False

        timeOfDay : String
        timeOfDay =
            Environment.timeIds |> List.filter startsAt |> List.head |> Maybe.withDefault "random"
    in
    Setup facts.mission facts.seed (Conditions timeOfDay facts.startWeather facts.changing)


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            describe model
    in
    section [ id "current-patrol", hidden (not r.shown), attribute "aria-label" "Current patrol" ]
        [ span [ class "eyebrow" ] [ text "CURRENT PATROL" ]
        , b [ id "current-mission" ] [ text r.mission ]
        , div [ class "seed-actions" ]
            [ button [ type_ "button", id "current-seed", title "Copy current patrol seed", attribute "aria-label" ("Copy patrol seed " ++ r.seed), onClick (Give "copy") ] [ text ("Seed " ++ r.seed) ]
            , button [ type_ "button", id "reuse-patrol", onClick (Give "reuse") ] [ text "Use this setup" ]
            ]
        , button [ id "resume", class "resume-button", classList [ ( "hidden", not r.resumable ) ], onClick (Give "resume") ] [ text "CONTINUE SAVED PATROL" ]
        , small [ id "current-seed-status", attribute "role" "status" ] [ text r.status ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { patrol = Nothing, status = "" }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> currentPatrolReading Read
        }
