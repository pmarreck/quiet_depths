module Shortcuts exposing (assignment, settings, validSaved)

{-| The saved keyboard bindings and the two input tables the browser uses
to dispatch native key events. The browser keeps the tables between edits.
-}

import Json.Decode as D
import Json.Encode as E


type Scope
    = Shared
    | Submarine
    | Rov


type alias Control =
    { id : String, defaultKey : String, label : String, scope : Scope }


type alias Binding =
    { control : Control, key : String }


catalog : List Control
catalog =
    let
        controls : Scope -> List ( String, String ) -> List Control
        controls scope =
            List.map (\( key, label ) -> Control key key label scope)
    in
    controls Shared
        [ ( "Escape", "Pause or resume" )
        , ( "KeyV", "External orbit camera" )
        , ( "Digit1", "Periscope" )
        , ( "Digit2", "Sonar" )
        , ( "Digit3", "Chart" )
        , ( "Digit4", "ROV" )
        , ( "Digit5", "Conning tower" )
        , ( "Digit6", "Deck gun" )
        , ( "Digit7", "Photos" )
        , ( "KeyJ", "Fire deck gun" )
        , ( "KeyP", "Raise or lower periscope" )
        , ( "KeyF", "Photograph" )
        , ( "KeyG", "Active sonar ping" )
        , ( "KeyR", "Silent running" )
        ]
        ++ controls Submarine
            [ ( "KeyW", "Sub throttle up" )
            , ( "KeyS", "Sub throttle down" )
            , ( "KeyA", "Sub turn port" )
            , ( "KeyD", "Sub turn starboard" )
            , ( "Space", "Sub rise" )
            , ( "KeyC", "Sub dive" )
            ]
        ++ [ Control "rovPitchUp" "KeyW" "ROV nose up" Rov
           , Control "rovPitchDown" "KeyS" "ROV nose down" Rov
           , Control "rovLeft" "KeyA" "ROV turn left" Rov
           , Control "rovRight" "KeyD" "ROV turn right" Rov
           , Control "rovFaster" "ArrowUp" "ROV throttle up" Rov
           , Control "rovSlower" "ArrowDown" "ROV throttle down" Rov
           , Control "rovStop" "Space" "ROV all-stop" Rov
           ]


letters : List String
letters =
    List.range (Char.toCode 'A') (Char.toCode 'Z')
        |> List.map (\n -> "Key" ++ String.fromChar (Char.fromCode n))


allowed : String -> Bool
allowed key =
    let
        numbered : String -> Bool
        numbered prefix =
            if String.startsWith prefix key then
                case String.toList (String.dropLeft (String.length prefix) key) of
                    [ digit ] ->
                        Char.isDigit digit

                    _ ->
                        False

            else
                False
    in
    List.member key letters
        || numbered "Digit"
        || numbered "Numpad"
        || List.member key [ "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Escape", "BracketLeft", "BracketRight", "Minus", "Equal" ]


validSaved : D.Value -> Bool
validSaved raw =
    let
        ids : List String
        ids =
            List.map .id catalog

        valid : ( String, D.Value ) -> Bool
        valid ( id, value ) =
            List.member id ids && (D.decodeValue D.string value |> Result.map allowed |> Result.withDefault False)
    in
    D.decodeValue (D.keyValuePairs D.value) raw |> Result.map (List.all valid) |> Result.withDefault False


sameScope : Scope -> Scope -> Bool
sameScope a b =
    a == Shared || b == Shared || a == b


conflict : Control -> String -> List Binding -> Maybe Binding
conflict control key bindings =
    List.filter (\b -> b.control.id /= control.id && b.key == key && sameScope control.scope b.control.scope) bindings
        |> List.head


normalize : D.Value -> List Binding
normalize raw =
    let
        pick : Control -> Maybe String
        pick control =
            D.decodeValue (D.field control.id D.string) raw |> Result.toMaybe

        assign : Control -> String -> List Binding -> List Binding
        assign control key bindings =
            if conflict control key bindings == Nothing then
                Binding control key :: bindings

            else
                bindings

        saved : Control -> List Binding -> List Binding
        saved control bindings =
            case pick control of
                Just key ->
                    if allowed key then
                        assign control key bindings

                    else
                        bindings

                Nothing ->
                    bindings

        missing : (Control -> List Binding -> List Binding) -> Control -> List Binding -> List Binding
        missing use control bindings =
            if List.any (\binding -> binding.control.id == control.id) bindings then
                bindings

            else
                use control bindings

        spare : Control -> List Binding -> List Binding
        spare control bindings =
            case List.filter (\key -> conflict control key bindings == Nothing) letters |> List.head of
                Just key ->
                    Binding control key :: bindings

                Nothing ->
                    bindings
    in
    List.foldl saved [] catalog
        |> (\chosen -> List.foldl (missing (\control -> assign control control.defaultKey)) chosen catalog)
        |> (\withDefaults -> List.foldl (missing spare) withDefaults catalog)
        |> List.reverse


