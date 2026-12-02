port module SeedEntry exposing (Model, Msg, Order, Parsed, Reading, main, parse)

{-| The new patrol's seed in the briefing: the field, Copy, New Seed and the
status line. Elm parses the seed. The page runs the browser's validation
and clipboard effects. The field keeps the player's typing until the
page has it (`TypedField`).
-}

import Browser
import Html exposing (Html, button, div, input, label, small, text)
import Html.Attributes exposing (attribute, class, for, id, pattern, type_, value)
import Html.Events exposing (onBlur, onClick, onFocus, onInput)
import TypedField exposing (Field)


type alias Reading =
    { text : String, status : String, handled : Int }


type alias Parsed =
    { valid : Bool, value : Maybe Int }


parse : String -> Parsed
parse text =
    let
        digits : String
        digits =
            String.trim text
    in
    if digits == "" then
        { valid = True, value = Nothing }

    else if String.length digits <= 10 && String.all (\c -> c >= '0' && c <= '9') digits then
        case String.toInt digits of
            Just number ->
                if number <= 4294967295 then
                    { valid = True, value = Just number }

                else
                    { valid = False, value = Nothing }

            Nothing ->
                { valid = False, value = Nothing }

    else
        { valid = False, value = Nothing }


{-| typed (with the field's text), copy, copyField (the field was clicked:
the page selects it and copies) or renew.
-}
type alias Order =
    { kind : String, text : String, seq : Int, seed : Maybe Int }


type alias Request =
    { id : Int, text : String }


type alias Reply =
    { id : Int, parsed : Parsed }


port seedReading : (Reading -> msg) -> Sub msg


port seedOrder : Order -> Cmd msg


port parseSeed : (Request -> msg) -> Sub msg


port parsedSeed : Reply -> Cmd msg


type alias Model =
    { reading : Reading, field : Field }


type Msg
    = Read Reading
    | Parse Request
    | Focused
    | Blurred
    | Typed String
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r, field = TypedField.read r.handled model.field }, Cmd.none )

        Parse request ->
            ( model, parsedSeed { id = request.id, parsed = parse request.text } )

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
            ( { model | field = field }, seedOrder { kind = "typed", text = text, seq = field.seq, seed = Nothing } )

        Give kind ->
            ( model, seedOrder { kind = kind, text = "", seq = model.field.seq, seed = (parse (TypedField.shown model.reading.text model.field)).value } )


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
        , subscriptions = \_ -> Sub.batch [ seedReading Read, parseSeed Parse ]
        }
