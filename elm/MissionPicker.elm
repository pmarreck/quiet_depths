port module MissionPicker exposing (Choice, Conditions, Flags, Model, Msg, Slot, Slots, main)

import Browser
import Html exposing (Html, b, button, details, div, fieldset, img, input, label, legend, option, p, select, small, span, summary, text)
import Html.Attributes exposing (alt, attribute, checked, class, classList, disabled, id, selected, src, type_, value)
import Html.Events exposing (onCheck, onClick, onInput)
import Json.Decode as Decode
import PatrolDifficulty
import PatrolMission exposing (Mission)
import Sim.Difficulty as Difficulty exposing (Difficulty)
import Sim.Environment as Environment


type alias Flags =
    { selected : String
    , difficulty : Decode.Value
    , pauseKey : String
    }


type alias Choice =
    { id : String, name : String }


type alias Conditions =
    { timeOfDay : String, weather : String, changing : Bool }


type alias Setup =
    { mission : String, conditions : Conditions }


type alias PatrolRequest =
    { setup : Setup, difficulty : Difficulty }


type alias Slot =
    { id : Int, revision : String, image : String, label : String }


type alias Slots =
    { entries : List Slot, canSave : Bool, message : String }


type alias Model =
    { selected : Mission, pauseKey : String, difficulty : Difficulty, slots : Slots, confirm : Maybe Slot, busy : Bool, conditions : Conditions }


type Msg
    = Choose Mission
    | BeginPatrol
    | SelectSetup Setup
    | SetTime String
    | SetWeather String
    | SetChanging Bool
    | ChangeDifficulty PatrolDifficulty.Msg
    | ShowDifficulty Decode.Value
    | ShowPauseKey String
    | Refresh Slots
    | Save Slot
    | Confirm Slot
    | Cancel
    | Load Slot
    | Transfer String Int String


port difficultyChanged : Difficulty -> Cmd msg


port showDifficulty : (Decode.Value -> msg) -> Sub msg


port showPauseKey : (String -> msg) -> Sub msg


port beginPatrol : (() -> msg) -> Sub msg


port patrolRequested : PatrolRequest -> Cmd msg


port selectSetup : (Setup -> msg) -> Sub msg


port showSlots : (Slots -> msg) -> Sub msg


port saveSlot : { id : Int, revision : String } -> Cmd msg


port readSlot : { id : Int, revision : String } -> Cmd msg


port transferFile : { action : String, id : Int, revision : String, setup : Setup } -> Cmd msg


main : Program Flags Model Msg
main =
    Browser.element
        { init = \flags -> ( { selected = PatrolMission.fromId flags.selected |> Maybe.withDefault PatrolMission.Recon, pauseKey = flags.pauseKey, difficulty = Difficulty.decode flags.difficulty, slots = { entries = [], canSave = False, message = "" }, confirm = Nothing, busy = False, conditions = { timeOfDay = "random", weather = "random", changing = True } }, Cmd.none )
        , update = update
        , subscriptions = \_ -> Sub.batch [ beginPatrol (\() -> BeginPatrol), showSlots Refresh, selectSetup SelectSetup, showDifficulty ShowDifficulty, showPauseKey ShowPauseKey ]
        , view = view
        }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    let
        conditions : Conditions
        conditions =
            model.conditions
    in
    case msg of
        Choose mission ->
            ( { model | selected = mission }, Cmd.none )

        BeginPatrol ->
            ( model
            , patrolRequested
                { setup = { mission = (PatrolMission.briefing model.selected).id, conditions = conditions }
                , difficulty = model.difficulty
                }
            )

        SelectSetup setup ->
            case PatrolMission.fromId setup.mission of
                Just mission ->
                    ( { model | selected = mission, conditions = setup.conditions }, Cmd.none )

                Nothing ->
                    ( model, Cmd.none )

        SetTime time ->
            ( { model | conditions = { conditions | timeOfDay = time } }, Cmd.none )

        SetWeather weather ->
            ( { model | conditions = { conditions | weather = weather } }, Cmd.none )

        SetChanging changing ->
            ( { model | conditions = { conditions | changing = changing } }, Cmd.none )

        ChangeDifficulty change ->
            case PatrolDifficulty.update change model.difficulty of
                Just settings ->
                    ( { model | difficulty = settings }, difficultyChanged settings )

                Nothing ->
                    ( model, Cmd.none )

        ShowDifficulty settings ->
            ( { model | difficulty = Difficulty.decode settings }, Cmd.none )

        ShowPauseKey name ->
            ( { model | pauseKey = name }, Cmd.none )

        Refresh slots ->
            ( { model | slots = slots, busy = False, confirm = Nothing }, Cmd.none )

        Save slot ->
            if slot.revision == "" then
                update (Confirm slot) model

            else
                ( { model | confirm = Just slot }, Cmd.none )

        Confirm slot ->
            ( { model | busy = True, confirm = Nothing }, saveSlot { id = slot.id, revision = slot.revision } )

        Cancel ->
            ( { model | confirm = Nothing }, Cmd.none )

        Load slot ->
            ( { model | busy = True, confirm = Nothing }, readSlot { id = slot.id, revision = slot.revision } )

        Transfer action slot revision ->
            ( model, transferFile { action = action, id = slot, revision = revision, setup = { mission = (PatrolMission.briefing model.selected).id, conditions = conditions } } )


