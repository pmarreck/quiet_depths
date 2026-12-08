module ServiceRecords exposing (Counts, Totals, decoder, storagePrefix, totals)

{-| One stored service result per patrol. The display counts each qualifying
entry once and leaves unusable storage entries out of the totals.
-}

import Json.Decode as Decode
import Sim.SaveCodec exposing (checked, object, optional, require)
import Sim.SaveFields as SaveFields


storagePrefix : String
storagePrefix =
    "quiet-depths-service-record-v1:"


type alias Counts =
    { ships : Int, submarines : Int, civiliansRescued : Int, aircraftDowned : Int }


type alias Totals =
    { ships : Int, submarines : Int, doubleHunts : Int, civiliansRescued : Int, aircraftDowned : Int }


count : Decode.Decoder Int
count =
    checked (\n -> n >= 0 && SaveFields.safeInteger n) Decode.float
        |> Decode.map floor


decoder : Decode.Decoder Counts
decoder =
    Decode.map4 Counts
        (Decode.field "ships" count)
        (Decode.field "submarines" count)
        (optional "civiliansRescued" count |> Decode.map (Maybe.withDefault 0))
        (optional "aircraftDowned" count |> Decode.map (Maybe.withDefault 0))
        |> require object


add : String -> Totals -> Totals
add raw current =
    case Decode.decodeString decoder raw of
        Ok patrol ->
            { ships = current.ships + patrol.ships
            , submarines = current.submarines + patrol.submarines
            , civiliansRescued = current.civiliansRescued + patrol.civiliansRescued
            , aircraftDowned = current.aircraftDowned + patrol.aircraftDowned
            , doubleHunts =
                if patrol.submarines >= 2 then
                    current.doubleHunts + 1

                else
                    current.doubleHunts
            }

        Err _ ->
            current


totals : List String -> Totals
totals =
    List.foldl add (Totals 0 0 0 0 0)
