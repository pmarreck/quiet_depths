port module SettingsPanel exposing (Model, Msg, Order, Reading, Shortcut, main)

{-| The settings dialog's contents: the ROV pitch inversion, which applies
to touch too, and the keyboard section (the status line, each shortcut with
its key, and resetting them), which touch-only devices hide. The page opens
and closes the dialog, listens for the replacement key while a shortcut is
chosen, and forwards Elm's binding rows and response to the dialog.
-}

import Browser
import Html exposing (Html, button, div, h2, h3, input, kbd, label, p, section, span, text)
import Html.Attributes exposing (attribute, checked, class, id, type_)
import Html.Events exposing (onCheck, onClick)


type alias Shortcut =
    { action : String, label : String, key : String }


type alias Reading =
    { invert : Bool, status : String, shortcuts : List Shortcut }


{-| choose (a shortcut's action), invert (on or off), reset or close.
-}
type alias Order =
    { kind : String, action : String, on : Bool }


port settingsReading : (Reading -> msg) -> Sub msg


port settingsOrder : Order -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give Order


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give order ->
            -- The checkbox shows its new state at once; Elm writes `checked` whenever it
            -- differs from the live box, so the model takes it too rather than waiting for
            -- the page's reading, which can come a timer later.
            ( if order.kind == "invert" then
                { model | invert = order.on }

              else
                model
            , settingsOrder order
            )


give : String -> Msg
give kind =
    Give { kind = kind, action = "", on = False }


{-| The pitch inversion: it applies to the touch steering as well as the keys.
-}
invertLabel : Model -> Html Msg
invertLabel r =
    label [ class "rov-invert" ]
        [ input [ id "invert-rov-pitch", type_ "checkbox", checked r.invert, onCheck (\on -> Give { kind = "invert", action = "", on = on }) ] []
        , text " "
        , span [] [ text "Invert ROV pitch", span [ class "key-only" ] [ text " (keyboard and swipe)" ] ]
        ]


{-| The keyboard shortcuts, which touch-only devices hide.
-}
keyboardSection : Model -> Html Msg
keyboardSection r =
    section [ class "key-only", attribute "aria-labelledby" "shortcuts-title" ]
        [ h3 [ id "shortcuts-title" ] [ text "Keyboard shortcuts" ]
        , p [ id "shortcut-status", attribute "role" "status" ] [ text r.status ]
        , div [ id "shortcut-list" ]
            (List.map
                (\s -> button [ type_ "button", attribute "data-shortcut" s.action, onClick (Give { kind = "choose", action = s.action, on = False }) ] [ span [] [ text s.label ], kbd [] [ text s.key ] ])
                r.shortcuts
            )
        , button [ id "reset-shortcuts", onClick (give "reset") ] [ text "Reset to defaults" ]
        ]


view : Model -> Html Msg
view r =
    div [ class "settings-panel" ]
        [ button [ id "close-settings", class "dialog-close", attribute "aria-label" "Close settings", onClick (give "close") ] [ text "×" ]
        , h2 [ id "settings-title" ] [ text "Settings" ]
        , invertLabel r
        , keyboardSection r
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { invert = False, status = "Select a shortcut, then press the replacement key.", shortcuts = [] }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> settingsReading Read
        }
