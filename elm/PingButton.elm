port module PingButton exposing (Model, Msg, Reading, main)

{-| The sonar's active ping: ready with the key that pings, or recharging
with the seconds left. The page words it and checks the ping as the
command it is when it arrives.
-}

import Browser
import Html exposing (Html, button, kbd, text)
import Html.Attributes exposing (attribute, disabled, id, type_)
import Html.Events exposing (onClick)


type alias Reading =
    { face : String, key : String, enabled : Bool }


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
view r =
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
        { init = \_ -> ( { face = "ACTIVE PING ", key = "G", enabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> pingReading Read
        }
