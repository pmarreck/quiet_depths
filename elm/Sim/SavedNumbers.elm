module Sim.SavedNumbers exposing (valid)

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
