module TransferWorkflow exposing (decoder)

{-| Decisions for the browser's transfer workflow. The file adapter sequences
these with restoration and storage calls.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.SaveCodec exposing (object)
import Sim.Status as Status exposing (Status(..))
import TransferSave


type Format
    = PatrolFile
    | StateFile


formatDecoder : D.Decoder Format
formatDecoder =
    D.string
        |> D.andThen
            (\name ->
                case name of
                    "patrol" ->
                        D.succeed PatrolFile

                    "state" ->
                        D.succeed StateFile

                    _ ->
                        D.fail ("Unknown transfer format " ++ name)
            )


documentHeader : Format -> E.Value
documentHeader format =
    let
        label : String
        label =
            case format of
                PatrolFile ->
                    "Quiet Depths patrol"

                StateFile ->
                    "Quiet Depths state"
    in
    E.object [ ( "format", E.string label ), ( "version", E.int TransferSave.version ) ]


isObject : D.Value -> Bool
isObject value =
    case D.decodeValue object value of
        Ok _ ->
            True

        Err _ ->
            False


problem : Bool -> String -> E.Value
problem valid field =
    if valid then
        E.null

    else
        E.string ("Invalid " ++ field ++ ". No changes made.")


storageKind : String -> String
storageKind key =
    if key == TransferSave.autosaveKey then
        "autosave"

    else if key == TransferSave.captainPreference then
        "captain"

    else if String.startsWith TransferSave.outcomePrefix key then
        "outcome"

    else
        "other"


restoredProblem : Bool -> Bool -> Maybe String -> E.Value
restoredProblem active present status =
    problem (present && (not active || status == Just (Status.statusName Patrol))) "patrol snapshot"


sheetProblem : D.Value -> List String -> String -> E.Value
sheetProblem value visited identifier =
    problem (isObject value && not (List.member identifier visited)) "sonar sheets"


indentation : String -> E.Value
indentation field =
    if List.member field [ "slots", "current", "station" ] then
        E.null

    else
        E.int 2


slotWrite : Float -> String -> E.Value
slotWrite id status =
    if id >= 1 && id <= toFloat TransferSave.slotCount && id == toFloat (floor id) && status == Status.statusName Patrol then
        E.null

    else
        E.string "Choose an active patrol and a valid slot."


type Revision
    = Empty
    | Present String
    | Unreadable


revisionDecoder : D.Decoder Revision
revisionDecoder =
    D.oneOf [ D.map Present D.string, D.null Empty, D.succeed Unreadable ]


slotRevision : Bool -> String -> Revision -> E.Value
slotRevision write expected actual =
    let
        matches : Bool
        matches =
            if write then
                actual == Present expected || (actual == Empty && String.isEmpty expected)

            else
                actual == Present expected
    in
    if matches then
        E.null

    else if write then
        E.string "This slot changed in another window. Review it before saving."

    else
        E.string "This slot changed in another window. Select it again."


slotReadable : Maybe String -> E.Value
slotReadable status =
    if status == Just (Status.statusName Patrol) then
        E.null

    else
        E.string "This saved patrol could not be read."


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "catalog" ->
                        D.succeed (E.object [ ( "slotCount", E.int TransferSave.slotCount ), ( "version", E.int TransferSave.version ) ])

                    "header" ->
                        D.field "format" formatDecoder |> D.map documentHeader

                    "bad" ->
                        D.field "part" D.string |> D.map (problem False)

                    "object" ->
                        D.field "value" D.value |> D.map (isObject >> E.bool)

                    "owned" ->
                        D.field "key" D.string |> D.map (TransferSave.ownsStorage >> E.bool)

                    "storageKind" ->
                        D.field "key" D.string |> D.map (storageKind >> E.string)

                    "restored" ->
                        D.map3 restoredProblem
                            (D.field "active" D.bool)
                            (D.field "present" D.bool)
                            (D.field "status" (D.nullable D.string))

                    "autosave" ->
                        D.field "status" (D.nullable D.string)
                            |> D.map (\status -> problem (status == Just (Status.statusName Patrol)) "autosave")

                    "setup" ->
                        D.map2 (\name canonical -> problem (name == canonical) "mission setup")
                            (D.field "name" D.string)
                            (D.field "canonical" D.string)

                    "slot" ->
                        D.map2 (\id visited -> problem (not (List.member id visited)) "save slot")
                            (D.field "id" D.int)
                            (D.field "visited" (D.list D.int))

                    "slotWrite" ->
                        D.map2 slotWrite (D.field "id" D.float) (D.field "status" D.string)

                    "slotRevision" ->
                        D.map3 slotRevision
                            (D.field "write" D.bool)
                            (D.field "expected" D.string)
                            (D.field "actual" revisionDecoder)

                    "slotVersion" ->
                        D.maybe (D.field "version" D.float)
                            |> D.map ((==) (Just (toFloat TransferSave.version)) >> E.bool)

                    "slotReadable" ->
                        D.field "status" (D.nullable D.string) |> D.map slotReadable

                    "slotKeys" ->
                        D.field "keys" (D.list (D.maybe D.float))
                            |> D.map (E.list E.float << List.filterMap identity)

                    "current" ->
                        D.map2 (\started present -> problem (not started || present) "live patrol")
                            (D.field "started" D.bool)
                            (D.field "present" D.bool)

                    "station" ->
                        D.field "value" D.value
                            |> D.map
                                (\value ->
                                    E.bool
                                        (case D.decodeValue (D.null ()) value of
                                            Ok () ->
                                                False

                                            Err _ ->
                                                True
                                        )
                                )

                    "sheet" ->
                        D.map3 sheetProblem
                            (D.field "sheet" D.value)
                            (D.field "visited" (D.list D.string))
                            (D.field "identifier" D.string)

                    "indentation" ->
                        D.field "field" D.string |> D.map indentation

                    _ ->
                        D.fail ("Unknown transfer workflow request " ++ mode)
            )
