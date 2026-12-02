port module PhotoDialog exposing (Model, Msg, Reading, main)

{-| A photograph opened from the gallery: the image, its caption as the
dialog's heading, and its details. The page opens and closes the dialog.
The root takes no box of its own, so the parts sit in the dialog as the
page had them.
-}

import Browser
import Html exposing (Html, button, div, h2, img, p, text)
import Html.Attributes exposing (alt, attribute, class, id, src, style)
import Html.Events exposing (onClick)
import PhotoDetails


type alias Reading =
    { image : String, title : String, meta : PhotoDetails.Metadata }


port photoReading : (Reading -> msg) -> Sub msg


port photoClose : () -> Cmd msg


type alias Model =
    { image : String, title : String, details : String }


type Msg
    = Read Reading
    | Close


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { image = r.image, title = r.title, details = PhotoDetails.text r.meta }, Cmd.none )

        Close ->
            ( model, photoClose () )


view : Model -> Html Msg
view r =
    div [ style "display" "contents" ]
        [ button [ id "close-photo", class "dialog-close", attribute "aria-label" "Close photograph", onClick Close ] [ text "×" ]
        , img
            (id "photo-full"
                :: alt "Captured patrol photograph"
                :: (if r.image == "" then
                        []

                    else
                        [ src r.image ]
                   )
            )
            []
        , h2 [ id "photo-title" ] [ text r.title ]
        , p [ id "photo-meta" ] [ text r.details ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { image = "", title = "", details = "" }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> photoReading Read
        }
