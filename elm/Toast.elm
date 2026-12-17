port module Toast exposing (Model, Msg, Reading, init, main, subscriptions, update)

{-| The brief message at the foot of the screen: shown when JavaScript sends
one, hidden after the page's display time (4.5 seconds in play, a few
milliseconds under a check, given as the flags) unless a newer one came, or
at once when JavaScript clears it. Each message carries a number one higher
than the last, so an older message's timer leaves a newer one alone; the
view shows that number, so a check can tell two messages of the same words
apart. ToastHarness runs this same init, update and subscriptions in Node
under a fake clock (tests/toast-timing.test.mjs), where each rule is proved
to the millisecond without waiting.
-}

import Browser
import Browser.Events
import Html exposing (Html, div, text)
import Html.Attributes exposing (attribute, classList, id)
import Process
import Task


type alias Reading =
    { text : String, seq : Int, show : Bool }


port toastReading : (Reading -> msg) -> Sub msg


type alias Model =
    { text : String, shown : Bool, seq : Int, showFor : Float, awaitingFrame : Bool }


type Msg
    = Arrived Reading
    | Drawn Int
    | Expired Int


duration : Maybe String -> Float
duration override =
    override
        |> Maybe.andThen
            (\raw ->
                if String.length raw <= 5 && String.all Char.isDigit raw then
                    String.toInt raw

                else
                    Nothing
            )
        |> Maybe.andThen
            (\milliseconds ->
                if milliseconds >= 1 && milliseconds <= 60000 then
                    Just (toFloat milliseconds)

                else
                    Nothing
            )
        |> Maybe.withDefault 4500


init : Maybe String -> ( Model, Cmd Msg )
init override =
    ( { text = "", shown = False, seq = 0, showFor = duration override, awaitingFrame = False }, Cmd.none )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Arrived r ->
            if r.show then
                ( { model | text = r.text, shown = True, seq = r.seq, awaitingFrame = True }, Cmd.none )

            else
                ( { model | shown = False, seq = r.seq, awaitingFrame = False }, Cmd.none )

        Drawn seq ->
            -- A busy frame can outlast the entire display interval. Start
            -- the timer only once the view has had a frame to show it.
            if model.awaitingFrame && seq == model.seq then
                ( { model | awaitingFrame = False }, Process.sleep model.showFor |> Task.perform (\_ -> Expired seq) )

            else
                ( model, Cmd.none )

        Expired seq ->
            if seq == model.seq then
                ( { model | shown = False }, Cmd.none )

            else
                ( model, Cmd.none )


subscriptions : Model -> Sub Msg
subscriptions model =
    if model.awaitingFrame then
        Sub.batch [ toastReading Arrived, Browser.Events.onAnimationFrame (\_ -> Drawn model.seq) ]

    else
        toastReading Arrived


view : Model -> Html Msg
view model =
    div [ id "toast", attribute "role" "status", attribute "data-seq" (String.fromInt model.seq), classList [ ( "show", model.shown ) ] ] [ text model.text ]


main : Program (Maybe String) Model Msg
main =
    Browser.element
        { init = init
        , update = update
        , view = view
        , subscriptions = subscriptions
        }
