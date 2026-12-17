module Sim.PatrolTime exposing (Elapsed, advance, crossing, decoder, initialPingAge, seconds, start, uncompressed)

{-| Patrol time moves faster than the watcher's clock at high time rates.
Keep the order of operations when a caller scales an interval before
removing time compression.
-}

import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M


{-| An interval accumulated since an event. Unlike a cooldown, it counts
up until an explicit reset.
-}
type Elapsed
    = Elapsed Float


start : Elapsed
start =
    Elapsed 0


{-| No active ping on entering the patrol. The existing save format
encodes this as an age beyond the sonar display's lifetime.
-}
initialPingAge : Elapsed
initialPingAge =
    Elapsed 999


seconds : Elapsed -> Float
seconds (Elapsed value) =
    value


advance : Float -> Elapsed -> Elapsed
advance dt elapsed =
    if 0 < dt && F.savable dt then
        let
            next : Float
            next =
                seconds elapsed + dt
        in
        if F.savable next then
            Elapsed next

        else
            elapsed

    else
        elapsed


decoder : D.Decoder Elapsed
decoder =
    D.float
        |> D.andThen
            (\raw ->
                if M.isZero raw then
                    D.succeed start

                else if 0 < raw && F.savable raw then
                    D.succeed (Elapsed raw)

                else
                    D.fail "invalid elapsed time"
            )


uncompressed : Float -> Float -> Float
uncompressed rate amount =
    F.ratio amount (M.max 1 rate) |> Maybe.withDefault 0


{-| Return the index of the most recent beat when this step crosses a
boundary. An invalid period or clock cannot trigger a sensor event.
-}
crossing : Float -> Float -> Float -> Maybe Int
crossing period before after =
    if period <= 0 then
        Nothing

    else
        case F.ratio2 before after period of
            Just ( first, last ) ->
                let
                    beat : Int
                    beat =
                        floor last
                in
                if floor first < beat then
                    Just beat

                else
                    Nothing

            Nothing ->
                Nothing
