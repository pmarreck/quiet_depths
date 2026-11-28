port module PressureWarning exposing (Model, Reading, main)

{-| The pressure alarm over the orbit camera's view: shown while the hull is
past its depth limit and the patrol goes on, critical near implosion.
JavaScript words it; this view shows it.
-}

import Browser
import Html exposing (Html, strong, text)
import Html.Attributes exposing (attribute, classList, hidden, id)


type alias Reading =
    { shown : Bool, critical : Bool, text : String }


port pressureReading : (Reading -> msg) -> Sub msg


type alias Model =
    Reading


view : Model -> Html Reading
view r =
    strong [ id "pressure-warning", attribute "role" "status", hidden (not r.shown), classList [ ( "critical", r.critical ) ] ] [ text r.text ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { shown = False, critical = False, text = "" }, Cmd.none )
        , update = \reading _ -> ( reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> pressureReading identity
        }
