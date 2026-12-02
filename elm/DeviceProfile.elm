port module DeviceProfile exposing (Flags, HardwareKey, InstallTraits, KeyTarget, Model, Msg, UpdateObservation, appleTouchDevice, isHardwareShortcut, main, offersInstall, showsKeyboardHints, updateDue)

{-| The briefing's install controls and the native inputs that determine when
to show keyboard hints or check for a newer offline build.
-}

import Browser
import Html exposing (Html, button, div, p, text)
import Html.Attributes exposing (attribute, hidden, id, type_)


type alias InstallTraits =
    { standalone : Bool, touchFirst : Bool, appleTouch : Bool }


offersInstall : InstallTraits -> Bool
offersInstall traits =
    not traits.standalone && (traits.touchFirst || traits.appleTouch)


appleTouchDevice : String -> String -> Int -> Bool
appleTouchDevice agent platform touches =
    let
        wordAt : Int -> Bool
        wordAt index =
            0
                <= index
                && index
                < String.length agent
                && String.contains (String.slice index (index + 1) agent) "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_"

        hasToken : String -> Bool
        hasToken token =
            -- JavaScript word boundaries use ASCII. The indexes and slices
            -- keep adjacent UTF-16 code units separate, even a lone surrogate.
            String.indexes token agent
                |> List.any (\index -> not (wordAt (index - 1) || wordAt (index + String.length token)))
    in
    List.any hasToken [ "iPhone", "iPad", "iPod" ] || (platform == "MacIntel" && touches > 1)


showsKeyboardHints : Bool -> Bool -> Bool
showsKeyboardHints touchFirst seen =
    not touchFirst || seen


type alias KeyTarget =
    { tagName : String, editable : Bool }


type alias HardwareKey =
    { trusted : Bool, key : String, target : Maybe KeyTarget }


isHardwareShortcut : HardwareKey -> Bool
isHardwareShortcut key =
    key.trusted
        && key.key
        /= "Unidentified"
        && key.key
        /= "Process"
        && (case key.target of
                Just target ->
                    not target.editable && not (List.member target.tagName [ "INPUT", "TEXTAREA", "SELECT" ])

                Nothing ->
                    True
           )


type alias UpdateObservation =
    { visible : Bool, online : Bool, active : Bool, now : Float }


updateDue : Maybe Float -> UpdateObservation -> Bool
updateDue previous reading =
    reading.visible && reading.online && reading.active && (Maybe.map (\last -> 60000 <= reading.now - last) previous |> Maybe.withDefault True)


type alias Flags =
    { standalone : Bool, touchFirst : Bool, agent : String, platform : String, touches : Int }


type alias Model =
    { traits : InstallTraits, seen : Bool, help : Bool, lastCheck : Maybe Float }


type Msg
    = TouchFirst Bool
    | Pressed HardwareKey
    | ToggleHelp
    | Installed
    | ObserveUpdate UpdateObservation


port touchFirstChanged : (Bool -> msg) -> Sub msg


port hardwareKey : (HardwareKey -> msg) -> Sub msg


port toggleInstallHelp : (() -> msg) -> Sub msg


port installed : (() -> msg) -> Sub msg


port updateObservation : (UpdateObservation -> msg) -> Sub msg


port keyboardHints : { visible : Bool, seen : Bool } -> Cmd msg


port checkForUpdate : () -> Cmd msg


hints : Model -> Cmd Msg
hints model =
    keyboardHints { visible = showsKeyboardHints model.traits.touchFirst model.seen, seen = model.seen }


init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        model : Model
        model =
            { traits = { touchFirst = flags.touchFirst, standalone = flags.standalone, appleTouch = appleTouchDevice flags.agent flags.platform flags.touches }
            , seen = False
            , help = False
            , lastCheck = Nothing
            }
    in
    ( model, hints model )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        TouchFirst touchFirst ->
            let
                old : InstallTraits
                old =
                    model.traits

                traits : InstallTraits
                traits =
                    { old | touchFirst = touchFirst }

                next : Model
                next =
                    { model | traits = traits, help = model.help && offersInstall traits }
            in
            ( next, hints next )

        Pressed reading ->
            if not model.seen && isHardwareShortcut reading then
                ( { model | seen = True }, hints { model | seen = True } )

            else
                ( model, Cmd.none )

        ToggleHelp ->
            ( { model | help = offersInstall model.traits && not model.help }, Cmd.none )

        Installed ->
            let
                old : InstallTraits
                old =
                    model.traits
            in
            ( { model | traits = { old | standalone = True }, help = False }, Cmd.none )

        ObserveUpdate reading ->
            if updateDue model.lastCheck reading then
                ( { model | lastCheck = Just reading.now }, checkForUpdate () )

            else
                ( model, Cmd.none )


view : Model -> Html Msg
view model =
    div [ id "install-root" ]
        [ button
            [ id "install-game"
            , type_ "button"
            , attribute "aria-controls" "install-help"
            , attribute "aria-expanded"
                (if model.help then
                    "true"

                 else
                    "false"
                )
            , hidden (not (offersInstall model.traits))
            ]
            [ text "Install game" ]
        , p [ id "install-help", hidden (not model.help) ]
            [ text "On iPhone or iPad, open Safari’s Share menu, choose Add to Home Screen, and enable Open as Web App. On Android, open your browser menu and choose Install app or Add to Home screen." ]
        ]


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , update = update
        , view = view
        , subscriptions =
            \_ ->
                Sub.batch
                    [ touchFirstChanged TouchFirst
                    , hardwareKey Pressed
                    , toggleInstallHelp (\() -> ToggleHelp)
                    , installed (\() -> Installed)
                    , updateObservation ObserveUpdate
                    ]
        }
