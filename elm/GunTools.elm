port module GunTools exposing (Display, Model, Msg, Reading, describe, main)

{-| The deck gun's tools over its sight: the trigger, which fires while
held, the aim at the selected target, and the sight's status. The page's
own listeners work the trigger, which captures the pointer as a held
control. Elm words the sight and the page checks each aim order on arrival.
-}

import Browser
import Html exposing (Html, button, div, kbd, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)
import Sim.Text exposing (toFixed)


type alias Reading =
    { gun : Bool
    , active : Bool
    , fireKey : String
    , canIssue : Bool
    , held : Bool
    , aimEnabled : Bool
    , ammo : Int
    , elevation : Float
    , output : Float
    }


type alias Display =
    { shown : Bool, fireKey : String, triggerEnabled : Bool, held : Bool, aimEnabled : Bool, sight : String }


describe : Reading -> Display
describe r =
    { shown = r.gun
    , fireKey = r.fireKey
    , triggerEnabled = r.canIssue && r.gun && r.active && r.ammo > 0 && r.output > 0
    , held = r.held
    , aimEnabled = r.canIssue && r.aimEnabled
    , sight =
        if r.output == 0 then
            "DECK GUN OFFLINE"

        else
            String.fromInt r.ammo ++ " ROUNDS · ELEV " ++ toFixed 1 r.elevation ++ "°"
    }


port gunToolsReading : (Reading -> msg) -> Sub msg


{-| The only order: aim at the selected target.
-}
port gunToolsOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Aim


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Aim ->
            ( model, gunToolsOrder "aim" )


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            describe model
    in
    div [ id "gun-tools", class "gun-tools", classList [ ( "hidden", not r.shown ) ] ]
        [ button
            [ id "gun-trigger"
            , attribute "data-key" "KeyJ"
            , class "glass-button primary-glass"
            , classList [ ( "held", r.triggerEnabled && r.held ) ]
            , attribute "aria-label" "Hold to fire deck gun"
            , disabled (not r.triggerEnabled)
            ]
            [ text "HOLD TO FIRE ", kbd [] [ text r.fireKey ] ]
        , button [ id "aim-gun", class "glass-button", disabled (not r.aimEnabled), onClick Aim ] [ text "AIM AT SELECTED TARGET" ]
        , span [ id "gun-sight-status" ] [ text r.sight ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { gun = False, active = False, fireKey = "J", canIssue = False, held = False, aimEnabled = False, ammo = 0, elevation = 0, output = 0 }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> gunToolsReading Read
        }
