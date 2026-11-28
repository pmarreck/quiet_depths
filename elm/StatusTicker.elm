port module StatusTicker exposing (Model, Msg, Notice, main)

{-| The patrol notices under the stations: torpedoes inbound, alarms and
what the crew is waiting on, critical ones marked. JavaScript words them;
this view shows them, hides itself when there are none, and offers a
button to page through them only while they overflow its width.
-}

import Browser
import Browser.Dom as Dom
import Html exposing (Html, button, div, span, text)
import Html.Attributes exposing (attribute, classList, hidden, id, tabindex)
import Html.Events exposing (onClick)
import Html.Keyed as Keyed
import Task


type alias Notice =
    { id : String, text : String, critical : Bool }


port tickerReading : (List Notice -> msg) -> Sub msg


type alias Model =
    { notices : List Notice, overflows : Bool }


type Msg
    = Arrived (List Notice)
    | Measured Bool
    | Next
    | Scrolled


{-| Whether the notices are wider than the ticker, measured once drawn.
-}
measure : Cmd Msg
measure =
    Task.map2 (\items ticker -> items.scene.width > ticker.viewport.width) (Dom.getViewportOf "ticker-items") (Dom.getViewportOf "status-ticker")
        |> Task.attempt (Result.withDefault False >> Measured)


{-| Pages the notices by their visible width, back to the start after the last.
-}
page : Cmd Msg
page =
    Dom.getViewportOf "ticker-items"
        |> Task.andThen
            (\v ->
                Dom.setViewportOf "ticker-items"
                    (if v.viewport.x + v.viewport.width < v.scene.width - 1 then
                        v.viewport.x + v.viewport.width

                     else
                        0
                    )
                    v.viewport.y
            )
        |> Task.attempt (\_ -> Scrolled)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Arrived notices ->
            ( { model | notices = notices }, measure )

        Measured overflows ->
            ( { model | overflows = overflows }, Cmd.none )

        Next ->
            ( model, page )

        Scrolled ->
            ( model, Cmd.none )


view : Model -> Html Msg
view model =
    div [ id "status-ticker", hidden (List.isEmpty model.notices) ]
        [ Keyed.node "div"
            [ id "ticker-items", attribute "role" "region", attribute "aria-label" "Current patrol notices", tabindex 0 ]
            (List.map (\n -> ( n.id, span [ classList [ ( "critical", n.critical ) ] ] [ text n.text ] )) model.notices)
        , button [ id "ticker-next", attribute "aria-label" "Show next patrol notice", hidden (not model.overflows), onClick Next ] [ text "›" ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { notices = [], overflows = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> tickerReading Arrived
        }
