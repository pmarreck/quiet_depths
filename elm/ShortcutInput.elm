module ShortcutInput exposing (decoder)

{-| Interpret active shortcut bindings using the current station and
order availability. The browser owns DOM event cancellation and dispatch.
-}

import Json.Decode as D
import Json.Encode as E
import Set exposing (Set)
import UiNavigation as Navigation exposing (View(..))
import UiStation as Station


type alias Key =
    { code : String
    , action : String
    , repeated : Bool
    }


type alias Patrol =
    { view : Maybe View
    , canIssue : Bool
    , pilotEnabled : Bool
    , torpedoCam : Bool
    , stopHeld : Bool
    }


type Command
    = ExitReplay
    | FocusReplayExit
    | ToggleOrbit
    | TogglePause
    | Follow Int
    | Select Station.Station
    | Pilot { action : String, first : Bool, all : Bool }
    | UseTool String


type alias Decision =
    { preventDefault : Bool, command : Maybe Command }


ignore : Decision
ignore =
    { preventDefault = False, command = Nothing }


claim : Maybe Command -> Decision
claim command =
    { preventDefault = True, command = command }


claimOnce : Key -> Command -> Decision
claimOnce key command =
    claim
        (if key.repeated then
            Nothing

         else
            Just command
        )


station : String -> Maybe Station.Station
station action =
    case action of
        "Digit1" ->
            Just Station.Scope

        "Digit2" ->
            Just Station.Sonar

        "Digit3" ->
            Just Station.Chart

        "Digit4" ->
            Just Station.Rov

        "Digit5" ->
            Just Station.Tower

        "Digit6" ->
            Just Station.Gun

        "Digit7" ->
            Just Station.Photos

        _ ->
            Nothing


helm : List String
helm =
    [ "KeyW"
    , "KeyA"
    , "KeyS"
    , "KeyD"
    , "Space"
    , "KeyC"
    , "KeyJ"
    , "rovPitchUp"
    , "rovPitchDown"
    , "rovLeft"
    , "rovRight"
    , "rovFaster"
    , "rovSlower"
    , "rovStop"
    ]


replay : Key -> Decision
replay key =
    case key.code of
        "Escape" ->
            claim (Just ExitReplay)

        "Tab" ->
            claim (Just FocusReplayExit)

        _ ->
            ignore


followDigit : String -> Maybe Int
followDigit code =
    if String.length code == 6 && String.startsWith "Digit" code then
        String.dropLeft 5 code |> String.toInt

    else
        Nothing


keyDown : Key -> Patrol -> Decision
keyDown key patrol =
    if key.action == "KeyV" || (patrol.view == Just Orbit && key.code == "Escape") then
        claimOnce key ToggleOrbit

    else if key.action == "Escape" then
        claimOnce key TogglePause

    else if patrol.view == Just Orbit then
        if patrol.torpedoCam then
            case followDigit key.code of
                Just digit ->
                    claim (Just (Follow digit))

                Nothing ->
                    ignore

        else
            ignore

    else
        case station key.action of
            Just selected ->
                claimOnce key (Select selected)

            Nothing ->
                if List.member key.action helm then
                    if patrol.canIssue && patrol.pilotEnabled then
                        claim
                            (Just
                                (Pilot
                                    { action = key.action
                                    , first = not key.repeated
                                    , all = key.action == "rovStop" || patrol.stopHeld
                                    }
                                )
                            )

                    else
                        claim Nothing

                else if patrol.canIssue && not key.repeated && List.member key.action [ "KeyP", "KeyF", "KeyG", "KeyR" ] then
                    { ignore | command = Just (UseTool key.action) }

                else
                    ignore


encodeCommand : Command -> E.Value
encodeCommand command =
    let
        effect : String -> List ( String, E.Value ) -> E.Value
        effect kind fields =
            E.object (( "kind", E.string kind ) :: fields)
    in
    case command of
        ExitReplay ->
            effect "exitReplay" []

        FocusReplayExit ->
            effect "focusReplayExit" []

        ToggleOrbit ->
            effect "changeOrbit" []

        TogglePause ->
            effect "togglePause" []

        Follow digit ->
            effect "followDigit" [ ( "digit", E.int digit ) ]

        Select requested ->
            effect "setView" [ ( "view", E.string (Station.key requested) ) ]

        Pilot order ->
            effect "pilot" [ ( "action", E.string order.action ), ( "first", E.bool order.first ), ( "all", E.bool order.all ) ]

        UseTool tool ->
            effect "tool" [ ( "action", E.string tool ) ]


encodeDecision : Decision -> E.Value
encodeDecision decision =
    E.object
        [ ( "preventDefault", E.bool decision.preventDefault )
        , ( "command", Maybe.map encodeCommand decision.command |> Maybe.withDefault E.null )
        ]


keyDecoder : D.Decoder Key
keyDecoder =
    D.map3 Key (D.field "code" D.string) (D.field "action" D.string) (D.field "repeat" D.bool)


patrolDecoder : D.Decoder Patrol
patrolDecoder =
    D.map5 Patrol
        (D.field "view" (D.map Navigation.fromKey D.string))
        (D.field "canIssue" D.bool)
        (D.field "pilotEnabled" D.bool)
        (D.field "torpedoCam" D.bool)
        (D.field "stopHeld" D.bool)


heldActions : List String -> List String
heldActions actions =
    let
        add : String -> ( Set String, List String ) -> ( Set String, List String )
        add action ( seen, reversed ) =
            if Set.member action seen then
                ( seen, reversed )

            else
                ( Set.insert action seen, action :: reversed )
    in
    List.foldl add ( Set.empty, [] ) actions |> Tuple.second |> List.reverse


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "replay" ->
                        D.field "key" keyDecoder |> D.map (replay >> encodeDecision)

                    "key" ->
                        D.map2 (\key patrol -> keyDown key patrol |> encodeDecision)
                            (D.field "key" keyDecoder)
                            (D.field "patrol" patrolDecoder)

                    "held" ->
                        D.field "actions" (D.list D.string) |> D.map (heldActions >> E.list E.string)

                    "blur" ->
                        D.map3 (\started modal underWay -> E.bool (started && not modal && underWay))
                            (D.field "started" D.bool)
                            (D.field "modal" D.bool)
                            (D.field "underWay" D.bool)

                    "hide" ->
                        D.map2 (\started hidden -> E.bool (started && hidden))
                            (D.field "started" D.bool)
                            (D.field "hidden" D.bool)

                    "remapPrompt" ->
                        D.map (\label -> E.string ("Press a key for " ++ label ++ ".")) (D.field "label" D.string)

                    "settingsPrompt" ->
                        D.succeed (E.string "Select a shortcut, then press the replacement key.")

                    "resetPrompt" ->
                        D.succeed (E.string "Default shortcuts restored.")

                    _ ->
                        D.fail ("Unknown shortcut input " ++ mode)
            )
