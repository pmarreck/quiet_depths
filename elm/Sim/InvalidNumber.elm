module Sim.InvalidNumber exposing (InvalidNumber, report)

{-| A number that must be finite but is not means a bug upstream: a collision
that divided by zero, say. The simulation ignores such a value so its state
stays sound, and appends it to the state's `invalid` list. The native host
drains the list to the console in play or throws with a stack in tests.
-}


{-| Where the value was refused (the host's `where`, a reserved word
here), and the value itself.
-}
type alias InvalidNumber =
    { place : String, value : Float }


report : String -> Float -> { w | invalid : List InvalidNumber } -> { w | invalid : List InvalidNumber }
report place value s =
    { s | invalid = s.invalid ++ [ { place = place, value = value } ] }
