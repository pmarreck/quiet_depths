port module RedBeacon exposing (Model, Reading, main)

{-| The red beacon in the top bar: lit while anything calls for the
captain's attention, its label naming a critical battery. JavaScript
decides both; this view shows them.
-}

import Browser
import Html exposing (Html, span)
import Html.Attributes exposing (attribute, class, classList, id)


type alias Reading =
    { lit : Bool, label : String }


port beaconReading : (Reading -> msg) -> Sub msg


type alias Model =
    Reading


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
        , update = \reading _ -> ( reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> beaconReading identity
        }
