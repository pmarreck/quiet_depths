port module Toast exposing (Model, Msg, Reading, main)

{-| The brief message at the foot of the screen: shown when JavaScript sends
one, hidden 4.5 seconds later unless a newer one came, or at once when
JavaScript clears it. Each message carries a number one higher than the
last, so an older message's timer leaves a newer one alone.
-}

import Browser
import Html exposing (Html, div, text)
import Html.Attributes exposing (attribute, classList, id)
import Process
import Task


type alias Reading =
    { text : String, seq : Int, show : Bool }


port toastReading : (Reading -> msg) -> Sub msg


type alias Model =
    { text : String, shown : Bool, seq : Int }


type Msg
    = Arrived Reading
    | Expired Int


showFor : Float
showFor =
    4500


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Arrived r ->
            if r.show then
                ( { text = r.text, shown = True, seq = r.seq }, Process.sleep showFor |> Task.perform (\_ -> Expired r.seq) )

            else
                ( { model | shown = False, seq = r.seq }, Cmd.none )

        Expired seq ->
            if seq == model.seq then
                ( { model | shown = False }, Cmd.none )

            else
                ( model, Cmd.none )


view : Model -> Html Msg
view model =
    div [ id "toast", attribute "role" "status", classList [ ( "show", model.shown ) ] ] [ text model.text ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { text = "", shown = False, seq = 0 }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> toastReading Arrived
        }
