module Sim.Mechanics exposing (CapsuleContact, LogEntry, LogKind(..), angularSpeed, bearing, bearingFrom, capsuleContact, degreesFromRadians, delta, distance, log, logKindName, orZero, project, propellerState, rad, rand, randomUnit, recordLog, separation)

{-| Geometry, the patrol's seeded random draws, the captain's log, hull
contact and propeller cavitation. Coordinates: x east, y north, depth down;
SI units except knots and degrees.
-}

import Bitwise
import Sim.CapsuleGeometry as CapsuleGeometry
import Sim.Equipment exposing (operatingFraction)
import Sim.Finite as F
import Sim.HullDesign exposing (design)
import Sim.Math as M


radiansFor : Float -> Maybe Float
radiansFor d =
    F.ratio (d * pi) 180


rad : Float -> Float
rad d =
    radiansFor d |> Maybe.withDefault 0


{-| Advance the two horizontal coordinates together. The packaged patrol
worker links this operation to its compiled CoreMath program.
-}
project : Float -> Float -> Float -> Float -> Float -> ( Float, Float )
project x y heading speed dt =
    let
        angle : Float
        angle =
            rad heading
    in
    ( x + sin angle * speed * dt, y + cos angle * speed * dt )


{-| Compass bearing from one point to another, 0 to 360.
-}
bearing : { a | x : Float, y : Float } -> { b | x : Float, y : Float } -> Float
bearing a b =
    bearingOfPoints a.x a.y b.x b.y


bearingOfPoints : Float -> Float -> Float -> Float -> Float
bearingOfPoints ax ay bx by =
    bearingFrom (bx - ax) (by - ay)


degreesFromRadians : Float -> Maybe Float
degreesFromRadians angle =
    F.ratio (angle * 180) pi


{-| Compass bearing of a displacement east and north.
-}
bearingFrom : Float -> Float -> Float
bearingFrom east north =
    degreesFromRadians (atan2 east north) |> Maybe.map (\angle -> M.remainder (angle + 360) 360) |> Maybe.withDefault 0


{-| The signed turn from bearing b to bearing a, -180 to 180.
-}
delta : Float -> Float -> Float
delta a b =
    M.remainder (a - b + 540) 360 - 180


distance : { a | x : Float, y : Float } -> { b | x : Float, y : Float } -> Float
distance a b =
    range2 a.x a.y b.x b.y


range2 : Float -> Float -> Float -> Float -> Float
range2 ax ay bx by =
    M.hypot2 (ax - bx) (ay - by)


separation : { a | x : Float, y : Float, depth : Float } -> { b | x : Float, y : Float, depth : Float } -> Float
separation a b =
    range3 a.x a.y a.depth b.x b.y b.depth


range3 : Float -> Float -> Float -> Float -> Float -> Float -> Float
range3 ax ay az bx by bz =
    M.hypot3 (ax - bx) (ay - by) (az - bz)


{-| Xorshift over the patrol's saved state, shared by every seeded system:
the draw in [0, 1) and the next state.
-}
rand : Int -> ( Float, Int )
rand rng =
    let
        a : Int
        a =
            Bitwise.xor rng (Bitwise.shiftLeftBy 13 rng)

        b : Int
        b =
            Bitwise.xor a (Bitwise.shiftRightZfBy 17 a)

        c : Int
        c =
            Bitwise.xor b (Bitwise.shiftLeftBy 5 b)
    in
    ( randomUnit (Bitwise.shiftRightZfBy 0 c), c )


randomUnit : Int -> Float
randomUnit unsignedState =
    -- Exact binary64 value of 2^-32.
    toFloat unsignedState * 2.3283064365386963e-10


type LogKind
    = Info
    | Warning
    | Damage
    | Success
    | Contact


logKindName : LogKind -> String
logKindName kind =
    case kind of
        Info ->
            "info"

        Warning ->
            "warning"

        Damage ->
            "damage"

        Success ->
            "success"

        Contact ->
            "contact"


type alias LogEntry =
    { t : Float, text : String, kind : LogKind }


{-| The captain's log, newest first: a line repeating the newest is dropped,
and 45 lines are kept.
-}
log : String -> LogKind -> { a | events : List LogEntry, time : Float } -> { a | events : List LogEntry, time : Float }
log text kind s =
    case s.events of
        newest :: _ ->
            if newest.text == text then
                s

            else
                recordLog text kind s

        [] ->
            recordLog text kind s


{-| Record a distinct transition even if it has the same wording as the last entry.
-}
recordLog : String -> LogKind -> { a | events : List LogEntry, time : Float } -> { a | events : List LogEntry, time : Float }
recordLog text kind s =
    { s | events = List.take 45 ({ t = s.time, text = text, kind = kind } :: s.events) }


{-| JavaScript's `value || 0`.
-}
orZero : Float -> Float
orZero value =
    if M.truthy value then
        value

    else
        0


type alias CapsuleContact =
    CapsuleGeometry.CapsuleContact


capsuleContact : { a | x : Float, y : Float, depth : Float } -> { b | x : Float, y : Float, depth : Float, heading : Float, pitch : Float } -> Float -> Float -> Float -> Maybe CapsuleContact
capsuleContact point body halfLength radius pointRadius =
    radiansFor body.heading
        |> Maybe.andThen (\angle -> CapsuleGeometry.contact angle (orZero body.pitch) point body halfLength radius pointRadius)


angularSpeed : Float -> Float
angularSpeed rpm =
    F.ratio (rpm * pi) 30 |> Maybe.withDefault 0


{-| Local cavitation number, following MIT 2.611 Cavitation Notes. Blade
loading (critical sigma 1.25), RPM gearing and bubble density are fictional
tuning. No dynamic pressure means the ratio is undefined. The three-number
CoreMath interface uses zero for that case, outside the range of physical
ratios. Consumers see a missing reading.
-}
propellerState : Float -> Float -> Float -> { rpm : Float, sigma : Maybe Float, cavitation : Float }
propellerState speed depth health =
    let
        ( rpm, sigma, cavitation ) =
            propellerSample speed depth (operatingFraction health) design.propellerRadius
    in
    { rpm = rpm
    , sigma =
        if 0 < sigma then
            Just sigma

        else
            Nothing
    , cavitation = cavitation
    }


propellerSample : Float -> Float -> Float -> Float -> ( Float, Float, Float )
propellerSample speed depth fraction radius =
    let
        rpm : Float
        rpm =
            speed * 13 * fraction

        axial : Float
        axial =
            speed * 0.514444

        tip : Float
        tip =
            angularSpeed rpm * radius

        q : Float
        q =
            0.5 * 1025 * (axial * axial + tip * tip)
    in
    case F.ratio (101325 + 1025 * 9.81 * M.max 0 (depth - radius) - 2300) q of
        Just sigma ->
            ( rpm
            , sigma
            , if M.isZero rpm then
                0

              else
                F.ratio (1.25 - sigma) 1.25 |> Maybe.map (M.clamp 0 1) |> Maybe.withDefault 0
            )

        Nothing ->
            ( rpm, 0, 0 )
