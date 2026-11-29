port module RovTools exposing (Group, Instruments, Model, Monitor, Msg, Reading, Steering, Tools, main)

{-| The ROV's tools, in four groups the page places apart: the station's
buttons (launch, return, photograph, and the key hint), the monitor that
follows a launched ROV from any station, its instruments over the feed,
and the touch steering hint. One module draws all four; the page starts
it once per group, naming the group in its flags. JavaScript words them,
says which may be used, and checks each command when it arrives.
-}

import Browser
import Html exposing (Html, b, button, div, kbd, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id)
import Html.Events exposing (onClick)


{-| Which group this instance draws.
-}
type Group
    = ToolsGroup
    | MonitorGroup
    | InstrumentsGroup
    | SteeringGroup


type alias Tools =
    { shown : Bool, deployEnabled : Bool, recallEnabled : Bool, photoLabel : String, photoKey : String, photoEnabled : Bool, keyHint : String }


type alias Monitor =
    { shown : Bool, danger : Bool, caution : Bool, text : String, recallEnabled : Bool }


type alias Instruments =
    { shown : Bool, mode : String, lines : List String }


type alias Steering =
    { shown : Bool, text : String }


type alias Reading =
    { tools : Tools, monitor : Monitor, instruments : Instruments, steering : Steering }


port rovReading : (Reading -> msg) -> Sub msg


{-| deploy, recall, photo, or helm (back to the chart).
-}
port rovOrder : String -> Cmd msg


{-| `group` is an error, the name given, when the page named no group this
module draws.
-}
type alias Model =
    { group : Result String Group, reading : Reading }


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        Give kind ->
            ( model, rovOrder kind )


view : Model -> Html Msg
view { group, reading } =
    case group of
        Err name ->
            div [ class "rov-tools-error" ] [ text ("No ROV group is named " ++ name) ]

        Ok ToolsGroup ->
            let
                t : Tools
                t =
                    reading.tools
            in
            div [ id "drone-tools", class "drone-tools", classList [ ( "hidden", not t.shown ) ] ]
                [ button [ id "deploy-drone", class "glass-button", disabled (not t.deployEnabled), onClick (Give "deploy") ] [ text "DEPLOY DRONE" ]
                , button [ id "recall-drone", class "glass-button", disabled (not t.recallEnabled), onClick (Give "recall") ] [ text "RETURN TO SUB" ]
                , button [ id "drone-photo", class "glass-button", disabled (not t.photoEnabled), onClick (Give "photo") ] [ text (t.photoLabel ++ " "), kbd [] [ text t.photoKey ] ]
                , span [ id "rov-key-hint", class "key-only" ] [ text t.keyHint ]
                ]

        Ok MonitorGroup ->
            let
                m : Monitor
                m =
                    reading.monitor
            in
            div [ id "drone-monitor", class "drone-monitor", classList [ ( "hidden", not m.shown ), ( "danger", m.danger ), ( "caution", m.caution ) ], attribute "role" "status" ]
                [ span [ id "drone-monitor-text" ] [ text m.text ]
                , button [ id "monitor-recall", disabled (not m.recallEnabled), onClick (Give "recall") ] [ text "RECALL" ]
                , button [ id "monitor-boat", onClick (Give "helm") ] [ text "SUB HELM" ]
                ]

        Ok InstrumentsGroup ->
            let
                i : Instruments
                i =
                    reading.instruments
            in
            div [ id "drone-instruments", class "drone-instruments", classList [ ( "hidden", not i.shown ) ] ]
                (b [] [ text i.mode ] :: List.map (\line -> span [] [ text line ]) i.lines)

        Ok SteeringGroup ->
            div [ id "rov-steering-hint", hidden (not reading.steering.shown) ] [ text reading.steering.text ]


groupNamed : String -> Result String Group
groupNamed name =
    case name of
        "tools" ->
            Ok ToolsGroup

        "monitor" ->
            Ok MonitorGroup

        "instruments" ->
            Ok InstrumentsGroup

        "steering" ->
            Ok SteeringGroup

        _ ->
            Err name


main : Program String Model Msg
main =
    Browser.element
        { init =
            \name ->
                ( { group = groupNamed name
                  , reading =
                        { tools = { shown = False, deployEnabled = False, recallEnabled = False, photoLabel = "PHOTO", photoKey = "F", photoEnabled = False, keyHint = "" }
                        , monitor = { shown = False, danger = False, caution = False, text = "", recallEnabled = False }
                        , instruments = { shown = False, mode = "", lines = [] }
                        , steering = { shown = False, text = "" }
                        }
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> rovReading Read
        }
