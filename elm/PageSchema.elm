module PageSchema exposing (Shape(..), coverage, jsonField, jsonKind, parse, validate)

{-| A field-by-field contract for the values crossing the browser boundary.
Diagnostics include every mismatched path. Tests can collect the optional
fields, words, and nullable alternatives a real worker reply exercised.
-}

import Json.Decode as D
import Json.Encode as E


type Shape
    = Number
    | Text
    | Flag
    | Words (List String)
    | Nullable Shape
    | Optional Shape
    | Sequence Shape
    | Record (List ( String, Shape ))


type alias Report =
    { problems : List String, observed : List String }


decoder : D.Decoder Shape
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "number" ->
                        D.succeed Number

                    "text" ->
                        D.succeed Text

                    "flag" ->
                        D.succeed Flag

                    "words" ->
                        D.map Words (D.field "words" (D.list D.string))

                    "nullable" ->
                        D.map Nullable nested

                    "optional" ->
                        D.map Optional nested

                    "list" ->
                        D.map Sequence nested

                    "record" ->
                        D.field "fields" (D.list (D.map2 Tuple.pair (D.index 0 D.string) (D.index 1 (D.lazy (\_ -> decoder)))))
                            |> D.map Record

                    _ ->
                        D.fail ("Unknown page shape " ++ kind)
            )


nested : D.Decoder Shape
nested =
    D.field "shape" (D.lazy (\_ -> decoder))


addProblem : String -> Report -> Report
addProblem text report =
    { report | problems = text :: report.problems }


observe : Bool -> String -> Report -> Report
observe collect note report =
    if collect then
        { report | observed = note :: report.observed }

    else
        report


primitive : (D.Value -> String) -> String -> String -> String -> D.Value -> Report -> Report
primitive describe expected label path value report =
    let
        actual : String
        actual =
            describe value
    in
    if actual == expected then
        report

    else
        addProblem (path ++ ": expected " ++ label ++ ", got " ++ actual) report


check : (D.Value -> String) -> (String -> D.Value -> Maybe D.Value) -> Bool -> Shape -> String -> D.Value -> Report -> Report
check describe read collect shape path value report =
    case shape of
        Number ->
            primitive describe "number" "a number" path value report

        Text ->
            primitive describe "string" "a string" path value report

        Flag ->
            primitive describe "boolean" "a boolean" path value report

        Words choices ->
            let
                wrong : String -> Report
                wrong found =
                    addProblem (path ++ ": expected one of " ++ String.join ", " choices ++ ", got " ++ found) report
            in
            if describe value == "string" then
                case D.decodeValue D.string value of
                    Ok word ->
                        if List.member word choices then
                            observe collect (path ++ "=" ++ word) report

                        else
                            wrong (E.encode 0 (E.string word))

                    Err _ ->
                        wrong "string"

            else
                wrong (describe value)

        Nullable member ->
            if describe value == "null" then
                observe collect (path ++ " null") report

            else
                check describe read collect member path value (observe collect (path ++ " value") report)

        Optional member ->
            check describe read collect member path value report

        Sequence member ->
            if describe value == "an array" then
                D.decodeValue (D.list D.value) value
                    |> Result.map (\items -> List.foldl (check describe read collect member (path ++ "[]")) report items)
                    |> Result.withDefault report

            else
                addProblem (path ++ ": expected an array, got " ++ describe value) report

        Record fields ->
            if describe value == "object" then
                let
                    field : ( String, Shape ) -> Report -> Report
                    field ( key, member ) found =
                        let
                            at : String
                            at =
                                path ++ "." ++ key
                        in
                        case ( member, read key value ) of
                            ( Optional inner, Just property ) ->
                                check describe read collect inner at property (observe collect (at ++ " present") found)

                            ( Optional _, Nothing ) ->
                                found

                            ( _, Just property ) ->
                                check describe read collect member at property found

                            ( _, Nothing ) ->
                                addProblem (at ++ ": missing") found
                in
                List.foldl field report fields

            else
                addProblem (path ++ ": expected a record, got " ++ describe value) report


validate : (D.Value -> String) -> (String -> D.Value -> Maybe D.Value) -> Bool -> Shape -> String -> D.Value -> E.Value
validate describe read collect shape path value =
    let
        report : Report
        report =
            check describe read collect shape path value (Report [] [])
    in
    E.object
        [ ( "problems", E.list E.string (List.reverse report.problems) )
        , ( "seen", E.list E.string (List.reverse report.observed) )
        ]


coverage : Shape -> String -> List String
coverage shape path =
    case shape of
        Number ->
            []

        Text ->
            []

        Flag ->
            []

        Words words ->
            List.map (\word -> path ++ "=" ++ word) words

        Nullable member ->
            (path ++ " null") :: (path ++ " value") :: coverage member path

        Optional member ->
            coverage member path

        Sequence member ->
            coverage member (path ++ "[]")

        Record fields ->
            List.concatMap
                (\( key, member ) ->
                    let
                        at : String
                        at =
                            path ++ "." ++ key
                    in
                    case member of
                        Optional inner ->
                            (at ++ " present") :: coverage inner at

                        _ ->
                            coverage member at
                )
                fields


parse : D.Value -> Maybe Shape
parse input =
    D.decodeValue decoder input |> Result.toMaybe


jsonKind : D.Value -> String
jsonKind value =
    let
        kind : D.Decoder String
        kind =
            D.oneOf
                [ D.null "null"
                , D.map (\_ -> "string") D.string
                , D.map (\_ -> "number") D.float
                , D.map (\_ -> "boolean") D.bool
                , D.map (\_ -> "an array") (D.list D.value)
                , D.map (\_ -> "object") (D.keyValuePairs D.value)
                ]
    in
    D.decodeValue kind value |> Result.withDefault "undefined"


jsonField : String -> D.Value -> Maybe D.Value
jsonField name value =
    D.decodeValue (D.field name D.value) value |> Result.toMaybe
