port module PhotoGallery exposing (Card, Model, Msg, Reading, main)

{-| The photographs view: each photograph's card, newest first, or a note
when there are none. Pressing a card asks the page to open it. The cards
are keyed by photograph, so a card keeps its element (and its loaded
image) as others arrive. The page sends a reading only when the archive
or the view changes, since each card carries its image. Both parts stand
where the page had them: the root takes no box of its own.
-}

import Browser
import Html exposing (Html, button, div, img, small, strong, text)
import Html.Attributes exposing (alt, attribute, class, classList, id, src)
import Html.Events exposing (onClick)
import Html.Keyed


type alias Card =
    { id : String, image : String, caption : String, details : String }


type alias Reading =
    { shown : Bool, photos : List Card }


port galleryReading : (Reading -> msg) -> Sub msg


{-| The photograph to open.
-}
port galleryOpen : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Open String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Open photo ->
            ( model, galleryOpen photo )


card : Card -> ( String, Html Msg )
card c =
    ( c.id
    , button [ class "photo-card", attribute "data-photo" c.id, onClick (Open c.id) ]
        [ img [ src c.image, alt c.caption, attribute "loading" "lazy" ] []
        , strong [] [ text c.caption ]
        , small [] [ text c.details ]
        ]
    )


view : Model -> Html Msg
view r =
    div [ Html.Attributes.style "display" "contents" ]
        [ Html.Keyed.node "div"
            [ id "photo-gallery", class "photo-gallery", classList [ ( "hidden", not r.shown || List.isEmpty r.photos ) ], attribute "aria-label" "Photographic evidence" ]
            (List.map card r.photos)
        , div [ id "photo-empty", class "photo-empty", classList [ ( "hidden", not r.shown || not (List.isEmpty r.photos) ) ] ]
            [ text "No photographs yet. Use the scope camera, ROV camera or orbital reconnaissance." ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { shown = False, photos = [] }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> galleryReading Read
        }
