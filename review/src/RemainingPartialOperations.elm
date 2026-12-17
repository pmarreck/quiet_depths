module RemainingPartialOperations exposing (byModule)

{-| Only Finite and Math implement primitive operations. The review rule
requires an exact match on module, top-level function, expression and
number of occurrences. No simulation caller can opt out by adding an entry.
-}

import Dict exposing (Dict)


byModule : Dict String (List ( String, String ))
byModule =
    List.foldl
        (\( name, binding, expression ) ->
            Dict.update name (\prior -> Just (( binding, expression ) :: Maybe.withDefault [] prior))
        )
        Dict.empty
        [ ( "Finite", "over", "a / b" )
        , ( "Finite", "squareRoot", "sqrt" )
        , ( "Finite", "power", "base ^ exponent" )
        , ( "Finite", "arcsine", "asin" )
        , ( "Math", "remainder", "0 / 0" )
        , ( "Math", "cbrt", "1 / 3" )
        , ( "Math", "cbrt", "x ^ (1 / 3)" )
        , ( "Math", "cbrt", "1 / 3" )
        , ( "Math", "cbrt", "negate x ^ (1 / 3)" )
        , ( "Math", "tanh", "(e2 - 1) / (e2 + 1)" )
        , ( "Math", "tanh", "e ^ (2 * x)" )
        , ( "Math", "expm1", "e ^ x" )
        , ( "Math", "exp", "e ^ x" )
        , ( "Math", "kahan", "magnitude / largest" )
        , ( "Math", "hypot3", "sqrt" )
        , ( "Math", "hypot3", "0 / 0" )
        , ( "Math", "hypot3", "1 / 0" )
        , ( "Math", "hypot2", "sqrt" )
        , ( "Math", "hypot2", "0 / 0" )
        , ( "Math", "hypot2", "1 / 0" )
        , ( "Math", "min", "0 / 0" )
        , ( "Math", "max", "0 / 0" )
        , ( "Math", "isNegativeZero", "1 / x" )
        ]
