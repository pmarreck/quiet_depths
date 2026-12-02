port module MobileVitals exposing (Alert, Display, Figure, Model, Plain, Reading, describe, main)

{-| The phone's strip of vital figures under the stations: the boat's hull,
battery and oxygen, the water under its keel and the hunters' suspicion,
or the ROV's battery, hull, tether and the bottom under it.
-}

import Browser
import Html exposing (Html, b, div, span, text)
import Html.Attributes exposing (attribute, class, classList, id)


type alias Figure =
    { label : String, value : String, danger : Bool }


type alias Plain =
    { text : String, danger : Bool }


type alias Reading =
    { rov : Bool
    , below : Float
    , hull : Float
    , battery : Float
    , oxygen : Float
    , droneHull : Float
    , droneBattery : Float
    , link : Float
    , suspicion : Maybe Alert
    }


type alias Alert =
    { label : String, score : Float }


type alias Display =
    { figures : List Figure, sounding : Plain, suspicion : Maybe Plain }


describe : Reading -> Display
describe r =
    let
        rounded : Float -> String
        rounded n =
            String.fromInt (round n)

        sounding : String -> Plain
        sounding label =
            { text = label ++ " " ++ rounded r.below ++ "m", danger = r.below < 10 }
    in
    if r.rov then
        { figures =
            [ { label = "ROV", value = rounded r.droneBattery ++ "%", danger = r.droneBattery < 15 }
            , { label = "Hull", value = rounded r.droneHull, danger = False }
            , { label = "Link", value = rounded r.link ++ "/100m", danger = False }
            ]
        , sounding = sounding "Bottom"
        , suspicion = Nothing
        }

    else
        { figures =
            [ { label = "H", value = rounded r.hull, danger = r.hull < 45 }
            , { label = "Bat", value = rounded r.battery, danger = r.battery < 20 }
            , { label = "O₂", value = rounded r.oxygen, danger = r.oxygen < 20 }
            ]
        , sounding = sounding "Keel"
        , suspicion =
            Maybe.map (\s -> { text = s.label ++ " " ++ rounded s.score ++ "%", danger = s.score > 40 }) r.suspicion
        }


port vitalsReading : (Reading -> msg) -> Sub msg


type alias Model =
    Display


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
        , update = \reading _ -> ( describe reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> vitalsReading identity
        }
