port module MobileVitals exposing (Figure, Model, Plain, Reading, main)

{-| The phone's strip of vital figures under the stations: the boat's hull,
battery and oxygen, the water under its keel and the hunters' suspicion,
or the ROV's battery, hull, tether and the bottom under it. JavaScript
words each figure and says which are in danger; this view shows them.
-}

import Browser
import Html exposing (Html, b, div, span, text)
import Html.Attributes exposing (attribute, class, classList, id)


type alias Figure =
    { label : String, value : String, danger : Bool }


type alias Plain =
    { text : String, danger : Bool }


type alias Reading =
    { figures : List Figure, sounding : Plain, suspicion : Maybe Plain }


port vitalsReading : (Reading -> msg) -> Sub msg


type alias Model =
    Reading


view : Model -> Html Reading
view r =
    div [ id "mobile-vitals", class "mobile-vitals", attribute "aria-label" "Essential vehicle status" ]
        (List.map (\f -> span [] [ text (f.label ++ " "), b [ classList [ ( "danger", f.danger ) ] ] [ text f.value ] ]) r.figures
            ++ span [ classList [ ( "danger", r.sounding.danger ) ] ] [ text r.sounding.text ]
            :: (r.suspicion |> Maybe.map (\s -> [ b [ classList [ ( "danger", s.danger ) ] ] [ text s.text ] ]) |> Maybe.withDefault [])
        )


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { figures = [], sounding = { text = "", danger = False }, suspicion = Nothing }, Cmd.none )
        , update = \reading _ -> ( reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> vitalsReading identity
        }
