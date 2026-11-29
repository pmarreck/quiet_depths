port module TransferPrompt exposing (Model, Msg, Reading, main)

{-| The save transfer's notice in the briefing, and the question asked
before an import replaces a saved patrol or the whole game, with Replace
and Cancel. The page words both and acts on the answer. Its two parts
stand where the page had them: the root takes no box of its own.
-}

import Browser
import Html exposing (Html, button, div, p, span, text)
import Html.Attributes exposing (attribute, class, hidden, id, style, type_)
import Html.Events exposing (onClick)


type alias Reading =
    { notice : String, question : String, asking : Bool }


port transferReading : (Reading -> msg) -> Sub msg


{-| apply or cancel.
-}
port transferOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give kind ->
            ( model, transferOrder kind )


view : Model -> Html Msg
view r =
    div [ style "display" "contents" ]
        [ p [ id "transfer-notice", attribute "role" "status", hidden (r.notice == "") ] [ text r.notice ]
        , div [ id "transfer-confirm", class "transfer-actions", hidden (not r.asking) ]
            [ span [ id "transfer-question" ] [ text r.question ]
            , button [ type_ "button", id "apply-transfer", onClick (Give "apply") ] [ text "Replace" ]
            , button [ type_ "button", id "cancel-transfer", onClick (Give "cancel") ] [ text "Cancel" ]
            ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { notice = "", question = "", asking = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> transferReading Read
        }
