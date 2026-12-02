port module ViewHints exposing (Display, Model, Reading, describe, main)

{-| The line under the station's view: how to work the view, and its range
or the vehicle's figures.
-}

import Browser
import Html exposing (Html, div, span, text)
import Html.Attributes exposing (class, id)
import Sim.Text exposing (toFixed)
import UiStation exposing (Station(..))
import UiText exposing (compass)


type alias Reading =
    { view : String
    , active : Bool
    , archived : Int
    , instrument : String
    , chartZoom : Float
    , opticalRange : Float
    , droneHeading : Float
    , droneSpeed : Float
    , droneDepth : Float
    }


type alias Display =
    { hint : String, range : String }


port hintsReading : (Reading -> msg) -> Sub msg


type alias Model =
    Display


describe : Reading -> Display
describe r =
    let
        visibility : String
        visibility =
            "VISIBILITY " ++ toFixed 1 (r.opticalRange / 1000) ++ " KM"
    in
    case UiStation.fromKey r.view of
        Just Scope ->
            { hint =
                if r.active then
                    "DRAG TO ROTATE SCOPE · WHEEL TO ZOOM"

                else
                    "NO OPTICAL SIGNAL"
            , range = visibility
            }

        Just Sonar ->
            case r.instrument of
                "bearings" ->
                    { hint = "BOW AT TOP · CONTACT BEARINGS RELATIVE TO HULL", range = visibility }

                "scribbler" ->
                    { hint = "Seafloor strip · newest returns at the top", range = "" }

                _ ->
                    { hint = "Forward sweep · elevation increases upward", range = "" }

        Just Chart ->
            { hint = "DRAG TO PAN · WHEEL TO ZOOM · CLICK TO PLOT", range = "ZOOM " ++ toFixed 1 r.chartZoom ++ "×" }

        Just Rov ->
            if r.active then
                { hint = "CAMERA FIXED TO ROV NOSE", range = "HDG " ++ compass r.droneHeading ++ "° · " ++ toFixed 1 r.droneSpeed ++ " KN · " ++ toFixed 0 r.droneDepth ++ " M" }

            else
                { hint = "NO DRONE SIGNAL", range = "" }

        Just Tower ->
            { hint = "DRAG TO LOOK AROUND / DOWN · WHEEL FOR BINOCULARS", range = visibility }

        Just Gun ->
            { hint = "DRAG TO AIM · HOLD FIRE / J · WATERLINE HITS CAUSE FLOODING", range = visibility }

        Just Photos ->
            { hint =
                if r.archived > 0 then
                    "SELECT A PHOTOGRAPH TO ENLARGE · NEWEST FIRST"

                else
                    "NO PHOTOGRAPHS ARCHIVED"
            , range = visibility
            }

        Nothing ->
            { hint = "", range = visibility }


view : Model -> Html Reading
view r =
    div [ class "view-bottom" ] [ span [ id "view-hint" ] [ text r.hint ], span [ id "view-range" ] [ text r.range ] ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { hint = "DRAG TO LOOK AROUND / SCROLL TO ZOOM", range = "VISIBILITY 6.5 KM" }, Cmd.none )
        , update = \reading _ -> ( describe reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> hintsReading identity
        }
