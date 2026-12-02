module CaptainService exposing (Display, Outcome, Records, Totals, caption, describe, fromOutcomes, outcomeDecoder)

{-| Count each stored patrol once. Preserve the first recorded spelling and
the order in which the captains appear in the browser's service records.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Sim.SaveCodec exposing (checked, object, optional, require)


type alias Outcome =
    { captain : String, won : Bool, partial : Bool }


outcomeDecoder : String -> D.Decoder Outcome
outcomeDecoder canonical =
    D.map3 (\name won partial -> Outcome name won (partial == Just True))
        (D.field "captain" (checked (\name -> name /= "" && name == canonical) D.string))
        (D.field "won" D.bool)
        (optional "partial" D.bool)
        |> checked (\outcome -> not (outcome.won && outcome.partial))
        |> require object


type alias Totals =
    { completed : Int, succeeded : Int, partial : Int, failed : Int }


type alias Records =
    { fleet : Totals, captains : Dict String Totals, reversedNames : List String }


type alias Display =
    { record : String, stars : String, fleet : String, roster : List String }


zero : Totals
zero =
    Totals 0 0 0 0


addOutcome : Outcome -> Totals -> Totals
addOutcome outcome prior =
    let
        incremented : Totals
        incremented =
            { prior | completed = prior.completed + 1 }
    in
    if outcome.won then
        { incremented | succeeded = incremented.succeeded + 1 }

    else if outcome.partial then
        { incremented | partial = incremented.partial + 1 }

    else
        { incremented | failed = incremented.failed + 1 }


fromOutcomes : List Outcome -> Records
fromOutcomes =
    List.foldl
        (\outcome records ->
            let
                key : String
                key =
                    String.toLower outcome.captain

                prior : Maybe Totals
                prior =
                    Dict.get key records.captains
            in
            { fleet = addOutcome outcome records.fleet
            , captains = Dict.insert key (addOutcome outcome (Maybe.withDefault zero prior)) records.captains
            , reversedNames =
                case prior of
                    Just _ ->
                        records.reversedNames

                    Nothing ->
                        outcome.captain :: records.reversedNames
            }
        )
        (Records zero Dict.empty [])


forCaptain : String -> Records -> Totals
forCaptain name records =
    Dict.get (String.toLower name) records.captains |> Maybe.withDefault zero


counts : Totals -> String
counts totals =
    String.fromInt totals.completed
        ++ " completed · "
        ++ String.fromInt totals.succeeded
        ++ " succeeded"
        ++ (if totals.partial > 0 then
                " · " ++ String.fromInt totals.partial ++ " partial"

            else
                ""
           )
        ++ " · "
        ++ String.fromInt totals.failed
        ++ " failed"


starLabel : Totals -> Maybe String
starLabel totals =
    let
        stars : Int
        stars =
            floor ((toFloat totals.succeeded + toFloat totals.partial / 2) / 5)
    in
    case stars of
        0 ->
            Nothing

        1 ->
            Just "★ 1 service star"

        _ ->
            Just ("★ " ++ String.fromInt stars ++ " service stars")


describe : String -> Records -> Display
describe name records =
    let
        totals : Totals
        totals =
            forCaptain name records
    in
    { record = "Captain " ++ name ++ " · " ++ counts totals
    , stars = Maybe.withDefault "First service star at 5 successes." (starLabel totals)
    , fleet = "All captains · " ++ counts records.fleet
    , roster = List.reverse records.reversedNames
    }


caption : String -> List Outcome -> String
caption name outcomes =
    if String.isEmpty name then
        ""

    else
        let
            key : String
            key =
                String.toLower name

            totals : Totals
            totals =
                List.foldl
                    (\outcome prior ->
                        if String.toLower outcome.captain == key then
                            addOutcome outcome prior

                        else
                            prior
                    )
                    zero
                    outcomes
        in
        "Captain " ++ name ++ Maybe.withDefault "" (Maybe.map (\label -> " · " ++ label) (starLabel totals))
