port module SoundToggle exposing (Audio, Model, Msg, Reading, main)

{-| The sound toggle in the top bar: a speaker with waves when sound is on
and a cross when it is off, and the word. It carries the audio status the
page reports (the audio context's state, the engines and effects playing,
the last sound received) as data attributes for inspection. Pressing it
asks the page to toggle the sound.
-}

import Browser
import Html exposing (Html, button, span, text)
import Html.Attributes exposing (attribute, id, title)
import Html.Events exposing (onClick)
import VirtualDom


type alias Audio =
    { name : String, value : String }


type alias Reading =
    { on : Bool, audio : List Audio }


port soundReading : (Reading -> msg) -> Sub msg


port soundOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Toggle


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Toggle ->
            ( model, soundOrder "toggle" )


{-| SVG elements need the SVG namespace, which Html nodes do not have.
-}
svgNode : String -> List (Html.Attribute Msg) -> List (Html Msg) -> Html Msg
svgNode =
    VirtualDom.nodeNS "http://www.w3.org/2000/svg"


path : String -> Html Msg
path d =
    svgNode "path" [ attribute "d" d ] []


icon : Bool -> Html Msg
icon on =
    svgNode "svg"
        [ attribute "viewBox" "0 0 24 24", attribute "fill" "none", attribute "stroke" "currentColor", attribute "stroke-width" "1.8", attribute "aria-hidden" "true" ]
        [ path "M11 4 5 9H2v6h3l6 5Z"
        , if on then
            path "M15 8a6 6 0 0 1 0 8m3-12a11 11 0 0 1 0 16"

          else
            path "m16 9 6 6m0-6-6 6"
        ]


view : Model -> Html Msg
view r =
    button
        ([ id "sound"
         , title "Toggle procedural audio"
         , attribute "aria-label"
            (if r.on then
                "Disable sound"

             else
                "Enable sound"
            )
         , attribute "aria-pressed"
            (if r.on then
                "true"

             else
                "false"
            )
         , onClick Toggle
         ]
            ++ List.map (\a -> attribute ("data-" ++ a.name) a.value) r.audio
        )
        [ icon r.on
        , span []
            [ text
                (if r.on then
                    "ON"

                 else
                    "OFF"
                )
            ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { on = False, audio = [] }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> soundReading Read
        }
