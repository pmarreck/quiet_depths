module CaptainStorage exposing (decoder)

{-| Captain names and the stored outcome of a patrol. The browser supplies
NFC-normalized code points and performs the storage operations.
-}

import Bitwise
import CaptainService
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.Status as Status exposing (Status(..))
import TransferSave


isSpace : String -> Bool
isSpace =
    String.trim >> String.isEmpty


replaceControl : String -> String
replaceControl token =
    case String.uncons token of
        Just ( char, rest ) ->
            let
                code : Int
                code =
                    Char.toCode char
            in
            if String.isEmpty rest && (code < 32 || code == 127) then
                " "

            else
                token

        Nothing ->
            token


dropWhile : (a -> Bool) -> List a -> List a
dropWhile predicate tokens =
    case tokens of
        first :: rest ->
            if predicate first then
                dropWhile predicate rest

            else
                tokens

        [] ->
            []


wordCharacter : String -> Bool
wordCharacter token =
    case String.uncons token of
        Just ( char, rest ) ->
            String.isEmpty rest && (Char.isAlphaNum char || char == '_')

        Nothing ->
            False


withoutTitles : List String -> List String
withoutTitles tokens =
    let
        after : List String
        after =
            List.drop 7 tokens
    in
    if (List.take 7 tokens |> String.concat |> String.toLower) == "captain" && not (List.head after |> Maybe.map wordCharacter |> Maybe.withDefault False) then
        after
            |> dropWhile (\token -> token == "." || isSpace token)
            |> withoutTitles

    else
        tokens


normalizedName : List String -> String
normalizedName tokens =
    let
        join : String -> ( Bool, List String ) -> ( Bool, List String )
        join token ( gap, reversed ) =
            if isSpace token then
                ( not (List.isEmpty reversed), reversed )

            else if gap then
                ( False, token :: " " :: reversed )

            else
                ( False, token :: reversed )
    in
    tokens
        |> List.map replaceControl
        |> dropWhile isSpace
        |> withoutTitles
        |> List.foldl join ( False, [] )
        |> Tuple.second
        |> List.reverse
        |> List.take 48
        |> String.concat


givenNames : List String
givenNames =
    [ "Barnaby", "Bubbles", "Dottie", "Mabel", "Monty", "Nell", "Otis", "Pip" ]


surnames : List String
surnames =
    [ "Barnacle", "Bilgewater", "Flounder", "Haddock", "Keelhaul", "Puddles", "Saltbottom", "Wobblefin" ]


unsigned : Float -> Int
unsigned seed =
    Bitwise.shiftRightZfBy 0 (M.toInt32 seed)


suggested : Float -> String
suggested seed =
    let
        number : Int
        number =
            unsigned seed

        at : Int -> List String -> String
        at index names =
            List.drop (modBy (List.length names) index) names |> List.head |> Maybe.withDefault ""
    in
    at number givenNames ++ " " ++ at (number // List.length givenNames) surnames


hex : Int -> String
hex number =
    let
        digit : Int -> String
        digit offset =
            let
                index : Int
                index =
                    Bitwise.and 15 (Bitwise.shiftRightZfBy (offset * 4) number)
            in
            String.slice index (index + 1) "0123456789abcdef"
    in
    List.range 0 7 |> List.reverse |> List.map digit |> String.concat


legacyId : List Int -> Float -> String
legacyId mission seed =
    let
        feed : Int -> Int -> Int
        feed firstUnit state =
            M.imul (Bitwise.xor state firstUnit) 16777619
    in
    "0000000000000000" ++ hex (List.foldl feed 2166136261 mission) ++ hex (unsigned seed)


fallback : String -> String -> String
fallback ifBlank value =
    if String.isEmpty value then
        ifBlank

    else
        value


filename : String -> Maybe String -> String
filename name mission =
    let
        suffix : String
        suffix =
            case mission of
                Nothing ->
                    ".qdstate.json"

                Just title ->
                    "-" ++ fallback "Patrol" title ++ ".qdsave.json"
    in
    "Captain_" ++ fallback "Skipper" name ++ suffix


outcomeKey : Maybe String -> String -> E.Value
outcomeKey id status =
    if status == Status.statusName Patrol then
        E.null

    else
        id
            |> Maybe.andThen
                (\name ->
                    if String.isEmpty name then
                        Nothing

                    else
                        Just (TransferSave.outcomePrefix ++ name)
                )
            |> Maybe.map E.string
            |> Maybe.withDefault E.null


encodeOutcome : String -> String -> E.Value
encodeOutcome name status =
    E.object
        ([ ( "captain", E.string name ), ( "won", E.bool (status == Status.statusName Won) ) ]
            ++ (if status == Status.statusName Partial then
                    [ ( "partial", E.bool True ) ]

                else
                    []
               )
        )


readOutcome : String -> D.Value -> E.Value
readOutcome canonical row =
    case D.decodeValue (CaptainService.outcomeDecoder canonical) row of
        Ok value ->
            E.object [ ( "captain", E.string value.captain ), ( "won", E.bool value.won ), ( "partial", E.bool value.partial ) ]

        Err _ ->
            E.null


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "keys" ->
                        D.succeed (E.object [ ( "captain", E.string TransferSave.captainPreference ), ( "outcomes", E.string TransferSave.outcomePrefix ) ])

                    "name" ->
                        D.field "tokens" (D.list D.string) |> D.map (normalizedName >> E.string)

                    "suggest" ->
                        D.field "seed" D.float |> D.map (suggested >> E.string)

                    "captain" ->
                        D.map2 (\name seed -> E.string (fallback (suggested seed) name))
                            (D.field "name" D.string)
                            (D.field "seed" D.float)

                    "validName" ->
                        D.map3 (\given name canonical -> E.bool (not given || (name == Just canonical && not (String.isEmpty canonical))))
                            (D.field "given" D.bool)
                            (D.maybe (D.field "original" D.string))
                            (D.field "name" D.string)

                    "id" ->
                        D.map2 (\mission seed -> E.string (legacyId mission seed))
                            (D.field "mission" (D.list D.int))
                            (D.field "seed" D.float)

                    "filename" ->
                        D.map2 (\name mission -> E.string (filename name mission))
                            (D.field "name" D.string)
                            (D.field "mission" (D.nullable D.string))

                    "outcomeKey" ->
                        D.map2 outcomeKey (D.field "id" (D.nullable D.string)) (D.field "status" D.string)

                    "outcome" ->
                        D.map2 encodeOutcome (D.field "name" D.string) (D.field "status" D.string)

                    "readOutcome" ->
                        D.map2 readOutcome (D.field "canonical" D.string) (D.field "row" D.value)

                    _ ->
                        D.fail ("Unknown captain storage request " ++ mode)
            )
