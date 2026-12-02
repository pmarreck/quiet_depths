port module ViewHeader exposing (Display, Lamp, Model, Reading, describe, main)

{-| The header over the station's view: the station and what it shows, a
telegram being copied by lamp, whether the feed is live, the periscope's
view against the bow with an order turning the boat to it, and the compass
strip and true heading of the view.
-}

import Browser
import Html exposing (Html, b, div, small, span, text)
import Html.Attributes exposing (class, classList, hidden, id)
import Sim.Math as Math
import Sim.Text exposing (toFixed)
import UiStation exposing (Station(..))
import UiText exposing (compass)


type alias Lamp =
    { sender : String, number : Int, copied : Int }


type alias Reading =
    { view : String
    , active : Bool
    , paused : Bool
    , zoom : Float
    , look : Float
    , chartZoom : Float
    , chartFollow : Bool
    , archived : Int
    , gunAmmo : Int
    , gunElevation : Float
    , droneMode : String
    , droneBattery : Float
    , lensAwash : Bool
    , scopeAngle : Float
    , scopeBearing : Float
    , scopeTurning : Bool
    , heading : Float
    , telegram : Maybe Lamp
    }


type alias Display =
    { label : String
    , subtitle : String
    , lamp : String
    , lampShown : Bool
    , tag : String
    , bowShown : Bool
    , bearings : String
    , relative : String
    , turning : Bool
    , compassShown : Bool
    , marks : List String
    , look : String
    }


port headerReading : (Reading -> msg) -> Sub msg


type alias Model =
    Maybe Display


labels : Maybe Station -> Reading -> ( String, String )
labels station r =
    case station of
        Just Photos ->
            ( "PHOTOGRAPHIC EVIDENCE", String.fromInt r.archived ++ " ARCHIVED EXPOSURES" )

        Just Gun ->
            ( "DECK GUN"
            , if r.active then
                "DU EXPLOSIVE · " ++ String.fromInt r.gunAmmo ++ " ROUNDS · " ++ toFixed 1 r.gunElevation ++ "° ELEVATION"

              else
                "SURFACE TO MAN THE GUN"
            )

        Just Tower ->
            ( "CONNING TOWER"
            , if r.active then
                "BINOCULARS · " ++ toFixed 1 r.zoom ++ "× · DRAG TO LOOK AROUND"

              else
                "SURFACE TO GO TOPSIDE"
            )

        Just Scope ->
            ( "OPTICAL OBSERVATION"
            , if r.active then
                "PERISCOPE · "
                    ++ (if r.lensAwash then
                            "LENS AWASH"

                        else
                            compass r.scopeAngle ++ "° RELATIVE"
                       )
                    ++ " · "
                    ++ toFixed 0 (6 * r.zoom)
                    ++ "×"

              else
                "OPTICS OFFLINE"
            )

        Just Sonar ->
            ( "ACOUSTIC OBSERVATION", "BOW UP · DASHES: BEARING · DIAMONDS: RANGE" )

        Just Chart ->
            ( "NAVIGATION CHART"
            , "NORTH UP · "
                ++ toFixed 1 r.chartZoom
                ++ (if r.chartFollow then
                        "× · FOLLOWING SUB"

                    else
                        "× · FREE PAN"
                   )
            )

        Just Rov ->
            ( "REMOTE INSPECTION", "ROV " ++ String.toUpper r.droneMode ++ " · BATTERY " ++ String.fromInt (round r.droneBattery) ++ "%" )

        Nothing ->
            ( "EXTERNAL ORBIT", "DRAG TO ORBIT" )


describe : Reading -> Display
describe r =
    let
        station : Maybe Station
        station =
            UiStation.fromKey r.view

        ( label, subtitle ) =
            labels station r

        optical : Bool
        optical =
            List.member station [ Just Scope, Just Tower, Just Gun, Just Rov ]

        relative : Float
        relative =
            Math.remainder (r.scopeAngle + 540) 360 - 180

        telegram : Maybe Lamp
        telegram =
            if r.active && List.member station [ Just Scope, Just Tower ] then
                r.telegram

            else
                Nothing

        spacing : Float
        spacing =
            if station == Just Rov then
                15

            else
                7.5 / r.zoom
    in
    { label = label
    , subtitle = subtitle
    , lamp = telegram |> Maybe.map (\message -> String.toUpper message.sender ++ " · TELEGRAM " ++ String.fromInt message.number ++ " · " ++ String.fromInt message.copied ++ "% COPIED") |> Maybe.withDefault ""
    , lampShown = telegram /= Nothing
    , tag =
        if optical then
            if not r.active then
                "OFFLINE"

            else if r.paused then
                "FROZEN"

            else
                "LIVE FEED"

        else if station == Just Chart then
            "SECTOR 07"

        else
            "HEADING UP"
    , bowShown = station == Just Scope && r.active
    , bearings = "BOW " ++ compass r.heading ++ "° · VIEW " ++ compass r.scopeBearing ++ "°"
    , relative =
        toFixed 0 (abs relative)
            ++ (if relative < 0 then
                    "° PORT"

                else
                    "° STARBOARD"
               )
    , turning = r.scopeTurning
    , compassShown = optical && r.active
    , marks = List.map (\index -> compass (r.look + index * spacing)) [ -2, -1, 0, 1, 2 ]
    , look = compass r.look ++ "° TRUE"
    }


{-| Until the first reading, the page's original markup.
-}
before : Display
before =
    { label = "OPTICAL OBSERVATION"
    , subtitle = "PERISCOPE RAISED · 6× OPTICS"
    , lamp = ""
    , lampShown = False
    , tag = "LIVE FEED"
    , bowShown = False
    , bearings = ""
    , relative = ""
    , turning = False
    , compassShown = True
    , marks = [ "330", "000", "030", "060", "090" ]
    , look = "032°"
    }


view : Model -> Html Reading
view model =
    let
        r : Display
        r =
            Maybe.withDefault before model
    in
    div [ class "sight-header" ]
        [ div [ class "view-top" ]
            [ div []
                [ span [ class "live-dot" ] []
                , text " "
                , b [ id "view-label" ] [ text r.label ]
                , small [ id "view-subtitle" ] [ text r.subtitle ]
                , small [ id "lamp-copy", hidden (not r.lampShown) ] [ text r.lamp ]
                ]
            , span [ class "view-tag", id "view-tag" ] [ text r.tag ]
            ]
        , div [ id "bow-readout", class "bow-readout", classList [ ( "hidden", not r.bowShown ) ] ]
            [ span [ id "sight-bearings" ] [ text r.bearings ]
            , text " "
            , span [ id "sight-relative" ] [ text r.relative ]
            , text " "
            , span [ id "sight-order", hidden (not r.turning) ] [ text "SUB TURNING TO VIEW" ]
            ]
        , div [ class "compass", id "compass", classList [ ( "hidden", not r.compassShown ) ] ] (List.map (\m -> span [] [ text m ]) r.marks)
        , div [ class "look-heading", id "look-heading", classList [ ( "hidden", not r.compassShown ) ] ] [ text r.look ]
        ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( Nothing, Cmd.none )
        , update = \reading _ -> ( Just (describe reading), Cmd.none )
        , view = view
        , subscriptions = \_ -> headerReading identity
        }
