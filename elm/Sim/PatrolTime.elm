module Sim.PatrolTime exposing (Elapsed, Instant, advance, at, crossing, decoder, history, initialPingAge, instant, origin, record, seconds, start, timestamp, uncompressed)

{-| Patrol time moves faster than the watcher's clock at high time rates.
Keep the order of operations when a caller scales an interval before
removing time compression.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M


{-| A point on the patrol clock. A reload deadline and an elapsed duration
are different quantities even though both are expressed in seconds in saves.
-}
type Instant
    = Instant Float


origin : Instant
origin =
    Instant 0


timestamp : Instant -> Float
timestamp (Instant t) =
    t


at : Float -> Maybe Instant
at t =
    if M.isZero t then
        Just origin

    else if 0 < t && F.savable t then
        Just (Instant t)

    else
        Nothing


record : String -> Float -> Dict String Instant -> Dict String Instant
record key now events =
    case at now of
        Just time ->
            Dict.insert key time events

        Nothing ->
            events


instant : D.Decoder Instant
instant =
    D.float
        |> D.andThen
            (\t ->
                case at t of
                    Just valid ->
                        D.succeed valid

                    Nothing ->
                        D.fail "invalid patrol time"
            )


history : Float -> D.Decoder Instant
history now =
    instant
        |> D.andThen
            (\t ->
                if timestamp t <= now then
                    D.succeed t

                else
                    D.fail "invalid future event"
            )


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
