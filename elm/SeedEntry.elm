port module SeedEntry exposing (Model, Msg, Order, Reading, main)

{-| The new patrol's seed in the briefing: the field, Copy, New Seed and the
status line. The page holds the seed's text, words the status, refuses a
seed that is not a number when a patrol begins, and copies the seed. The
field keeps the player's typing until the page has it (`TypedField`).
-}

import Browser
import Html exposing (Html, button, div, input, label, small, text)
import Html.Attributes exposing (attribute, class, for, id, pattern, type_, value)
import Html.Events exposing (onBlur, onClick, onFocus, onInput)
import TypedField exposing (Field)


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
    { reading : Reading, field : Field }


type Msg
    = Read Reading
    | Focused
    | Blurred
    | Typed String
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r, field = TypedField.read r.handled model.field }, Cmd.none )

        Focused ->
            ( { model | field = TypedField.focus model.field }, Cmd.none )

        Blurred ->
            ( { model | field = TypedField.blur model.reading.handled model.field }, Cmd.none )

        Typed text ->
            let
                field : Field
                field =
                    TypedField.typed text model.field
            in
            ( { model | field = field }, seedOrder { kind = "typed", text = text, seq = field.seq } )

        Give kind ->
            ( model, seedOrder { kind = kind, text = "", seq = model.field.seq } )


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
                , value (TypedField.shown model.reading.text model.field)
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
        { init = \_ -> ( { reading = { text = "", status = "", handled = 0 }, field = TypedField.init }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> seedReading Read
        }
