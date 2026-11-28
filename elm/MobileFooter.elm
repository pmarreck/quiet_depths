port module MobileFooter exposing (Model, Msg, Order, Reading, main)

{-| The phone's footer: a tab for each drawer, marked open while its drawer
is, and the time rate, which steps 1×, 5×, 20× and back. JavaScript opens
and closes the drawers and checks a rate as the command it is when it
arrives; this view shows them.
-}

import Browser
import Html exposing (Html, button, div, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)


type alias Reading =
    { drawer : String, rate : Int, timeEnabled : Bool }


{-| A drawer's tab pressed, or the time rate stepped.
-}
type alias Order =
    { kind : String, panel : String }


port mobileFooterReading : (Reading -> msg) -> Sub msg


port mobileFooterOrder : Order -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Tab String
    | Time


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Tab panel ->
            ( model, mobileFooterOrder { kind = "panel", panel = panel } )

        Time ->
            ( model, mobileFooterOrder { kind = "time", panel = "" } )


{-| Each drawer's tab: its panel and its label.
-}
tabs : List ( String, String )
tabs =
    [ ( "mission", "MISSION" ), ( "contacts", "CONTACTS" ), ( "boat", "SUB" ) ]


view : Model -> Html Msg
view r =
    div [ class "mobile-footer-actions" ]
        (List.map
            (\( panel, label ) ->
                button
                    [ attribute "data-panel" panel
                    , attribute "aria-expanded"
                        (if r.drawer == panel then
                            "true"

                         else
                            "false"
                        )
                    , onClick (Tab panel)
                    ]
                    [ text label ]
            )
            tabs
            ++ [ button
                    [ id "mobile-time"
                    , attribute "data-time" "1"
                    , attribute "aria-label" ("Time compression " ++ String.fromInt r.rate ++ " times")
                    , classList [ ( "active", r.rate == 1 ) ]
                    , disabled (not r.timeEnabled)
                    , onClick Time
                    ]
                    [ text (String.fromInt r.rate ++ "×") ]
               ]
        )


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { drawer = "", rate = 1, timeEnabled = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> mobileFooterReading Read
        }
