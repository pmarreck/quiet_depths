port module PeriscopeTools exposing (Group, Mast, Model, Msg, Reading, Zoom, main)

{-| The periscope's tools, in three groups the page places separately (by a
phone's station actions, or over the view): the alignment options, the
mast (raise or lower, and photograph), and the magnification, which the
conning tower's binoculars share. One module draws all three; the page
starts it once per group, naming the group in its flags. JavaScript words
each control, says which may be used, and checks each order as a command
when it arrives.
-}

import Browser
import Html exposing (Html, button, div, kbd, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)


{-| Which group this instance draws.
-}
type Group
    = Alignment
    | MastGroup
    | ZoomGroup


type alias Mast =
    { raised : Bool, key : String, enabled : Bool, photoKey : String, photoEnabled : Bool }


type alias Zoom =
    { shown : Bool, readout : String, inEnabled : Bool, outEnabled : Bool, binoculars : Bool }


type alias Reading =
    { atScope : Bool, alignEnabled : Bool, mast : Mast, zoom : Zoom }


port periscopeReading : (Reading -> msg) -> Sub msg


{-| mast, photo, zoomIn, zoomOut, zoomReset, center or steer.
-}
port periscopeOrder : String -> Cmd msg


{-| `group` is an error, the name given, when the page named no group this
module draws.
-}
type alias Model =
    { group : Result String Group, reading : Reading, open : Bool }


type Msg
    = Read Reading
    | Give String
    | ToggleAlignment
    | Align String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        Give kind ->
            ( model, periscopeOrder kind )

        ToggleAlignment ->
            ( { model | open = not model.open }, Cmd.none )

        Align kind ->
            ( { model | open = False }, periscopeOrder kind )


ariaBool : Bool -> String
ariaBool b =
    if b then
        "true"

    else
        "false"


view : Model -> Html Msg
view { group, reading, open } =
    case group of
        Err name ->
            div [ class "periscope-tools-error" ] [ text ("No periscope group is named " ++ name) ]

        Ok Alignment ->
            div [ id "scope-alignment", class "scope-alignment", classList [ ( "hidden", not reading.atScope ), ( "open", open ) ] ]
                [ button [ id "scope-align-toggle", attribute "aria-expanded" (ariaBool open), attribute "aria-label" "Periscope alignment options", onClick ToggleAlignment ] [ text "ALIGN" ]
                , button [ id "center-scope", disabled (not reading.alignEnabled), onClick (Align "center") ] [ text "CENTER ON BOW" ]
                , button [ id "steer-scope", disabled (not reading.alignEnabled), onClick (Align "steer") ] [ text "TURN SUB TO VIEW" ]
                ]

        Ok MastGroup ->
            let
                m : Mast
                m =
                    reading.mast
            in
            div [ class "scope-tools", id "scope-tools", classList [ ( "hidden", not reading.atScope ) ] ]
                [ button
                    [ id "scope-toggle"
                    , class "glass-button"
                    , attribute "data-short"
                        (if m.raised then
                            "Lower"

                         else
                            "Raise"
                        )
                    , disabled (not m.enabled)
                    , onClick (Give "mast")
                    ]
                    [ text
                        (if m.raised then
                            "LOWER SCOPE "

                         else
                            "RAISE SCOPE "
                        )
                    , kbd [] [ text m.key ]
                    ]
                , button [ id "photo", class "glass-button primary-glass", disabled (not m.photoEnabled), onClick (Give "photo") ] [ text "TAKE PHOTOGRAPH ", kbd [] [ text m.photoKey ] ]
                ]

        Ok ZoomGroup ->
            let
                z : Zoom
                z =
                    reading.zoom
            in
            div [ id "zoom-tools", class "zoom-tools", classList [ ( "hidden", not z.shown ), ( "binoculars", z.binoculars ) ] ]
                [ button [ id "zoom-out", attribute "aria-label" "Reduce optical magnification", disabled (not z.outEnabled), onClick (Give "zoomOut") ] [ text "−" ]
                , button [ id "zoom-readout", attribute "aria-label" "Optical magnification: press for the lowest", onClick (Give "zoomReset") ] [ text z.readout ]
                , button [ id "zoom-in", attribute "aria-label" "Increase optical magnification", disabled (not z.inEnabled), onClick (Give "zoomIn") ] [ text "+" ]
                ]


groupNamed : String -> Result String Group
groupNamed name =
    case name of
        "alignment" ->
            Ok Alignment

        "mast" ->
            Ok MastGroup

        "zoom" ->
            Ok ZoomGroup

        _ ->
            Err name


main : Program String Model Msg
main =
    Browser.element
        { init =
            \name ->
                ( { group = groupNamed name
                  , reading =
                        { atScope = False
                        , alignEnabled = False
                        , mast = { raised = False, key = "P", enabled = False, photoKey = "F", photoEnabled = False }
                        , zoom = { shown = False, readout = "", inEnabled = False, outEnabled = False, binoculars = False }
                        }
                  , open = False
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> periscopeReading Read
        }
