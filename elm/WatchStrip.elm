port module WatchStrip exposing (Display, Model, Reading, describe, main)

{-| The strip under the top bar: the ship's date and time in UTC, how long
the patrol has run, and the depth the hull may not pass.
-}

import Browser
import Html exposing (Html, b, div, node, span, text)
import Html.Attributes exposing (attribute, class, id)
import UiText


type alias Reading =
    { date : String, hour : Float, patrolSeconds : Float, depthLimit : Float, reliefSeconds : Maybe Float }


type alias Display =
    { time : String, elapsed : String, limit : String, relief : Maybe String }


port watchReading : (Reading -> msg) -> Sub msg


type alias Model =
    Display


describe : Reading -> Display
describe r =
    { time = r.date ++ " " ++ UiText.clock r.hour ++ "Z"
    , elapsed = UiText.elapsed r.patrolSeconds
    , limit = String.fromFloat r.depthLimit ++ " m"
    , relief =
        Maybe.map
            (\seconds ->
                if seconds <= 0 then
                    "Relief overhead"

                else
                    "Relief in " ++ UiText.elapsed (toFloat (ceiling seconds))
            )
            r.reliefSeconds
    }


view : Model -> Html Reading
view r =
    div [ class "watch-strip" ]
        ([ span [] [ node "time" [ id "watch-time", attribute "aria-label" "Ship date and time in UTC" ] [ text r.time ] ]
         , span [] [ text "Patrol ", node "time" [ id "watch-elapsed" ] [ text r.elapsed ] ]
         , span [] [ text "Depth limit ", b [ id "watch-limit" ] [ text r.limit ] ]
         ]
            ++ (Maybe.map (\relief -> [ b [ id "honeypot-countdown" ] [ text relief ] ]) r.relief |> Maybe.withDefault [])
        )


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { time = "", elapsed = "", limit = "", relief = Nothing }, Cmd.none )
        , update = \reading _ -> ( describe reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> watchReading identity
        }
