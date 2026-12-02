module TransferSave exposing (problem)

{-| Metadata checks for versioned patrol files and whole-game backups.
The browser validates storage contents and restores patrols through the
simulation after these checks succeed.
-}

import Json.Decode as D
import PatrolMission
import Sim.Environment as Environment
import Sim.SaveCodec exposing (checked, object, require)


oneOf : List String -> D.Decoder String
oneOf choices =
    checked (\value -> List.member value choices) D.string


header : String -> D.Decoder String
header kind =
    D.field "format" (oneOf [ "Quiet Depths " ++ kind ])
        |> require (D.field "version" (checked ((==) 1) D.float))
        |> require object


base64 : Char -> Bool
base64 c =
    ('A' <= c && c <= 'Z')
        || ('a' <= c && c <= 'z')
        || ('0' <= c && c <= '9')
        || (c == '+' || c == '/' || c == '=')


image : D.Decoder String
image =
    checked
        (\value ->
            if value == "" then
                True

            else
                case String.split ";base64," value of
                    [ mime, payload ] ->
                        List.member mime [ "data:image/jpeg", "data:image/png", "data:image/webp" ]
                            && (payload /= "")
                            && String.all base64 payload

                    _ ->
                        False
        )
        D.string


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
        |> require (D.field "slots" (checked (\slots -> List.length slots <= 6) (D.list D.value)))
        |> require (D.field "localStorage" object)
        |> require object


slot : D.Decoder Int
slot =
    D.field "id" (checked (\id -> 1 <= id && id <= 6) D.int)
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

        _ ->
            Just "Unknown saved-file validation check."
