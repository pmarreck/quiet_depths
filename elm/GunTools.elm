port module GunTools exposing (Model, Msg, Reading, main)

{-| The deck gun's tools over its sight: the trigger, which fires while
held, the aim at the selected target, and the sight's status. The page's
own listeners work the trigger, which captures the pointer as a held
control; JavaScript words the rest, says what may be used, and checks the
aim as a command when it arrives.
-}

import Browser
import Html exposing (Html, button, div, kbd, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)


type alias Reading =
    { shown : Bool, fireKey : String, triggerEnabled : Bool, held : Bool, aimEnabled : Bool, sight : String }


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
view r =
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
        { init = \_ -> ( { shown = False, fireKey = "J", triggerEnabled = False, held = False, aimEnabled = False, sight = "" }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> gunToolsReading Read
        }
