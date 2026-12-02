port module RedBeacon exposing (Model, Reading, describe, main)

{-| The red beacon in the top bar: lit while anything calls for the
captain's attention, with a label for a critical battery.
-}

import Browser
import Html exposing (Html, span)
import Html.Attributes exposing (attribute, class, classList, id)


type alias Reading =
    { blackout : Bool, criticalBattery : Bool, pressureAlarm : Float, seriousRepairs : Bool, threats : Int }


port beaconReading : (Reading -> msg) -> Sub msg


type alias Model =
    { lit : Bool, label : String }


describe : Reading -> Model
describe r =
    let
        lit : Bool
        lit =
            not r.blackout && (r.criticalBattery || r.pressureAlarm > 0 || r.seriousRepairs || r.threats > 0)
    in
    { lit = lit
    , label =
        if r.criticalBattery then
            "Red alert · Critical battery"

        else if lit then
            "Red alert"

        else
            "Red alert off"
    }


view : Model -> Html Reading
view r =
    span [ id "red-beacon", classList [ ( "lit", r.lit ) ], attribute "aria-label" r.label, attribute "role" "img" ]
        [ span [ class "beacon-lens", attribute "aria-hidden" "true" ] []
        , span [ class "beacon-rotor", attribute "aria-hidden" "true" ] []
        ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { lit = False, label = "Red alert off" }, Cmd.none )
        , update = \reading _ -> ( describe reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> beaconReading identity
        }
