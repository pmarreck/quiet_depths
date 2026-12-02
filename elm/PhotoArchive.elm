module PhotoArchive exposing (insertion, libraryPlan, restore, validLibrary)

{-| Validation for the photographs kept alongside a patrol. Keep the actual
exposure records intact so legacy and future caption metadata round-trip.
-}

import ImageData
import Json.Decode as D
import Json.Encode as E
import Set
import Sim.SaveCodec exposing (checked, object, optional, require)
import Sim.SaveFields as SaveFields


limit : Int
limit =
    24


byteBudget : Int
byteBudget =
    1400000


encode : List D.Value -> Float -> E.Value
encode exposures sequence =
    E.object [ ( "photoArchive", E.list identity exposures ), ( "photoSequence", E.float sequence ) ]


imageLength : D.Decoder Int
imageLength =
    D.field "image" (checked (\image -> String.length image < 300000 && ImageData.valid image) D.string)
        |> D.map String.length
        |> require (D.field "source" (checked (\source -> List.member source [ "scope", "drone", "satellite" ]) D.string))
        |> require (D.field "takenAt" (checked (\time -> time >= 0) SaveFields.finite))


positiveSafeInteger : D.Decoder Float
positiveSafeInteger =
    checked (\n -> n > 0 && SaveFields.safeInteger n) D.float


type alias Photo =
    { id : Float, length : Int, raw : D.Value }


archive : D.Decoder (List D.Value)
archive =
    D.list D.value
        |> checked (\photos -> List.length photos <= limit)


patrolArchive : D.Decoder (List D.Value)
patrolArchive =
    let
        withinBudget : List Photo -> Bool
        withinBudget photos =
            List.sum (List.map .length photos)
                <= byteBudget
                && Set.size (Set.fromList (List.map .id photos))
                == List.length photos
    in
    archive
        |> D.andThen (\_ -> D.list photo |> checked withinBudget |> D.map (List.map .raw))


photo : D.Decoder Photo
photo =
    D.map3 Photo (D.field "id" positiveSafeInteger) imageLength D.value


restore : D.Value -> Maybe E.Value
restore value =
    D.decodeValue
        (D.map2 (\photos sequence -> encode (Maybe.withDefault [] photos) (Maybe.withDefault 1 sequence))
            (optional "photoArchive" patrolArchive)
            (optional "photoSequence" positiveSafeInteger)
            |> require object
        )
        value
        |> Result.toMaybe


validLibrary : D.Value -> Bool
validLibrary value =
    D.decodeValue (archive |> D.andThen (\_ -> D.list imageLength)) value
        |> Result.map (always True)
        |> Result.withDefault False


type alias Candidate =
    { index : Int, length : Int }


{-| The last archiveful of local exposures is numbered in arrival order.
Discard the oldest ones to fit, keeping their sequence numbers assigned.
The host assembles the selected records with their original metadata.
-}
libraryPlan : D.Value -> E.Value
libraryPlan value =
    let
        originals : List D.Value
        originals =
            D.decodeValue (D.list D.value) value |> Result.withDefault []

        first : Int
        first =
            max 0 (List.length originals - limit)

        usable : List Candidate
        usable =
            List.drop first originals
                |> List.indexedMap (\i raw -> D.decodeValue imageLength raw |> Result.toMaybe |> Maybe.map (Candidate (first + i)))
                |> List.filterMap identity

        encodeEntry : Int -> Candidate -> E.Value
        encodeEntry i entry =
            E.object [ ( "index", E.int entry.index ), ( "id", E.int (i + 1) ) ]
    in
    E.object
        [ ( "entries", E.list identity (List.indexedMap encodeEntry usable) )
        , ( "discarded", E.int (discardCount limit byteBudget usable) )
        ]


discardCount : Int -> Int -> List { a | length : Int } -> Int
discardCount slots bytes oldest =
    List.length oldest - keepCount slots bytes (List.reverse oldest)


keepCount : Int -> Int -> List { a | length : Int } -> Int
keepCount slots bytes newest =
    case newest of
        p :: rest ->
            if slots > 0 && p.length <= bytes then
                1 + keepCount (slots - 1) (bytes - p.length) rest

            else
                0

        [] ->
            0


type alias Stored =
    { id : Float, length : Int }


{-| Before the browser records an exposure, decide its ID and how many older
exposures to remove. The image strings of existing records stay on the page.
-}
insertion : D.Value -> E.Value
insertion value =
    let
        plan : Int -> Float -> List Stored -> E.Value
        plan size sequence existing =
            let
                id : Float
                id =
                    List.foldl (\stored latest -> max latest (stored.id + 1)) (max 1 sequence) existing
            in
            E.object
                [ ( "id", E.float id )
                , ( "next", E.float (id + 1) )
                , ( "discarded", E.int (discardCount (limit - 1) (byteBudget - size) existing) )
                ]
    in
    D.decodeValue
        (D.map3 plan
            (D.field "photo" imageLength)
            (D.field "sequence" D.float)
            (D.field "existing" (D.list (D.map2 Stored (D.field "id" D.float) (D.field "length" D.int))))
        )
        value
        |> Result.withDefault E.null
