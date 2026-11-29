port module WatchStrip exposing (Model, Reading, main)

{-| The strip under the top bar: the ship's date and time in UTC, how long
the patrol has run, and the depth the hull may not pass. JavaScript words
each; this view shows them.
-}

import Browser
import Html exposing (Html, b, div, node, span, text)
import Html.Attributes exposing (attribute, class, id)


type alias Reading =
    { time : String, elapsed : String, limit : String }


port watchReading : (Reading -> msg) -> Sub msg


type alias Model =
    Reading


view : Model -> Html Reading
view r =
    div [ class "watch-strip" ]
        [ span [] [ node "time" [ id "watch-time", attribute "aria-label" "Ship date and time in UTC" ] [ text r.time ] ]
        , span [] [ text "Patrol ", node "time" [ id "watch-elapsed" ] [ text r.elapsed ] ]
        , span [] [ text "Depth limit ", b [ id "watch-limit" ] [ text r.limit ] ]
        ]


main : Program () Model Reading
main =
    Browser.element
        { init = \_ -> ( { time = "", elapsed = "", limit = "" }, Cmd.none )
        , update = \reading _ -> ( reading, Cmd.none )
        , view = view
        , subscriptions = \_ -> watchReading identity
        }
