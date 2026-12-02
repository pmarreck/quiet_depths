module TransferSave exposing (LabelFacts, Labels, autosaveKey, captainPreference, labels, outcomePrefix, ownsStorage, photoArchiveKey, problem, slotCount, version)

{-| Metadata and storage checks for versioned patrol files and whole-game
backups, plus the labels used when a patrol is saved or transferred.
The browser handles file and storage effects.
-}

import CaptainService
import Dict
import ImageData
import Json.Decode as D
import PatrolMission
import PhotoArchive
import ServiceRecords
import Shortcuts
import Sim.Difficulty as Difficulty
import Sim.Environment as Environment
import Sim.Math as Math
import Sim.SaveCodec exposing (checked, object, require)


version : Int
version =
    1


slotCount : Int
slotCount =
    6


autosaveKey : String
autosaveKey =
    "quiet-depths-v1"


ownsStorage : String -> Bool
ownsStorage =
    String.startsWith "quiet-depths-"


type alias LabelFacts =
    { mission : String, captain : String, time : Maybe Float, seed : Int }


type alias Labels =
    { mission : String, patrol : String, slot : Maybe String }


slotClock : Float -> String
slotClock seconds =
    String.fromInt (floor (seconds / 60))
        ++ ":"
        ++ String.padLeft 2 '0' (String.fromInt (floor (Math.remainder (toFloat (floor seconds)) 60)))


labels : LabelFacts -> Maybe Labels
labels facts =
    PatrolMission.fromId facts.mission
        |> Maybe.map
            (\mission ->
                let
                    name : String
                    name =
                        (PatrolMission.briefing mission).name

                    patrolTitle : String
                    patrolTitle =
                        "Captain " ++ facts.captain ++ " · " ++ name
                in
                { mission = name
                , patrol = patrolTitle
                , slot = Maybe.map (\time -> patrolTitle ++ " · " ++ slotClock time ++ " · Seed " ++ String.fromInt facts.seed) facts.time
                }
            )


oneOf : List String -> D.Decoder String
oneOf choices =
    checked (\value -> List.member value choices) D.string


header : String -> D.Decoder String
header kind =
    D.field "format" (oneOf [ "Quiet Depths " ++ kind ])
        |> require (D.field "version" (checked ((==) (toFloat version)) D.float))
        |> require object


image : D.Decoder String
image =
    checked (\value -> value == "" || ImageData.valid value) D.string


patrol : D.Decoder String
patrol =
    D.field "label" (checked (\label -> String.length label <= 500) D.string)
        |> require (D.field "patrol" object)
        |> require (D.field "image" image)
        |> require object


setup : D.Decoder String
setup =
    D.field "mission" (checked (\id -> PatrolMission.fromId id /= Nothing) D.string)
        |> require (D.field "seed" D.string)
        |> require (D.field "captain" (checked (\name -> String.length name <= 100) D.string))
        |> require (D.field "defaultCaptain" (checked (not << String.isEmpty) D.string))
        |> require (D.field "conditions" object)
        |> require (D.at [ "conditions", "changing" ] D.bool)
        |> require (D.at [ "conditions", "timeOfDay" ] (oneOf ("random" :: Environment.timeIds)))
        |> require (D.at [ "conditions", "weather" ] (oneOf ("random" :: List.map Environment.weatherIdName Environment.weatherIds)))
        |> require object


backup : D.Decoder Bool
backup =
    D.field "started" D.bool
        |> require (D.field "slots" (checked (\slots -> List.length slots <= slotCount) (D.list D.value)))
        |> require (D.field "localStorage" object)
        |> require object


slot : D.Decoder Int
slot =
    D.field "id" (checked (\id -> 1 <= id && id <= slotCount) D.int)
        |> require object


failure : String -> D.Decoder a -> D.Value -> Maybe String
failure message decoder value =
    case D.decodeValue decoder value of
        Ok _ ->
            Nothing

        Err _ ->
            Just message


invalid : String -> D.Decoder a -> D.Value -> Maybe String
invalid part =
    failure ("Invalid " ++ part ++ ". No changes made.")


savedDifficulty : D.Value -> Bool
savedDifficulty value =
    let
        canonical : Dict.Dict String D.Value
        canonical =
            Difficulty.decode value
                |> Difficulty.encode
                |> D.decodeValue (D.dict D.value)
                |> Result.withDefault Dict.empty

        valid : ( String, D.Value ) -> Bool
        valid ( key, given ) =
            case Dict.get key canonical of
                Just expected ->
                    case D.decodeValue D.float expected of
                        Ok number ->
                            D.decodeValue D.float given == Ok number

                        Err _ ->
                            D.decodeValue D.bool given == D.decodeValue D.bool expected

                Nothing ->
                    True
    in
    D.decodeValue object value |> Result.map (List.all valid) |> Result.withDefault False


outcomePrefix : String
outcomePrefix =
    "quiet-depths-patrol-outcome-v1:"


outcomeKey : String -> Bool
outcomeKey key =
    let
        id : String
        id =
            String.dropLeft (String.length outcomePrefix) key
    in
    String.length id == 32 && String.all (\c -> Char.isDigit c || ('a' <= c && c <= 'f')) id


photoArchiveKey : String
photoArchiveKey =
    "quiet-depths-photos-v1"


captainPreference : String
captainPreference =
    "quiet-depths-captain-v1"


storageEntry : String -> D.Value -> String -> Maybe String
storageEntry key value canonical =
    if not (ownsStorage key) then
        Just "Invalid storage key. No changes made."

    else if String.startsWith outcomePrefix key then
        invalid "captain record" (CaptainService.outcomeDecoder canonical |> checked (\_ -> outcomeKey key)) value

    else if key == captainPreference then
        invalid "captain name" (oneOf [ canonical ]) value

    else if key == photoArchiveKey then
        invalid "photo archive" (checked PhotoArchive.validLibrary D.value) value

    else if String.startsWith ServiceRecords.storagePrefix key then
        invalid "service record" ServiceRecords.decoder value

    else
        case key of
            "quiet-depths-invert-rov-pitch" ->
                invalid "ROV settings" D.bool value

            "quiet-depths-shortcuts-v1" ->
                invalid "shortcuts" (checked Shortcuts.validSaved D.value) value

            "quiet-depths-difficulty-v1" ->
                invalid "difficulty settings" (checked savedDifficulty D.value) value

            "quiet-depths-radio-history-v1" ->
                invalid "radio history" (checked (\items -> List.length items <= 2) (D.list (checked (\n -> 1 <= n && n <= 8) D.int))) value

            _ ->
                Nothing


storage : D.Decoder (Maybe String)
storage =
    D.map3 storageEntry (D.field "key" D.string) (D.field "value" D.value) (D.field "canonical" D.string)


problem : String -> D.Value -> Maybe String
problem stage value =
    case stage of
        "patrol" ->
            failure "Choose a supported Quiet Depths patrol JSON file (version 1)." (header "patrol") value

        "state" ->
            failure "Choose a supported Quiet Depths state JSON file (version 1)." (header "state") value

        "entry" ->
            invalid "patrol file" patrol value

        "setup" ->
            invalid "mission setup" setup value

        "backup" ->
            invalid "app backup" backup value

        "slot" ->
            invalid "save slot" slot value

        "storage" ->
            D.decodeValue storage value |> Result.withDefault (Just "Invalid storage entry. No changes made.")

        _ ->
            Just "Unknown saved-file validation check."
