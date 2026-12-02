port module TimeControls exposing (main)

{-| Time compression and autosave feedback in the footer. The browser
reports storage outcomes. Elm chooses how long to show them and when to
announce a new problem.
-}

import Browser
import Html exposing (Html, button, div, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)
import Process
import Task


type alias Reading =
    { rate : Int, enabled : Bool, handled : Int }


type alias SaveOutcome =
    { patrol : Bool, photos : Bool, record : Bool }


type alias SaveStatus =
    { text : String, warning : String, sequence : Int }


type alias Order =
    { rate : Int, seq : Int }


port timeReading : (Reading -> msg) -> Sub msg


port timeOrder : Order -> Cmd msg


port autosaveReading : (SaveOutcome -> msg) -> Sub msg


port autosaveWarning : String -> Cmd msg


{-| A rate the player has chosen is held until a reading reports that order
handled, so a reading sent before it cannot move the choice back.
-}
type alias Model =
    { reading : Reading, seq : Int, pending : Maybe Int, save : SaveStatus }


type Msg
    = Read Reading
    | Choose Int
    | Saved SaveOutcome
    | SaveExpired Int


autosaveLabel : String
autosaveLabel =
    "LOCAL AUTOSAVE"


saveProblem : SaveOutcome -> String
saveProblem outcome =
    case ( outcome.patrol, outcome.photos, outcome.record ) of
        ( False, _, _ ) ->
            "Patrol progress could not be saved."

        ( True, False, False ) ->
            "Photos and service record could not be saved."

        ( True, False, True ) ->
            "Photos could not be saved."

        ( True, True, False ) ->
            "Service record could not be saved."

        ( True, True, True ) ->
            ""


saved : SaveOutcome -> SaveStatus -> ( SaveStatus, Cmd Msg )
saved outcome prior =
    let
        warning : String
        warning =
            saveProblem outcome

        sequence : Int
        sequence =
            prior.sequence + 1
    in
    if String.isEmpty warning then
        ( SaveStatus "PATROL SAVED" "" sequence, Process.sleep 1400 |> Task.perform (\_ -> SaveExpired sequence) )

    else
        ( SaveStatus warning warning sequence
        , if warning == prior.warning then
            Cmd.none

          else
            autosaveWarning warning
        )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read reading ->
            case model.pending of
                Just rate ->
                    if reading.handled >= model.seq then
                        ( { model | reading = reading, pending = Nothing }, Cmd.none )

                    else
                        ( { model | reading = { reading | rate = rate } }, Cmd.none )

                Nothing ->
                    ( { model | reading = reading }, Cmd.none )

        Choose rate ->
            let
                reading : Reading
                reading =
                    model.reading
            in
            ( { model | seq = model.seq + 1, pending = Just rate, reading = { reading | rate = rate } }, timeOrder { rate = rate, seq = model.seq + 1 } )

        Saved outcome ->
            let
                ( status, effect ) =
                    saved outcome model.save
            in
            ( { model | save = status }, effect )

        SaveExpired sequence ->
            let
                current : SaveStatus
                current =
                    model.save
            in
            if sequence == current.sequence then
                ( { model | save = { current | text = autosaveLabel } }, Cmd.none )

            else
                ( model, Cmd.none )


rates : List Int
rates =
    [ 1, 5, 20 ]


view : Model -> Html Msg
view { reading, save } =
    div [ class "time-controls" ]
        (span [] [ text "TIME" ]
            :: List.map
                (\rate ->
                    button [ attribute "data-time" (String.fromInt rate), classList [ ( "active", rate == reading.rate ) ], disabled (not reading.enabled), onClick (Choose rate) ]
                        [ text (String.fromInt rate ++ "×") ]
                )
                rates
            ++ [ span [ class "footer-rule" ] [], span [ id "save-status" ] [ text save.text ] ]
        )


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { reading = { rate = 1, enabled = True, handled = 0 }, seq = 0, pending = Nothing, save = SaveStatus autosaveLabel "" 0 }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.batch [ timeReading Read, autosaveReading Saved ]
        }
