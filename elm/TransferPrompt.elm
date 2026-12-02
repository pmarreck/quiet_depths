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
import Json.Decode as D
import TransferSave


type alias Reading =
    { notice : String, question : String, asking : Bool }


type alias Check =
    { id : Int, stage : String, value : D.Value }


type alias CheckResult =
    { id : Int, problem : Maybe String }


type alias LabelRequest =
    { id : Int, facts : TransferSave.LabelFacts }


type alias LabelResult =
    { id : Int, labels : Maybe TransferSave.Labels }


port transferReading : (Reading -> msg) -> Sub msg


{-| apply or cancel.
-}
port transferOrder : String -> Cmd msg


port checkTransfer : (Check -> msg) -> Sub msg


port transferChecked : CheckResult -> Cmd msg


port labelTransfer : (LabelRequest -> msg) -> Sub msg


port transferLabeled : LabelResult -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give String
    | Inspect Check
    | Label LabelRequest


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give kind ->
            ( model, transferOrder kind )

        Inspect request ->
            ( model, transferChecked { id = request.id, problem = TransferSave.problem request.stage request.value } )

        Label request ->
            ( model, transferLabeled { id = request.id, labels = TransferSave.labels request.facts } )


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
        , subscriptions = \_ -> Sub.batch [ transferReading Read, checkTransfer Inspect, labelTransfer Label ]
        }
