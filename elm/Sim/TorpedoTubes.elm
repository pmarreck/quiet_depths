module Sim.TorpedoTubes exposing (Tube(..), Tubes, exitPitch, tubes)

{-| The two bow tubes: which hold a round, how long each has left to reload,
and which fires next. A torpedo leaving the tube clears the bow before it
bends toward its ordered course.
-}

import Sim.Finite as F
import Sim.Math as M


type Tube
    = Port
    | Starboard


{-| Each tube's remaining reload in seconds, or Nothing when it holds no
round, and the tube that fires next, if one is ready.
-}
type alias Tubes =
    { port_ : Maybe Float, starboard : Maybe Float, next : Maybe Tube }


{-| `torps` counts every remaining round, including those in the tubes. A
single remaining round belongs to the tube that finishes reloading first.
-}
tubes : { a | time : Float, torps : Int, portReadyAt : Float, starboardReadyAt : Float } -> Tubes
tubes s =
    let
        first : Tube
        first =
            if s.portReadyAt == s.starboardReadyAt then
                if modBy 2 s.torps == 1 then
                    Starboard

                else
                    Port

            else if s.portReadyAt < s.starboardReadyAt then
                Port

            else
                Starboard

        readyAt : Tube -> Float
        readyAt tube =
            case tube of
                Port ->
                    s.portReadyAt

                Starboard ->
                    s.starboardReadyAt

        remaining : Tube -> Maybe Float
        remaining tube =
            if s.torps > 1 || (s.torps == 1 && tube == first) then
                Just (M.max 0 (readyAt tube - s.time))

            else
                Nothing
    in
    { port_ = remaining Port
    , starboard = remaining Starboard
    , next =
        if s.torps > 0 && readyAt first <= s.time then
            Just first

        else
            Nothing
    }


{-| The first half of the launch clears the bow; the second smoothsteps
through the bend. Reusing the fraction already played lets a short frame and
a restored shot both continue from their current pose.
-}
exitPitch : Float -> Float -> Float -> Float -> Float -> Float
exitPitch current requested age elapsed duration =
    if elapsed <= 0 || age <= duration * 0.5 then
        current

    else if duration <= age then
        requested

    else
        let
            remaining : Float -> Float
            remaining time =
                let
                    t : Float
                    t =
                        F.ratio (2 * (duration - time)) duration |> Maybe.map (M.min 1) |> Maybe.withDefault 0
                in
                t * t * (3 - 2 * t)
        in
        case F.ratio (remaining age) (remaining (age - elapsed)) of
            Just fraction ->
                requested + F.endFade ((current - requested) * fraction)

            Nothing ->
                requested
