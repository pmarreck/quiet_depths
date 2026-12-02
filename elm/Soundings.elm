port module Soundings exposing (Display, Reading, describe, main)

{-| The soundings strip above the helm: clearance below the keel (or below the
drone while it is piloted), water depth, wind, and advice that turns gold when
clearance is shallow and red near the bottom.
-}

import Browser
import Html exposing (Html, div, section, small, span, strong, text)
import Html.Attributes exposing (attribute, classList, id)
import Sim.Text exposing (toFixed)


type alias Reading =
    { drone : Bool, belowKeel : Float, waterDepth : Float, wind : Float }


type alias Display =
    { drone : Bool
    , belowKeel : Float
    , belowKeelText : String
    , waterDepthText : String
    , windText : String
    }


describe : Reading -> Display
describe r =
    { drone = r.drone
    , belowKeel = r.belowKeel
    , belowKeelText = toFixed 0 r.belowKeel ++ " m"
    , waterDepthText =
        if r.waterDepth > 0 then
            toFixed 0 r.waterDepth ++ " m"

        else
            "LAND"
    , windText = String.fromInt (round r.wind) ++ " km/h WIND"
    }


port soundingsReading : (Reading -> msg) -> Sub msg


type Clearance
    = Clear
    | Shallow
    | Danger
    | Contact


clearance : Float -> Clearance
clearance below =
    if below < 0 then
        Contact

    else if below < 10 then
        Danger

    else if below < 30 then
        Shallow

    else
        -- Also where an unmeasurable (NaN) clearance lands, as before.
        Clear


advice : Clearance -> String
advice level =
    case level of
        Clear ->
            "CLEAR BELOW"

        Shallow ->
            "SHALLOW CLEARANCE"

        Danger ->
            "DANGER · RISE"

        Contact ->
            "BOTTOM CONTACT"


{-| Gold from shallow clearance down; red from danger down.
-}
styling : Clearance -> { caution : Bool, danger : Bool }
styling level =
    case level of
        Clear ->
            { caution = False, danger = False }

        Shallow ->
            { caution = True, danger = False }

        Danger ->
            { caution = True, danger = True }

        Contact ->
            { caution = True, danger = True }


{-| The figures the page showed before its first reading.
-}
initial : Reading
initial =
    { drone = False, belowKeel = 213, waterDepth = 230, wind = 9 }


view : Reading -> Html Reading
view reading =
    let
        r : Display
        r =
            describe reading

        level : Clearance
        level =
            clearance r.belowKeel

        look : { caution : Bool, danger : Bool }
        look =
            styling level
    in
    section
        [ id "soundings"
        , classList [ ( "soundings-strip", True ), ( "caution", look.caution ), ( "danger", look.danger ) ]
        , attribute "aria-label" "Seafloor soundings"
        ]
        [ div []
            [ span [ id "below-label" ]
                [ text
                    (if r.drone then
                        "BELOW DRONE"

                     else
                        "BELOW KEEL"
                    )
                ]
            , strong [ id "below-keel" ] [ text r.belowKeelText ]
            ]
        , div [] [ span [] [ text "WATER DEPTH" ], strong [ id "water-depth" ] [ text r.waterDepthText ] ]
        , div [ Html.Attributes.class "soundings-advice" ]
            -- The virtual DOM rewrites this text only when the advice changes,
            -- so screen readers hear each change once.
            [ span [ id "seabed-advice", attribute "aria-live" "polite" ] [ text (advice level) ]
            , small [ id "wind-value" ] [ text r.windText ]
            ]
        ]


main : Program () Reading Reading
main =
    Browser.element
        { init = \() -> ( initial, Cmd.none )
        , update = \reading _ -> ( reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> soundingsReading identity
        }