view : Model -> Html Msg
view model =
    let
        selectedMission : PatrolMission.Briefing
        selectedMission =
            PatrolMission.briefing model.selected
    in
    div []
        [ details [ id "patrol-slots" ]
            [ summary [] [ text "Save slots and transfers" ]
            , div [ class "slot-list" ] (List.map (slotView model) model.slots.entries)
            , div [ class "transfer-actions" ]
                [ button [ type_ "button", disabled (not model.slots.canSave), onClick (Transfer "export-current" 0 "") ] [ text "Export current patrol" ]
                , button [ type_ "button", onClick (Transfer "export-state" 0 "") ] [ text "Export entire game" ]
                , button [ type_ "button", onClick (Transfer "import-state" 0 "") ] [ text "Import entire game" ]
                ]
            , small [ attribute "role" "status" ] [ text model.slots.message ]
            ]
        , div [ id "mission-picker" ] (List.map (missionButton model.difficulty.longPatrol model.selected) PatrolMission.all)
        , div [ class "briefing-tip", attribute "aria-live" "polite" ]
            [ b [] [ text "YOUR FIRST ORDERS" ]
            , p []
                [ text (selectedMission.description ++ " ")
                , text ("You carry " ++ String.fromInt PatrolMission.startingTorpedoes ++ " torpedoes in total, with two bow tubes ready. ")
                , Html.strong [ class "key-only" ] [ text (model.pauseKey ++ " pauses the patrol.") ]
                ]
            ]
        , fieldset [ class "patrol-conditions" ]
            [ legend [] [ text "PATROL CONDITIONS" ]
            , conditionMenu "Time of day" "patrol-time" "Patrol time of day" timeChoices model.conditions.timeOfDay SetTime
            , conditionMenu "Weather" "patrol-weather" "Patrol starting weather" weatherChoices model.conditions.weather SetWeather
            , label [ class "weather-fronts" ]
                [ input [ id "changing-weather", type_ "checkbox", checked model.conditions.changing, onCheck SetChanging ] []
                , text " Changing weather fronts"
                ]
            , p [] [ text "Day turns to night during your patrol. Clear skies, rain and storms change how far either side can see." ]
            ]
        , Html.map ChangeDifficulty (PatrolDifficulty.view (PatrolMission.estimatedMinutes model.difficulty.longPatrol selectedMission) model.difficulty)
        ]


timeChoices : List Choice
timeChoices =
    List.filterMap (\time -> Environment.timeHours time |> Maybe.map (\entry -> Choice time entry.name)) Environment.timeIds


weatherChoices : List Choice
weatherChoices =
    List.map (\id -> Choice (Environment.weatherIdName id) (Environment.weather id).name) Environment.weatherIds


conditionMenu : String -> String -> String -> List Choice -> String -> (String -> Msg) -> Html Msg
conditionMenu title elementId accessible choices current change =
    let
        item : Choice -> Html Msg
        item choice =
            option [ value choice.id, selected (choice.id == current) ] [ text choice.name ]
    in
    label []
        [ text title
        , span [ class "select-wrap" ]
            [ select [ id elementId, attribute "aria-label" accessible, onInput change ]
                (List.map item ({ id = "random", name = "Random" } :: choices))
            ]
        ]


slotView : Model -> Slot -> Html Msg
slotView model slot =
    let
        number : String
        number =
            String.fromInt slot.id

        action : String -> Msg -> Bool -> Html Msg
        action label msg unavailable =
            button [ type_ "button", attribute "aria-label" (label ++ " slot " ++ number), disabled (model.busy || unavailable), onClick msg ] [ text label ]

        buttons : List (Html Msg)
        buttons =
            if model.confirm == Just slot then
                [ span [] [ text ("Replace slot " ++ number ++ "?") ], action "Overwrite" (Confirm slot) False, action "Cancel" Cancel False ]

            else
                [ action "Save" (Save slot) (not model.slots.canSave)
                , action "Load" (Load slot) (slot.revision == "")
                , action "Export" (Transfer "export-slot" slot.id slot.revision) (slot.revision == "")
                , action "Import" (Transfer "import-slot" slot.id slot.revision) False
                ]
    in
    div [ class "patrol-slot" ]
        [ if slot.image == "" then
            span [ class "slot-number" ] [ text number ]

          else
            img [ src slot.image, alt "", class "slot-image" ] []
        , div [ class "slot-caption" ]
            [ b [] [ text ("Slot " ++ number) ], small [] [ text slot.label ] ]
        , div [ class "slot-actions" ] buttons
        ]


missionButton : Bool -> Mission -> Mission -> Html Msg
missionButton longer selected choice =
    let
        mission : PatrolMission.Briefing
        mission =
            PatrolMission.briefing choice

        active : Bool
        active =
            selected == choice
    in
    button
        [ type_ "button"
        , classList [ ( "mission-option", True ), ( "active", active ) ]
        , attribute "data-mission" mission.id
        , attribute "aria-pressed"
            (if active then
                "true"

             else
                "false"
            )
        , onClick (Choose choice)
        ]
        [ span [ attribute "aria-hidden" "true" ] []
        , div [] [ b [] [ text mission.name ], small [] [ text mission.category ] ]
        , span [] [ text (PatrolMission.estimatedMinutes longer mission) ]
        ]
