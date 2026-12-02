port module MobileBoatActions exposing (Display, Enabled, Model, Msg, Option, Order, Reading, describe, main)

{-| The phone's sub drawer actions: the engine, rigging for silent running,
all stop, a noisemaker, damage control, and, on diesel, where its power
goes. Elm labels the engine, and the page checks each order on arrival.
-}

import Browser
import Html exposing (Html, button, div, label, option, select, text)
import Html.Attributes exposing (class, classList, disabled, hidden, id, selected, value)
import Html.Events exposing (on, onClick)
import Json.Decode as D


type alias Option =
    { value : String, label : String }


type alias Enabled =
    { engine : Bool, silent : Bool, stop : Bool, decoy : Bool, repair : Bool, diesel : Bool }


type alias Reading =
    { engine : String, silent : Bool, dieselMode : String, dieselModes : List Option, enabled : Enabled }


type alias Display =
    { engine : String, silent : Bool, diesel : Bool, dieselMode : String, dieselModes : List Option, enabled : Enabled }


describe : Reading -> Display
describe r =
    { engine = String.toUpper r.engine
    , silent = r.silent
    , diesel = r.engine == "diesel"
    , dieselMode = r.dieselMode
    , dieselModes = r.dieselModes
    , enabled = r.enabled
    }


type alias Order =
    { kind : String, value : String }


port subActionsReading : (Reading -> msg) -> Sub msg


port subActionsOrder : Order -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give String String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give kind v ->
            ( model, subActionsOrder { kind = kind, value = v } )


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            describe model
    in
    div [ class "mobile-boat-actions" ]
        [ button [ id "mobile-engine", disabled (not r.enabled.engine), onClick (Give "engine" "") ] [ text r.engine ]
        , button [ id "mobile-silent", classList [ ( "active", r.silent ) ], disabled (not r.enabled.silent), onClick (Give "silent" "") ] [ text "SILENT" ]
        , button [ id "mobile-stop", disabled (not r.enabled.stop), onClick (Give "stop" "") ] [ text "SUB STOP" ]
        , button [ id "mobile-decoy", disabled (not r.enabled.decoy), onClick (Give "decoy" "") ] [ text "NOISEMAKER" ]
        , button [ id "mobile-repair", disabled (not r.enabled.repair), onClick (Give "repair" "") ] [ text "REPAIR" ]
        , label [ class "diesel-routing", hidden (not r.diesel) ]
            [ text "Diesel power "
            , select [ id "mobile-diesel-mode", disabled (not r.enabled.diesel), on "change" (D.at [ "target", "value" ] D.string |> D.map (Give "dieselMode")) ]
                (List.map (\o -> option [ value o.value, selected (o.value == r.dieselMode) ] [ text o.label ]) r.dieselModes)
            ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init =
            \_ ->
                ( { engine = "electric", silent = False, dieselMode = "", dieselModes = [], enabled = { engine = False, silent = False, stop = False, decoy = False, repair = False, diesel = False } }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> subActionsReading Read
        }
