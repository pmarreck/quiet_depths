port module SonarTools exposing (Display, Imager, Model, Msg, Order, Range, Reading, Scans, describe, main)

{-| The sonar station's tools: the active ping and the plot's ranges, or,
while an imaging sonar is shown, its profile, its scan and, for the
Scribbler, clearing the strip and returning to the live one. Elm labels
these controls. The page checks each command on arrival.
-}

import Browser
import Html exposing (Html, button, div, option, select, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id, selected, type_, value)
import Html.Events exposing (on, onClick)
import Json.Decode as D
import UiStation


type alias Range =
    { value : Int, label : String }


type alias Imager =
    { profile : String, transmitting : Bool, transmitEnabled : Bool, scribbler : Bool, browsing : Bool }


type alias Reading =
    { view : String
    , instrument : String
    , profile : String
    , scans : Scans
    , transmitEnabled : Bool
    , browsing : Bool
    , cooldown : Float
    , pingEnabled : Bool
    , ranges : List Int
    , range : Int
    }


type alias Scans =
    { scribbler : Bool, painter : Bool }


type alias Display =
    { shown : Bool, imaging : Bool, imager : Imager, ping : String, pingEnabled : Bool, ranges : List Range, range : Int }


describe : Reading -> Display
describe r =
    let
        shown : Bool
        shown =
            UiStation.fromKey r.view == Just UiStation.Sonar

        imaging : Bool
        imaging =
            shown && r.instrument /= "bearings"

        scribbler : Bool
        scribbler =
            r.instrument == "scribbler"

        transmitting : Bool
        transmitting =
            case r.instrument of
                "scribbler" ->
                    r.scans.scribbler

                "painter" ->
                    r.scans.painter

                _ ->
                    False
    in
    { shown = shown
    , imaging = imaging
    , imager =
        { profile = r.profile
        , transmitting = transmitting
        , transmitEnabled = r.transmitEnabled
        , scribbler = scribbler
        , browsing = scribbler && imaging && r.browsing
        }
    , ping =
        if r.cooldown > 0 then
            "PING · " ++ String.fromInt (ceiling r.cooldown) ++ " s"

        else
            "ACTIVE PING"
    , pingEnabled = r.pingEnabled
    , ranges = List.map (\n -> { value = n, label = String.fromFloat (toFloat n / 1000) ++ " km" }) r.ranges
    , range = r.range
    }


{-| profile (with its name), transmit, clear, live, ping or range (with
its meters).
-}
type alias Order =
    { kind : String, value : String }


port sonarToolsReading : (Reading -> msg) -> Sub msg


port sonarToolsOrder : Order -> Cmd msg


type alias Model =
    Display


type Msg
    = Read Reading
    | Give String String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( describe r, Cmd.none )

        Give kind v ->
            ( model, sonarToolsOrder { kind = kind, value = v } )


ariaBool : Bool -> String
ariaBool b =
    if b then
        "true"

    else
        "false"


{-| The imaging profiles a player chooses between.
-}
profiles : List ( String, String )
profiles =
    [ ( "survey", "Survey · wide / quiet" ), ( "detail", "Detail · fast / louder" ) ]


view : Model -> Html Msg
view r =
    let
        im : Imager
        im =
            r.imager
    in
    div [ id "sonar-tools", classList [ ( "hidden", not r.shown ) ] ]
        [ div [ id "imager-controls", hidden (not r.imaging) ]
            [ select [ id "imager-profile", attribute "aria-label" "Sonar imaging profile", on "change" (D.at [ "target", "value" ] D.string |> D.map (Give "profile")) ]
                (List.map (\( v, label ) -> option [ value v, selected (v == im.profile) ] [ text label ]) profiles)
            , button [ type_ "button", id "imager-transmit", attribute "aria-pressed" (ariaBool im.transmitting), disabled (not im.transmitEnabled), onClick (Give "transmit" "") ]
                [ text
                    (if im.transmitting then
                        "Stop scan"

                     else
                        "Start scan"
                    )
                ]
            , button [ type_ "button", id "imager-clear", attribute "aria-label" "Clear this Scribbler strip", hidden (not im.scribbler), onClick (Give "clear" "") ] [ text "Clear" ]
            , button [ type_ "button", id "imager-live", attribute "aria-label" "Return to live strip", hidden (not (im.scribbler && r.imaging && im.browsing)), onClick (Give "live" "") ] [ text "Live" ]
            ]
        , button [ type_ "button", id "mobile-ping", hidden r.imaging, disabled (not r.pingEnabled), onClick (Give "ping" "") ] [ text r.ping ]
        , div [ class "sonar-ranges", attribute "role" "group", attribute "aria-label" "Sonar plot range", hidden r.imaging ]
            (List.map
                (\range ->
                    button [ type_ "button", attribute "data-sonar-range" (String.fromInt range.value), attribute "aria-pressed" (ariaBool (range.value == r.range)), onClick (Give "range" (String.fromInt range.value)) ]
                        [ text range.label ]
                )
                r.ranges
            )
        ]


main : Program () Model Msg
main =
    Browser.element
        { init =
            \_ ->
                ( { shown = False
                  , imaging = False
                  , imager = { profile = "survey", transmitting = False, transmitEnabled = False, scribbler = False, browsing = False }
                  , ping = "ACTIVE PING"
                  , pingEnabled = False
                  , ranges = []
                  , range = 0
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> sonarToolsReading Read
        }
