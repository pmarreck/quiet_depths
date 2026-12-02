port module RovTools exposing (Controls, Drone, Group, Instruments, Model, Monitor, Msg, Reading, Steering, Tools, instruments, main, monitor, steering, tools)

{-| The ROV's tools, in four groups the page places apart: the station's
buttons (launch, return, photograph, and the key hint), the monitor that
follows a launched ROV from any station, its instruments over the feed,
and the touch steering hint. Elm formats each group of controls and the
page checks the commands when they arrive.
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
    { mission : String
    , rov : Bool
    , compact : Bool
    , rovTouch : Bool
    , active : Bool
    , deployed : Bool
    , outrunning : Bool
    , warning : String
    , distance : Float
    , instrumentDistance : Float
    , drone : Drone
    , controls : Controls
    }


type alias Drone =
    { mode : String, nosePitch : Maybe Float, battery : Float, hull : Float, mobility : Float, buoyancy : Float }


type alias Controls =
    { deployEnabled : Bool, recallEnabled : Bool, photoEnabled : Bool, photoKey : String, keyHint : String, inverted : Bool }


tools : Reading -> Tools
tools r =
    { shown = r.rov
    , deployEnabled = r.controls.deployEnabled
    , recallEnabled = r.controls.recallEnabled
    , photoLabel =
        if r.mission == "survey" then
            "SURVEY PHOTO"

        else
            "PHOTO"
    , photoKey = r.controls.photoKey
    , photoEnabled = r.controls.photoEnabled
    , keyHint =
        if r.rov then
            r.controls.keyHint

        else
            ""
    }


monitor : Reading -> Monitor
monitor r =
    { shown = r.deployed && not (r.compact && r.rov && r.drone.mode == "remote" && String.isEmpty r.warning)
    , danger = r.outrunning
    , caution = not (String.isEmpty r.warning) && not r.outrunning
    , text =
        if String.isEmpty r.warning then
            let
                mode : String
                mode =
                    if r.drone.mode == "return" then
                        "RETURNING"

                    else
                        "DEPLOYED"
            in
            "ROV " ++ mode ++ " · " ++ whole r.distance ++ " / 100 m · " ++ whole r.drone.battery ++ "% CHARGE"

        else
            r.warning
    , recallEnabled = r.controls.recallEnabled
    }


whole : Float -> String
whole n =
    String.fromInt (round n)


noseLine : Float -> String
noseLine angle =
    "NOSE "
        ++ String.fromInt (abs (round angle))
        ++ "° "
        ++ (if angle < 0 then
                "DOWN"

            else
                "UP"
           )


instruments : Reading -> Instruments
instruments r =
    { shown = r.rov && r.active
    , mode = "ROV " ++ String.toUpper r.drone.mode
    , lines =
        (r.drone.nosePitch |> Maybe.map (noseLine >> List.singleton) |> Maybe.withDefault [])
            ++ [ "CHARGE " ++ whole r.drone.battery ++ "% · HULL " ++ whole r.drone.hull ++ "%"
               , "LINK " ++ whole r.instrumentDistance ++ " / 100 M"
               , "MOBILITY " ++ whole r.drone.mobility ++ "% · BUOYANCY " ++ whole r.drone.buoyancy ++ "%"
               ]
    }


steering : Reading -> Steering
steering r =
    { shown = r.rovTouch && r.drone.mode == "remote"
    , text =
        (if r.controls.inverted then
            "Swipe up to pitch down"

         else
            "Swipe up to pitch up"
        )
            ++ " · swipe sideways to turn"
    }


port rovReading : (Reading -> msg) -> Sub msg


{-| deploy, recall, photo, or helm (back to the chart).
-}
port rovOrder : String -> Cmd msg


{-| `group` is an error, the name given, when the page named no group this
module draws.
-}
type alias Model =
    { group : Result String Group, reading : Maybe Reading }


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = Just r }, Cmd.none )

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
                    Maybe.withDefault { shown = False, deployEnabled = False, recallEnabled = False, photoLabel = "PHOTO", photoKey = "F", photoEnabled = False, keyHint = "" } (Maybe.map tools reading)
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
                    Maybe.withDefault { shown = False, danger = False, caution = False, text = "", recallEnabled = False } (Maybe.map monitor reading)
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
                    Maybe.withDefault { shown = False, mode = "", lines = [] } (Maybe.map instruments reading)
            in
            div [ id "drone-instruments", class "drone-instruments", classList [ ( "hidden", not i.shown ) ] ]
                (b [] [ text i.mode ] :: List.map (\line -> span [] [ text line ]) i.lines)

        Ok SteeringGroup ->
            let
                hint : Steering
                hint =
                    Maybe.withDefault { shown = False, text = "" } (Maybe.map steering reading)
            in
            div [ id "rov-steering-hint", hidden (not hint.shown) ] [ text hint.text ]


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
                  , reading = Nothing
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> rovReading Read
        }
