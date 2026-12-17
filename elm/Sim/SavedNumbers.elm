module Sim.SavedNumbers exposing (guard, valid)

{-| Numeric validation before saved fields migrate or enter the world. Walk
every number, including nested records and arrays, with an explicit work list
so deeply nested JSON does not consume the call stack.
-}

import Json.Decode as D
import Sim.Finite as F


type Part
    = Number Float
    | Children (List D.Value)
    | Leaf


part : D.Decoder Part
part =
    D.oneOf
        [ D.map Number D.float
        , D.map Children (D.list D.value)
        , D.map (List.map Tuple.second >> Children) (D.keyValuePairs D.value)
        , D.map (\_ -> Leaf) D.string
        , D.map (\_ -> Leaf) D.bool
        , D.null Leaf
        ]


{-| Import a nested record only after all its numbers have passed the
same checks as a save. Only run this on a whole snapshot or configuration.
Frame orders check individual numeric arguments as they decode.
-}
guard : D.Decoder a -> D.Decoder a
guard decoder =
    D.value
        |> D.andThen
            (\raw ->
                if valid raw then
                    decoder

                else
                    D.fail "invalid number in patrol data"
            )


valid : D.Value -> Bool
valid value =
    walk [ value ]


walk : List D.Value -> Bool
walk pending =
    case pending of
        [] ->
            True

        value :: rest ->
            case D.decodeValue part value of
                Ok (Number n) ->
                    if F.savable n then
                        walk rest

                    else
                        False

                Ok (Children values) ->
                    walk (List.foldl (::) rest values)

                Ok Leaf ->
                    walk rest

                Err _ ->
                    False