keyLabel : String -> String
keyLabel key =
    if key == "Escape" then
        "Esc"

    else if String.startsWith "Key" key then
        String.dropLeft 3 key

    else if String.startsWith "Digit" key then
        String.dropLeft 5 key

    else if String.startsWith "Arrow" key then
        "Arrow " ++ String.dropLeft 5 key

    else if String.startsWith "Numpad" key then
        "Numpad " ++ String.dropLeft 6 key

    else
        key


encode : List Binding -> E.Value
encode bindings =
    let
        lookup : String -> String
        lookup action =
            List.filter (\b -> b.control.id == action) bindings |> List.head |> Maybe.map (.key >> keyLabel) |> Maybe.withDefault ""

        row : Control -> E.Value
        row control =
            E.object [ ( "action", E.string control.id ), ( "label", E.string control.label ), ( "key", E.string (lookup control.id) ) ]

        route : Scope -> E.Value
        route scope =
            bindings
                |> List.filter (\binding -> sameScope scope binding.control.scope)
                |> List.map (\binding -> ( binding.key, E.string binding.control.id ))
                |> E.object

        hint : String -> String -> String
        hint up down =
            lookup up ++ "/" ++ lookup down ++ " nose up/down · " ++ lookup "rovLeft" ++ "/" ++ lookup "rovRight" ++ " turn · " ++ lookup "rovFaster" ++ "/" ++ lookup "rovSlower" ++ " thrust · " ++ lookup "rovStop" ++ " all stop"
    in
    E.object
        [ ( "bindings", E.object (List.map (\binding -> ( binding.control.id, E.string binding.key )) bindings) )
        , ( "sub", route Submarine )
        , ( "rov", route Rov )
        , ( "shortcuts", E.list row catalog )
        , ( "normalHint", E.string (hint "rovPitchUp" "rovPitchDown") )
        , ( "invertedHint", E.string (hint "rovPitchDown" "rovPitchUp") )
        ]


settings : D.Value -> E.Value
settings raw =
    let
        defaults : E.Value
        defaults =
            encode (normalize E.null)

        saved : List Binding
        saved =
            normalize raw

        active : E.Value
        active =
            if List.length saved == List.length catalog then
                encode saved

            else
                defaults
    in
    E.object [ ( "active", active ), ( "defaults", defaults ) ]


assignment : D.Value -> E.Value
assignment raw =
    let
        decide : String -> String -> List Binding -> E.Value
        decide action key bindings =
            let
                response : Maybe (List Binding) -> String -> E.Value
                response changed status =
                    E.object [ ( "changed", Maybe.withDefault E.null (Maybe.map encode changed) ), ( "status", E.string status ) ]
            in
            case List.filter (\b -> b.control.id == action) bindings |> List.head of
                Just binding ->
                    if not (allowed key) then
                        response Nothing "Choose a letter, number, arrow, Space, Esc, bracket, minus or equals."

                    else
                        case conflict binding.control key bindings of
                            Just other ->
                                response Nothing (keyLabel key ++ " is already assigned to " ++ other.control.label ++ ".")

                            Nothing ->
                                response
                                    (Just
                                        (List.map
                                            (\b ->
                                                if b.control.id == action then
                                                    { b | key = key }

                                                else
                                                    b
                                            )
                                            bindings
                                        )
                                    )
                                    (binding.control.label ++ " set to " ++ keyLabel key ++ ".")

                Nothing ->
                    response Nothing "Select a shortcut, then press the replacement key."

        bindingDecoder : D.Decoder (List Binding)
        bindingDecoder =
            D.list
                (D.map2 Tuple.pair (D.field "action" D.string) (D.field "key" D.string))
                |> D.map
                    (List.filterMap
                        (\( id, key ) ->
                            List.filter (\control -> control.id == id) catalog
                                |> List.head
                                |> Maybe.map (\control -> Binding control key)
                        )
                    )
    in
    D.decodeValue
        (D.map3 decide (D.field "action" D.string) (D.field "key" D.string) (D.field "bindings" bindingDecoder))
        raw
        |> Result.withDefault E.null
