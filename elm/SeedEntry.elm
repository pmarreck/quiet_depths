port module SeedEntry exposing (Model, Msg, Order, Reading, main)

{-| The new patrol's seed in the briefing: the field, Copy, New Seed and the
status line. The page holds the seed's text, words the status, refuses a
seed that is not a number when a patrol begins, and copies the seed.

Elm writes an input's value whenever it differs from the live field, so
the field shows exactly what the player typed while they type, and keeps
showing it until a reading reports that edit handled: an order can reach
the page a timer after it is sent, and a reading from before it would
otherwise put back the old text.

-}

import Browser
import Html exposing (Html, button, div, input, label, small, text)
import Html.Attributes exposing (attribute, class, for, id, pattern, type_, value)
import Html.Events exposing (onBlur, onClick, onFocus, onInput)


type alias Reading =
    { text : String, status : String, handled : Int }


{-| typed (with the field's text), copy, copyField (the field was clicked:
the page selects it and copies) or renew.
-}
type alias Order =
    { kind : String, text : String, seq : Int }


port seedReading : (Reading -> msg) -> Sub msg


port seedOrder : Order -> Cmd msg


type alias Model =
    { reading : Reading, seq : Int, typed : Maybe String, focused : Bool }


type Msg
    = Read Reading
    | Focused
    | Blurred
    | Typed String
    | Give String


{-| Whether the page has handled every edit sent.
-}
caughtUp : Model -> Reading -> Bool
caughtUp model r =
    r.handled >= model.seq


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model
                | reading = r
                , typed =
                    if not model.focused && caughtUp model r then
                        Nothing

                    else
                        model.typed
              }
            , Cmd.none
            )

        Focused ->
            ( { model | focused = True }, Cmd.none )

        Blurred ->
            ( { model
                | focused = False
                , typed =
                    if caughtUp model model.reading then
                        Nothing

                    else
                        model.typed
              }
            , Cmd.none
            )

        Typed typed ->
            ( { model | seq = model.seq + 1, typed = Just typed }, seedOrder { kind = "typed", text = typed, seq = model.seq + 1 } )

        Give kind ->
            ( model, seedOrder { kind = kind, text = "", seq = model.seq } )


view : Model -> Html Msg
view model =
    div [ class "patrol-code" ]
        [ label [ for "patrol-seed" ] [ text "NEW PATROL SEED" ]
        , div [ class "seed-actions" ]
            [ input
                [ id "patrol-seed"
                , attribute "inputmode" "numeric"
                , pattern "[0-9]*"
                , attribute "autocomplete" "off"
                , attribute "aria-label" "New patrol seed"
                , value (Maybe.withDefault model.reading.text model.typed)
                , onFocus Focused
                , onBlur Blurred
                , onInput Typed
                , onClick (Give "copyField")
                ]
                []
            , button [ type_ "button", id "copy-seed", onClick (Give "copy") ] [ text "Copy" ]
            , button [ type_ "button", id "new-seed", onClick (Give "renew") ] [ text "New Seed" ]
            ]
        , small [ id "seed-status", attribute "role" "status" ] [ text model.reading.status ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { reading = { text = "", status = "", handled = 0 }, seq = 0, typed = Nothing, focused = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> seedReading Read
        }
