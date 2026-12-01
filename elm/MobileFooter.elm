port module MobileFooter exposing (Drawer, Model, Msg, Reading, main)

{-| The phone's footer owns which drawer is open. The host projects that
choice onto the page and checks time-rate commands against the patrol.
-}

import Browser
import Html exposing (Html, button, div, text)
import Html.Attributes exposing (attribute, class, classList, disabled, id)
import Html.Events exposing (onClick)


type alias Reading =
    { rate : Int, timeEnabled : Bool }


port mobileFooterReading : (Reading -> msg) -> Sub msg


port mobileDrawerRequest : (Maybe String -> msg) -> Sub msg


port mobileDrawerChanged : Maybe String -> Cmd msg


port mobileTimeStep : () -> Cmd msg


type Drawer
    = Mission
    | Contacts
    | Boat
    | Recon


type alias Model =
    { reading : Reading, drawer : Maybe Drawer }


type Msg
    = Read Reading
    | SetDrawer (Maybe String)
    | Toggle Drawer
    | Time


drawerKey : Drawer -> String
drawerKey drawer =
    case drawer of
        Mission ->
            "mission"

        Contacts ->
            "contacts"

        Boat ->
            "boat"

        Recon ->
            "recon"


changeDrawer : Maybe Drawer -> Model -> ( Model, Cmd Msg )
changeDrawer next model =
    if next == model.drawer then
        ( model, Cmd.none )

    else
        ( { model | drawer = next }, mobileDrawerChanged (Maybe.map drawerKey next) )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        SetDrawer requested ->
            case requested of
                Nothing ->
                    changeDrawer Nothing model

                Just name ->
                    if name == drawerKey Recon then
                        changeDrawer (Just Recon) model

                    else
                        ( model, Cmd.none )

        Toggle panel ->
            if model.drawer == Just panel then
                changeDrawer Nothing model

            else
                changeDrawer (Just panel) model

        Time ->
            ( model, mobileTimeStep () )


{-| Each drawer's tab: its panel and its label.
-}
tabs : List ( Drawer, String )
tabs =
    [ ( Mission, "MISSION" ), ( Contacts, "CONTACTS" ), ( Boat, "SUB" ) ]


view : Model -> Html Msg
view model =
    let
        r : Reading
        r =
            model.reading
    in
    div [ class "mobile-footer-actions" ]
        (List.map
            (\( panel, label ) ->
                button
                    [ attribute "data-panel" (drawerKey panel)
                    , attribute "aria-expanded"
                        (if model.drawer == Just panel then
                            "true"

                         else
                            "false"
                        )
                    , onClick (Toggle panel)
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
        { init = \_ -> ( { drawer = Nothing, reading = { rate = 1, timeEnabled = False } }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.batch [ mobileFooterReading Read, mobileDrawerRequest SetDrawer ]
        }
