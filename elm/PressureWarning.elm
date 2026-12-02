port module PressureWarning exposing (Model, Reading, describe, main)

{-| The pressure alarm over the orbit camera's view: shown while the hull is
past its depth limit and the patrol goes on, critical near implosion.
-}

import Browser
import Html exposing (Html, strong, text)
import Html.Attributes exposing (attribute, classList, hidden, id)


type alias Reading =
    { station : String, status : String, level : Float, limit : Float }


port pressureReading : (Reading -> msg) -> Sub msg


type alias Model =
    { shown : Bool, critical : Bool, text : String }


describe : Reading -> Model
describe r =
    let
        critical : Bool
        critical =
            r.level == 2
    in
    { shown = r.station == "orbit" && not (isNaN r.level) && r.level /= 0 && r.status == "patrol"
    , critical = critical
    , text =
        (if critical then
            "CRITICAL · IMPLOSION RISK"

         else
            "PRESSURE ALARM"
        )
            ++ " · Rise above "
            ++ String.fromFloat r.limit
            ++ " m"
    }


view : Model -> Html Reading
view r =
    strong [ id "pressure-warning", attribute "role" "status", hidden (not r.shown), classList [ ( "critical", r.critical ) ] ] [ text r.text ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { shown = False, critical = False, text = "" }, Cmd.none )
        , update = \reading _ -> ( describe reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> pressureReading identity
        }
