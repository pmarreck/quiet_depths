port module StatusLines exposing (Group, HelmReading, Message, Model, Msg, Pause, Reading, helmText, main)

{-| The status lines around the patrol. JavaScript starts this view once
per group, naming it in its flags: the pause button, the power status,
the helm status, the phone's boat resources, the service record, the
instant replay's event, and the message an optical station shows when its
view is offline (with a keyboard hint and a touch hint where it has
them). Elm formats the helm figures. The page acts on the pause order.
-}

import Browser
import Html exposing (Html, br, button, div, p, small, span, text)
import Html.Attributes exposing (attribute, class, classList, id, title)
import Html.Events exposing (onClick)
import Sim.Text exposing (toFixed)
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


type alias Message =
    { shown : Bool, headline : String, detail : String, keyHint : String, touchHint : String }


type alias Reading =
    { pause : Pause, engine : String, helm : Maybe HelmReading, resources : String, service : String, replay : String, message : Message }


type alias HelmReading =
    { heading : Float, targetHeading : Float, depth : Float, targetDepth : Float, speed : Float, throttle : Float }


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
        ++ String.fromInt (round r.throttle)
        ++ "%"


port statusReading : (Reading -> msg) -> Sub msg


port statusPause : () -> Cmd msg


type alias Model =
    { group : Result String Group, reading : Reading }


type Msg
    = Read Reading
    | TogglePause


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        TogglePause ->
            ( model, statusPause () )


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
view { group, reading } =
    case group of
        Err name ->
            div [ class "status-lines-error" ] [ text ("No status line is named " ++ name) ]

        Ok PauseGroup ->
            button
                [ id "pause"
                , class "pause-button"
                , title reading.pause.title
                , attribute "aria-label" reading.pause.label
                , attribute "data-short" reading.pause.short
                , onClick TogglePause
                ]
                [ text reading.pause.text ]

        Ok Engine ->
            span [ id "engine-status" ] [ text reading.engine ]

        Ok Helm ->
            div [ id "helm-status", class "helm-status" ] [ text (Maybe.withDefault "" (Maybe.map helmText reading.helm)) ]

        Ok Resources ->
            div [ id "mobile-boat-resources", class "mobile-boat-resources" ] [ text reading.resources ]

        Ok Service ->
            p [ id "service-record" ] [ text reading.service ]

        Ok Replay ->
            span [ id "replay-event" ] [ text reading.replay ]

        Ok MessageGroup ->
            div [ id "view-message", class "view-message", classList [ ( "hidden", not reading.message.shown ) ] ]
                [ text reading.message.headline, br [] [], small [] (text reading.message.detail :: hints reading.message) ]


main : Program String Model Msg
main =
    Browser.element
        { init =
            \name ->
                ( { group = groupNamed name
                  , reading =
                        { pause = { text = "PAUSE · ESC", title = "Pause or resume [Esc]", label = "Pause patrol", short = "Pause" }
                        , engine = "RUNNING ON BATTERIES"
                        , helm = Nothing
                        , resources = ""
                        , service = ""
                        , replay = ""
                        , message = { shown = False, headline = "", detail = "", keyHint = "", touchHint = "" }
                        }
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> statusReading Read
        }
