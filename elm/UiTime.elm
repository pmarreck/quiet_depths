module UiTime exposing (next, rates)

{-| Time compression choices shared by the two footers and saved settings.
-}


rates : List Int
rates =
    [ 1, 5, 20 ]


next : Float -> Int
next current =
    case rates of
        first :: rest ->
            List.map2 Tuple.pair rates (rest ++ [ first ])
                |> List.filter (\( rate, _ ) -> toFloat rate == current)
                |> List.head
                |> Maybe.map Tuple.second
                |> Maybe.withDefault first

        [] ->
            1
