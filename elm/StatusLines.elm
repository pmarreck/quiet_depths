port module StatusLines exposing (Group, HelmReading, Message, MessageReading, Model, Msg, Pause, PauseReading, Reading, ResourcesReading, StationMessage, StationMessages, helmText, main, pauseText, resourcesText, serviceText, stationMessage)

{-| The status lines around the patrol. JavaScript starts this view once
per group, naming it in its flags: the pause button, the power status,
the helm status, the phone's boat resources, the service record, the
instant replay's event, and the message an optical station shows when its
view is offline. Elm formats the readings and the page acts on the pause order.
-}

import Browser
import Html exposing (Html, br, button, div, p, small, span, text)
import Html.Attributes exposing (attribute, class, classList, id, title)
import Html.Events exposing (onClick)
import ServiceRecords
import Sim.PowerPlant exposing (throttlePercent)
import Sim.Text exposing (toFixed)
import UiStation exposing (Station(..))
import UiText exposing (compass)


type Group
    = PauseGroup
    | Engine
    | Helm
    | Resources
    | Service
    | Replay
    | MessageGroup


type alias Pause =
    { text : String, title : String, label : String, short : String }


type alias PauseReading =
    { paused : Bool, key : String }


type alias Message =
    { shown : Bool, headline : String, detail : String, keyHint : String, touchHint : String }


type alias Reading =
    { pause : PauseReading
    , engine : String
    , helm : Maybe HelmReading
    , resources : Maybe ResourcesReading
    , replay : String
    , message : Maybe MessageReading
    }


type alias ResourcesReading =
    { fuel : Float, fuelTank : Float, battery : Float, batteryBank : Float, oxygen : Float, ahead : Float }


type alias StationMessage =
    { headline : String, detail : String, mastHint : Bool, touchHint : String }


type alias StationMessages =
    { scope : StationMessage, tower : StationMessage, gun : StationMessage, drone : StationMessage }


type alias MessageReading =
    { view : String, shown : Bool, mastKey : String, messages : StationMessages }


type alias HelmReading =
    { heading : Float, targetHeading : Float, depth : Float, targetDepth : Float, speed : Float, targetSpeed : Float }


pauseText : PauseReading -> Pause
pauseText r =
    let
        verb : String
        verb =
            if r.paused then
                "Resume"

            else
                "Pause"
    in
    { text = String.toUpper verb ++ " · " ++ String.toUpper r.key
    , title = "Pause or resume [" ++ r.key ++ "]"
    , label = verb ++ " patrol"
    , short = verb
    }


resourcesText : String -> ResourcesReading -> String
resourcesText engine r =
    "FUEL "
        ++ String.fromInt (round r.fuel)
        ++ "/"
        ++ String.fromInt (floor r.fuelTank)
        ++ "% · BATTERY "
        ++ String.fromInt (round r.battery)
        ++ "/"
        ++ String.fromInt (floor r.batteryBank)
        ++ "% · OXYGEN "
        ++ String.fromInt (round r.oxygen)
        ++ "% · "
        ++ engine
        ++ " · "
        ++ toFixed 1 r.ahead
        ++ " kn available"


serviceText : ServiceRecords.Totals -> String
serviceText r =
    String.fromInt r.ships
        ++ " ships sunk · "
        ++ String.fromInt r.submarines
        ++ " submarines sunk · "
        ++ String.fromInt r.doubleHunts
        ++ " two-submarine patrols"
        ++ " · "
        ++ String.fromInt r.civiliansRescued
        ++ (if r.civiliansRescued == 1 then
                " civilian rescued"

            else
                " civilians rescued"
           )
        ++ (if r.aircraftDowned > 0 then
                " · " ++ String.fromInt r.aircraftDowned ++ " aircraft downed"

            else
                ""
           )


