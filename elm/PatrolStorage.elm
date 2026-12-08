module PatrolStorage exposing (decoder)

{-| Choose which patrol can be resumed, when to write the autosave, and how
the saved service record changes. Browser storage operations are external.
-}

import Json.Decode as D
import Json.Encode as E
import ServiceRecords
import TransferSave


type Resume
    = Saved
    | Current
    | NothingToResume


type SavePlan
    = KeepStorage
    | WritePatrol
    | RetirePatrol


resume : Maybe Bool -> Maybe Bool -> Resume
resume saved current =
    if saved == Just True then
        Saved

    else if current == Just True then
        Current

    else
        NothingToResume


savePlan : Bool -> Bool -> SavePlan
savePlan started active =
    if not started then
        KeepStorage

    else if active then
        WritePatrol

    else
        RetirePatrol


encodeResume : Resume -> E.Value
encodeResume choice =
    case choice of
        Saved ->
            E.string "saved"

        Current ->
            E.string "current"

        NothingToResume ->
            E.null


encodeSavePlan : SavePlan -> E.Value
encodeSavePlan plan =
    case plan of
        KeepStorage ->
            E.string "keep"

        WritePatrol ->
            E.string "write"

        RetirePatrol ->
            E.string "retire"


activeDecoder : D.Decoder Bool
activeDecoder =
    D.map ((==) "patrol") D.string


serviceRecordKey : Maybe String -> Maybe ServiceRecords.Counts -> E.Value
serviceRecordKey id counts =
    case ( id, counts ) of
        ( Just name, Just result ) ->
            if String.isEmpty name || (result.ships == 0 && result.submarines == 0 && result.civiliansRescued == 0 && result.aircraftDowned == 0) then
                E.null

            else
                E.string (ServiceRecords.storagePrefix ++ name)

        _ ->
            E.null


recordUpdate : Maybe String -> ServiceRecords.Counts -> E.Value
recordUpdate stored current =
    let
        previous : ServiceRecords.Counts
        previous =
            stored
                |> Maybe.andThen (D.decodeString ServiceRecords.decoder >> Result.toMaybe)
                |> Maybe.withDefault (ServiceRecords.Counts 0 0 0 0)

        next : ServiceRecords.Counts
        next =
            { ships = max previous.ships current.ships
            , submarines = max previous.submarines current.submarines
            , civiliansRescued = max previous.civiliansRescued current.civiliansRescued
            , aircraftDowned = max previous.aircraftDowned current.aircraftDowned
            }
    in
    if next == previous then
        E.null

    else
        E.object
            ([ ( "ships", E.int next.ships ), ( "submarines", E.int next.submarines ) ]
                ++ (if next.civiliansRescued > 0 then
                        [ ( "civiliansRescued", E.int next.civiliansRescued ) ]

                    else
                        []
                   )
                ++ (if next.aircraftDowned > 0 then
                        [ ( "aircraftDowned", E.int next.aircraftDowned ) ]

                    else
                        []
                   )
            )


storageKeys : E.Value
storageKeys =
    E.object
        [ ( "autosave", E.string TransferSave.autosaveKey )
        , ( "photos", E.string TransferSave.photoArchiveKey )
        , ( "service", E.string ServiceRecords.storagePrefix )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "keys" ->
                        D.succeed storageKeys

                    "resume" ->
                        D.map2 (\saved current -> encodeResume (resume saved current))
                            (D.field "saved" (D.nullable activeDecoder))
                            (D.field "current" (D.nullable activeDecoder))

                    "save" ->
                        D.map2 (\started active -> encodeSavePlan (savePlan started active))
                            (D.field "started" D.bool)
                            (D.field "status" activeDecoder)

                    "serviceKey" ->
                        D.map2 serviceRecordKey
                            (D.field "id" (D.nullable D.string))
                            (D.field "counts" (D.nullable ServiceRecords.decoder))

                    "serviceUpdate" ->
                        D.map2 recordUpdate
                            (D.field "previous" (D.nullable D.string))
                            (D.field "current" ServiceRecords.decoder)

                    _ ->
                        D.fail ("Unknown patrol storage request " ++ mode)
            )
