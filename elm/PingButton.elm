port module PingButton exposing (Display, Model, Msg, Reading, describe, main)

{-| The sonar's active ping: ready with the key that pings, or recharging
with the seconds left. The page checks the ping order when it arrives.
-}

import Browser
import Html exposing (Html, button, kbd, text)
import Html.Attributes exposing (attribute, disabled, id, type_)
import Html.Events exposing (onClick)


type alias Reading =
    { cooldown : Float, key : String, enabled : Bool }


type alias Display =
    { face : String, key : String, enabled : Bool }


describe : Reading -> Display
describe r =
    if r.cooldown > 0 then
        { face = "RECHARGING " ++ String.fromInt (ceiling r.cooldown) ++ "s", key = "", enabled = r.enabled }

    else
        { face = "ACTIVE PING ", key = r.key, enabled = r.enabled }


port pingReading : (Reading -> msg) -> Sub msg


port pingOrder : () -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Ping


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Ping ->
            ( model, pingOrder () )


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            describe model
    in
    button [ type_ "button", id "ping", attribute "data-command" "true", disabled (not r.enabled), onClick Ping ]
        (text r.face
            :: (if r.key == "" then
                    []

                else
                    [ kbd [] [ text r.key ] ]
               )
        )


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { cooldown = 0, key = "G", enabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> pingReading Read
        }