stationMessage : MessageReading -> Message
stationMessage r =
    let
        message : StationMessage
        message =
            case UiStation.fromKey r.view of
                Just Scope ->
                    r.messages.scope

                Just Tower ->
                    r.messages.tower

                Just Gun ->
                    r.messages.gun

                _ ->
                    r.messages.drone
    in
    { shown = r.shown
    , headline = message.headline
    , detail = message.detail
    , keyHint =
        if message.mastHint then
            "Press " ++ r.mastKey ++ " to raise it."

        else
            ""
    , touchHint = message.touchHint
    }


helmText : HelmReading -> String
helmText r =
    "HDG "
        ++ compass r.heading
        ++ "° → "
        ++ compass r.targetHeading
        ++ "° · DEPTH "
        ++ String.fromInt (round r.depth)
        ++ " → "
        ++ String.fromInt (round r.targetDepth)
        ++ " m · SPEED "
        ++ toFixed 1 r.speed
        ++ " kn · THR "
        ++ String.fromInt (round (throttlePercent r.targetSpeed))
        ++ "%"


port statusReading : (Reading -> msg) -> Sub msg


port statusPause : () -> Cmd msg


port serviceHistory : (List String -> msg) -> Sub msg


type alias Model =
    { group : Result String Group, reading : Reading, service : Maybe ServiceRecords.Totals }


type Msg
    = Read Reading
    | TogglePause
    | ReadServiceHistory (List String)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        TogglePause ->
            ( model, statusPause () )

        ReadServiceHistory entries ->
            ( { model | service = Just (ServiceRecords.totals entries) }, Cmd.none )


groupNamed : String -> Result String Group
groupNamed name =
    case name of
        "pause" ->
            Ok PauseGroup

        "engine" ->
            Ok Engine

        "helm" ->
            Ok Helm

        "resources" ->
            Ok Resources

        "service" ->
            Ok Service

        "replay" ->
            Ok Replay

        "message" ->
            Ok MessageGroup

        _ ->
            Err name


hints : Message -> List (Html Msg)
hints m =
    if m.keyHint == "" then
        []

    else
        [ span [ class "key-only" ] [ text m.keyHint ], span [ class "touch-hint" ] [ text m.touchHint ] ]


view : Model -> Html Msg
view { group, reading, service } =
    case group of
        Err name ->
            div [ class "status-lines-error" ] [ text ("No status line is named " ++ name) ]

        Ok PauseGroup ->
            let
                pause : Pause
                pause =
                    pauseText reading.pause
            in
            button
                [ id "pause"
                , class "pause-button"
                , title pause.title
                , attribute "aria-label" pause.label
                , attribute "data-short" pause.short
                , onClick TogglePause
                ]
                [ text pause.text ]

        Ok Engine ->
            span [ id "engine-status" ] [ text reading.engine ]

        Ok Helm ->
            div [ id "helm-status", class "helm-status" ] [ text (Maybe.withDefault "" (Maybe.map helmText reading.helm)) ]

        Ok Resources ->
            div [ id "mobile-boat-resources", class "mobile-boat-resources" ]
                [ text (Maybe.withDefault "" (Maybe.map (resourcesText reading.engine) reading.resources)) ]

        Ok Service ->
            p [ id "service-record" ] [ text (Maybe.withDefault "" (Maybe.map serviceText service)) ]

        Ok Replay ->
            span [ id "replay-event" ] [ text reading.replay ]

        Ok MessageGroup ->
            let
                message : Message
                message =
                    Maybe.withDefault { shown = False, headline = "", detail = "", keyHint = "", touchHint = "" }
                        (Maybe.map stationMessage reading.message)
            in
            div [ id "view-message", class "view-message", classList [ ( "hidden", not message.shown ) ] ]
                [ text message.headline, br [] [], small [] (text message.detail :: hints message) ]


main : Program String Model Msg
main =
    Browser.element
        { init =
            \name ->
                ( { group = groupNamed name
                  , reading =
                        { pause = { paused = False, key = "Esc" }
                        , engine = "RUNNING ON BATTERIES"
                        , helm = Nothing
                        , resources = Nothing
                        , replay = ""
                        , message = Nothing
                        }
                  , service = Nothing
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.batch [ statusReading Read, serviceHistory ReadServiceHistory ]
        }
