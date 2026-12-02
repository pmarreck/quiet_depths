module TransferPresentation exposing (decoder)

{-| The briefing's saved patrol rows, transfer questions, and notices.
The browser retains the pending file and performs its native effects.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Status as Status exposing (Status(..))
import TransferSave


type alias Slot =
    { id : Int, revision : String, image : String, label : String }


type alias Panel =
    { notice : String, question : String, asking : Bool }


type Action
    = ImportPatrol
    | ImportBackup
    | ExportSlot
    | ExportBackup
    | ExportCurrent


slots : List Slot -> List Slot
slots stored =
    let
        row : Int -> Slot
        row id =
            stored
                |> List.filter (\entry -> entry.id == id)
                |> List.head
                |> Maybe.withDefault (Slot id "" "" "Empty")
    in
    List.range 1 TransferSave.slotCount |> List.map row


action : String -> Action
action command =
    case command of
        "import-slot" ->
            ImportPatrol

        "import-state" ->
            ImportBackup

        "export-slot" ->
            ExportSlot

        "export-state" ->
            ExportBackup

        _ ->
            ExportCurrent


encodeAction : Action -> E.Value
encodeAction choice =
    let
        importFormat : String -> String -> E.Value
        importFormat kind suffix =
            E.object
                [ ( "kind", E.string "import" )
                , ( "format", E.string kind )
                , ( "accept", E.string (suffix ++ ",.json,application/json") )
                ]

        exportFormat : String -> E.Value
        exportFormat kind =
            E.object [ ( "kind", E.string "export" ), ( "format", E.string kind ) ]
    in
    case choice of
        ImportPatrol ->
            importFormat "patrol" ".qdsave.json"

        ImportBackup ->
            importFormat "state" ".qdstate.json"

        ExportSlot ->
            exportFormat "slot"

        ExportBackup ->
            exportFormat "state"

        ExportCurrent ->
            exportFormat "current"


message : String -> Int -> String -> String
message event id detail =
    case event of
        "unavailable" ->
            if String.isEmpty detail then
                "Save slots are unavailable in this browser."

            else
                detail

        "startToSave" ->
            "Start a patrol to save it."

        "unlabeledSlot" ->
            "Could not label the slot."

        "saved" ->
            "Saved to slot " ++ String.fromInt id ++ "."

        "writeFailed" ->
            "Could not write the slot."

        "loaded" ->
            "Loaded slot " ++ String.fromInt id ++ "."

        "readFailed" ->
            "Could not load the slot."

        "canceled" ->
            "Import canceled."

        "importedPatrol" ->
            detail ++ " imported into slot " ++ String.fromInt id ++ "."

        "importedSlot" ->
            "Imported into slot " ++ String.fromInt id ++ "."

        "exportRejected" ->
            "Choose an active patrol to export."

        "exported" ->
            "JSON file ready to save."

        "restoreRejected" ->
            "The imported patrol could not be restored."

        "restored" ->
            "Game backup restored."

        "restoreFailed" ->
            "Could not reopen the imported session. " ++ detail

        _ ->
            detail


question : Action -> Int -> String -> String
question choice id description =
    case choice of
        ImportBackup ->
            "Replace this game’s current patrol, six slots, settings, photos and service records with this backup?"

        _ ->
            "Replace slot " ++ String.fromInt id ++ " with " ++ description ++ "?"


initial : Panel
initial =
    { notice = "", question = "", asking = False }


panel : String -> String -> Panel -> Panel
panel event text before =
    case event of
        "ask" ->
            { notice = "", question = text, asking = True }

        "dismiss" ->
            { before | asking = False }

        _ ->
            { before | notice = text }


encodePanel : Panel -> E.Value
encodePanel reading =
    E.object [ ( "notice", E.string reading.notice ), ( "question", E.string reading.question ), ( "asking", E.bool reading.asking ) ]


panelDecoder : D.Decoder Panel
panelDecoder =
    D.map3 Panel (D.field "notice" D.string) (D.field "question" D.string) (D.field "asking" D.bool)


encodeSlot : Slot -> E.Value
encodeSlot slot =
    E.object [ ( "id", E.int slot.id ), ( "revision", E.string slot.revision ), ( "image", E.string slot.image ), ( "label", E.string slot.label ) ]


slotDecoder : D.Decoder Slot
slotDecoder =
    D.map4 Slot (D.field "id" D.int) (D.field "revision" D.string) (D.field "image" D.string) (D.field "label" D.string)


actionDecoder : D.Decoder Action
actionDecoder =
    D.field "action" (D.map action D.string)


targetSlot : D.Decoder Int
targetSlot =
    D.field "id" D.int


detailDecoder : D.Decoder String
detailDecoder =
    D.field "text" D.string


active : Maybe String -> Bool
active status =
    status == Just (Status.statusName Patrol)


resumePrefix : String
resumePrefix =
    "import:"


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "initial" ->
                        D.succeed (encodePanel initial)

                    "panel" ->
                        D.map3 (\event text before -> encodePanel (panel event text before))
                            (D.field "event" D.string)
                            detailDecoder
                            (D.field "before" panelDecoder)

                    "slots" ->
                        D.field "stored" (D.list slotDecoder) |> D.map (slots >> E.list encodeSlot)

                    "action" ->
                        D.map encodeAction actionDecoder

                    "message" ->
                        D.map3 (\event id text -> E.string (message event id text))
                            (D.field "event" D.string)
                            targetSlot
                            detailDecoder

                    "question" ->
                        D.map3 (\choice id text -> E.string (question choice id text)) actionDecoder targetSlot detailDecoder

                    "active" ->
                        D.field "status" (D.nullable D.string) |> D.map (active >> E.bool)

                    "firstImport" ->
                        D.map3 (\choice revision backup -> E.bool (choice == ImportPatrol && String.isEmpty revision && not backup))
                            actionDecoder
                            (D.field "revision" D.string)
                            (D.field "backup" D.bool)

                    "sameVisit" ->
                        D.map3 (\opened started current -> E.bool (opened && started == current))
                            (D.field "open" D.bool)
                            (D.field "expected" D.int)
                            (D.field "actual" D.int)

                    "archive" ->
                        D.field "count" D.int |> D.map (\count -> E.bool (count > 0))

                    "importToken" ->
                        D.succeed (E.object [ ( "key", E.string "quiet-depths-import-tab-v1" ), ( "prefix", E.string resumePrefix ) ])

                    "readToken" ->
                        D.field "value" (D.nullable D.string)
                            |> D.map
                                (\value ->
                                    case value of
                                        Just token ->
                                            if String.startsWith resumePrefix token then
                                                E.string token

                                            else
                                                E.null

                                        Nothing ->
                                            E.null
                                )

                    _ ->
                        D.fail ("Unknown transfer presentation request " ++ mode)
            )
