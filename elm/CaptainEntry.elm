port module CaptainEntry exposing (Model, Msg, Reading, main)

{-| The commanding officer in the briefing: the captain's name, offering the
captains who have served, and the service records of the captain named
and of all captains. The page holds the name and a suggested one, and
words the records; the field keeps the player's typing until the page has
it (`TypedField`).
-}

import Browser
import Html exposing (Html, b, div, input, label, node, option, section, small, text)
import Html.Attributes exposing (attribute, class, for, id, maxlength, placeholder, spellcheck, value)
import Html.Events exposing (onBlur, onFocus, onInput)
import TypedField exposing (Field)


type alias Reading =
    { text : String, placeholder : String, roster : List String, record : String, stars : String, fleet : String, handled : Int }


port captainReading : (Reading -> msg) -> Sub msg


{-| Each edit of the name, with its sequence number.
-}
port captainTyped : { text : String, seq : Int } -> Cmd msg


type alias Model =
    { reading : Reading, field : Field }


type Msg
    = Read Reading
    | Focused
    | Blurred
    | Typed String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r, field = TypedField.read r.handled model.field }, Cmd.none )

        Focused ->
            ( { model | field = TypedField.focus model.field }, Cmd.none )

        Blurred ->
            ( { model | field = TypedField.blur model.reading.handled model.field }, Cmd.none )

        Typed name ->
            let
                field : Field
                field =
                    TypedField.typed name model.field
            in
            ( { model | field = field }, captainTyped { text = name, seq = field.seq } )


view : Model -> Html Msg
view model =
    let
        r : Reading
        r =
            model.reading
    in
    section [ class "captain-entry" ]
        [ label [ for "captain-name" ] [ text "Commanding officer" ]
        , div []
            [ b [] [ text "Captain" ]
            , input
                [ id "captain-name"
                , maxlength 48
                , attribute "list" "captain-roster"
                , attribute "autocomplete" "off"
                , spellcheck False
                , placeholder r.placeholder
                , value (TypedField.shown r.text model.field)
                , onFocus Focused
                , onBlur Blurred
                , onInput Typed
                ]
                []
            , node "datalist" [ id "captain-roster" ] (List.map (\name -> option [ value name ] [ text name ]) r.roster)
            ]
        , small [ id "captain-record" ] [ text r.record ]
        , small [ id "captain-stars" ] [ text r.stars ]
        , small [ id "fleet-record" ] [ text r.fleet ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { reading = { text = "", placeholder = "", roster = [], record = "", stars = "", fleet = "", handled = 0 }, field = TypedField.init }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> captainReading Read
        }
