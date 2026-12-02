module PatrolOrderPlan exposing (decoder)

{-| Order values from the page are queued against the last worker reply.
Browser code owns the worker, copies mutable values, and applies the
reconciled orders to the live patrol object.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E


type alias Location =
    { part : Maybe String, field : String }


type alias Change =
    { index : Int, value : D.Value }


type alias Ordered =
    { positions : List Int, values : Dict Int D.Value }


location : D.Decoder Location
location =
    D.map2 Location
        (D.index 0 (D.nullable D.string))
        (D.index 1 D.string)


change : D.Decoder Change
change =
    D.map2 Change (D.index 0 D.int) (D.index 1 D.value)


encodeLocation : Location -> E.Value
encodeLocation place =
    E.list identity [ Maybe.map E.string place.part |> Maybe.withDefault E.null, E.string place.field ]


places : List String -> List String -> List String -> E.Value
places boat gun drone =
    E.list encodeLocation
        (List.map (Location Nothing) boat
            ++ List.map (Location (Just "gun")) gun
            ++ List.map (Location (Just "drone")) drone
        )


changed : List (Maybe String) -> List (Maybe String) -> E.Value
changed current prior =
    List.map2 (/=) current prior
        |> List.indexedMap (\i different -> ( i, different ))
        |> List.filterMap
            (\( i, different ) ->
                if different then
                    Just i

                else
                    Nothing
            )
        |> E.list E.int


merge : List D.Value -> List (List Change) -> E.Value
merge base queued =
    let
        changes : Dict Int D.Value
        changes =
            List.concat queued |> List.map (\edit -> ( edit.index, edit.value )) |> Dict.fromList
    in
    List.indexedMap (\index value -> Dict.get index changes |> Maybe.withDefault value) base
        |> E.list identity


overrides : List (List Change) -> E.Value
overrides queued =
    let
        add : Change -> Ordered -> Ordered
        add entry accumulated =
            { positions =
                if Dict.member entry.index accumulated.values then
                    accumulated.positions

                else
                    entry.index :: accumulated.positions
            , values = Dict.insert entry.index entry.value accumulated.values
            }

        order : Ordered
        order =
            List.concat queued |> List.foldl add (Ordered [] Dict.empty)
    in
    order.positions
        |> List.reverse
        |> List.filterMap
            (\index ->
                Dict.get index order.values
                    |> Maybe.map (\value -> E.list identity [ E.int index, value ])
            )
        |> E.list identity


type alias Parts =
    { boat : List ( String, D.Value ), gun : List ( String, D.Value ), drone : List ( String, D.Value ) }


shaped : List ( Location, D.Value ) -> E.Value
shaped values =
    let
        put : ( Location, D.Value ) -> Parts -> Parts
        put ( place, value ) updated =
            let
                field : ( String, D.Value )
                field =
                    ( place.field, value )
            in
            case place.part of
                Just "gun" ->
                    { updated | gun = field :: updated.gun }

                Just "drone" ->
                    { updated | drone = field :: updated.drone }

                _ ->
                    { updated | boat = field :: updated.boat }

        result : Parts
        result =
            List.foldr put (Parts [] [] []) values
    in
    E.object (( "gun", E.object result.gun ) :: ( "drone", E.object result.drone ) :: result.boat)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "places" ->
                        let
                            fields : String -> D.Decoder (List String)
                            fields part =
                                D.field part (D.list D.string)
                        in
                        D.map3 places (fields "boat") (fields "gun") (fields "drone")

                    "changed" ->
                        D.map2 changed
                            (D.field "current" (D.list (D.nullable D.string)))
                            (D.field "prior" (D.list (D.nullable D.string)))

                    "merge" ->
                        D.map2 merge
                            (D.field "base" (D.list D.value))
                            (D.field "queued" (D.list (D.list change)))

                    "overrides" ->
                        D.map overrides (D.field "queued" (D.list (D.list change)))

                    "shape" ->
                        D.map shaped
                            (D.field "values" (D.list (D.map2 Tuple.pair (D.index 0 location) (D.index 1 D.value))))

                    _ ->
                        D.fail ("Unknown patrol order plan " ++ kind)
            )
