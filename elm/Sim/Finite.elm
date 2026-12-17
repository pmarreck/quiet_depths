module Sim.Finite exposing
    ( Finite
    , NonNegative
    , NonZero
    , Pending
    , Settled(..)
    , Unit
    , arcsine
    , atNormalFloor
    , below
    , bounded
    , cosine
    , divide
    , divisor
    , endFade
    , fromFloat
    , hypot3
    , larger
    , literal
    , magnitude
    , minus
    , negative
    , nonNegative
    , nonZero
    , notAbove
    , one
    , over
    , pending
    , plus
    , power
    , powerOf
    , quotient
    , ratio
    , ratio2
    , savable
    , scale
    , scaled
    , settle
    , sine
    , smaller
    , squareRoot
    , times
    , toUnit
    , unit
    , unitLiteral
    , value
    , zero
    )

{-| The owner's number rules as types, piloted on `Sim.CombatGeometry`
(context: docs/plan\_context/numerics.md).

A `Finite` is a number strictly between -MAX and MAX, MAX being the largest
double. It is never NaN, an infinity or negative zero, and never smaller in
magnitude than MIN, the smallest normal double, unless it is zero: a result
that would be smaller becomes ±MIN. No `Finite` holds MAX, so "MAX × 0.5"
cannot be written.

Operations whose result cannot leave that range return a `Finite`: negation,
the magnitude, the larger or smaller of two, bounding, scaling by a `Unit` (a
value in [-1, 1]), and the sine and cosine. Operations whose result can leave
it (sums, differences, products, quotients and hypotenuses) return a
`Pending` value. A `Pending` value carries an overflow along, the way an
infinity does, until `settle` makes the caller say what it means in context.
A quotient requires a nonzero finite divisor. The caller still settles its
result before using it as a finite value.

-}

import Sim.Math as M


{-| A finite number in the open range (-MAX, MAX); never negative zero; zero
or at least MIN in magnitude.
-}
type Finite
    = Finite Float


{-| A finite number in [-1, 1].
-}
type Unit
    = Unit Float


{-| A finite nonnegative value, including zero.
-}
type NonNegative
    = NonNegative Float


{-| A finite value that cannot be zero. Only `nonZero` constructs one.
-}
type NonZero
    = NonZero Float


{-| The result of arithmetic that may have left the finite range, not yet
settled.
-}
type Pending
    = Pending Float


{-| A pending result, settled: within the range, beyond it, or indeterminate
(an overflow met its opposite, or zero met an overflow). `Beyond` does not
yet say which side: the pilot's one caller treats both alike, and a caller
that saturates by sign adds it.
-}
type Settled
    = Within Finite
    | Beyond
    | Indeterminate


minimumNormal : Float
minimumNormal =
    2.2250738585072014e-308


{-| Whether a fading value has reached the smallest normal magnitude.
-}
atNormalFloor : Float -> Bool
atNormalFloor raw =
    M.abs raw <= minimumNormal


{-| A diminishing motion stops at the normal floor. Neither the floor nor
a negative zero should ever become the next tick's starting velocity.
-}
endFade : Float -> Float
endFade remaining =
    if atNormalFloor remaining then
        0

    else
        remaining


{-| A result within the range made normal: negative zero becomes zero, and a
non-zero magnitude below MIN becomes ±MIN.
-}
normal : Float -> Float
normal v =
    if M.isZero v then
        0

    else if M.abs v < minimumNormal then
        if v < 0 then
            negate minimumNormal

        else
            minimumNormal

    else
        v


{-| A number written in the source. Only a numeric literal may be passed, which
tests/sim-math.test.mjs checks, so the value is known to be in range.
-}
literal : Float -> Finite
literal v =
    Finite (normal v)


{-| A literal in [-1, 1]; checked as `literal` is.
-}
unitLiteral : Float -> Unit
unitLiteral v =
    Unit (normal v)


value : Finite -> Float
value (Finite v) =
    v


{-| Saves reject either saturation boundary and the subnormal range. Zero is
an ordinary value; existing negative-zero inputs serialize as canonical zero.
-}
savable : Float -> Bool
savable v =
    not (isNaN v)
        && M.abs v
        < 1.7976931348623157e308
        && (M.isZero v || minimumNormal < M.abs v)


zero : Finite
zero =
    Finite 0


one : Finite
one =
    Finite 1


negative : Finite -> Finite
negative (Finite v) =
    -- Negating zero would give -0.
    if M.isZero v then
        Finite 0

    else
        Finite (negate v)


magnitude : Finite -> Finite
magnitude (Finite v) =
    Finite (M.abs v)


larger : Finite -> Finite -> Finite
larger (Finite a) (Finite b) =
    if b < a then
        Finite a

    else
        Finite b


smaller : Finite -> Finite -> Finite
smaller (Finite a) (Finite b) =
    if a < b then
        Finite a

    else
        Finite b


{-| The value held between a low and a high bound.
-}
bounded : Finite -> Finite -> Finite -> Finite
bounded low high v =
    larger low (smaller high v)


{-| A value scaled by a unit factor, which cannot grow it.
-}
scale : Unit -> Finite -> Finite
scale (Unit u) (Finite v) =
    Finite (normal (u * v))


{-| A value held to [-1, 1].
-}
toUnit : Finite -> Unit
toUnit (Finite v) =
    if v < -1 then
        Unit -1

    else if 1 < v then
        Unit 1

    else
        Unit v


{-| Refine a finite number for an operation defined only on [-1, 1].
-}
unit : Finite -> Maybe Unit
unit (Finite v) =
    if -1 <= v && v <= 1 then
        Just (Unit v)

    else
        Nothing


{-| The principal angle in radians. An out-of-domain number cannot reach asin.
-}
arcsine : Unit -> Finite
arcsine (Unit v) =
    Finite (normal (asin v))


below : Finite -> Finite -> Bool
below (Finite a) (Finite b) =
    a < b


notAbove : Finite -> Finite -> Bool
notAbove (Finite a) (Finite b) =
    a <= b


{-| Refine a finite value before using it as a divisor. Zero stays a
caller decision rather than a possible denominator.
-}
nonZero : Finite -> Maybe NonZero
nonZero (Finite v) =
    if M.isZero v then
        Nothing

    else
        Just (NonZero v)


{-| Check a Float before it becomes a divisor. Ordinary arithmetic can stay
on Float while zero or an invalid domain still requires a caller decision.
-}
divisor : Float -> Maybe NonZero
divisor raw =
    case settle (fromFloat raw) of
        Within v ->
            nonZero v

        _ ->
            Nothing


{-| A partial division whose result must be handled immediately. It cannot
be used as a Float or carry a saturation into later arithmetic unnoticed.
-}
divide : Float -> NonZero -> Settled
divide numerator denominator =
    settle (over (fromFloat numerator) denominator)


{-| Where a missing result has a safe fallback, handle overflow and an
indeterminate result alike. A shared divisor can be checked once per vector.
-}
quotient : NonZero -> Float -> Maybe Float
quotient denominator numerator =
    case divide numerator denominator of
        Within result ->
            Just (value result)

        _ ->
            Nothing


ratio : Float -> Float -> Maybe Float
ratio numerator denominator =
    divisor denominator |> Maybe.andThen (\checked -> quotient checked numerator)


{-| Both components of a vector must use the same valid divisor. If either
result would overflow, the pair is unavailable.
-}
ratio2 : Float -> Float -> Float -> Maybe ( Float, Float )
ratio2 x y denominator =
    divisor denominator
        |> Maybe.andThen (\d -> Maybe.map2 Tuple.pair (quotient d x) (quotient d y))


{-| Check a square-root input without wrapping ordinary arithmetic. Invalid
numbers and negative values remain a caller decision; tiny positive inputs
follow the normal MIN rule.
-}
nonNegative : Float -> Maybe NonNegative
nonNegative raw =
    case settle (fromFloat raw) of
        Within (Finite v) ->
            if v < 0 then
                Nothing

            else
                Just (NonNegative v)

        _ ->
            Nothing


{-| The square root of a checked nonnegative input is finite and nonnegative.
-}
squareRoot : NonNegative -> Finite
squareRoot (NonNegative v) =
    Finite (sqrt v)


{-| A fractional exponent requires a nonnegative base. Positive bases
that underflow to zero settle at the normal floor. Zero itself is exact
for positive exponents and has no finite negative power.
-}
power : NonNegative -> Finite -> Settled
power (NonNegative base) (Finite exponent) =
    if M.isZero base then
        if exponent < 0 then
            Beyond

        else if M.isZero exponent then
            Within one

        else
            Within zero

    else
        let
            result : Float
            result =
                base ^ exponent
        in
        if M.isZero result then
            Within (Finite minimumNormal)

        else
            settle (Pending result)


{-| For a physical quantity that must be nonnegative, either return its
finite power or let the caller decide what to do without the measurement.
-}
powerOf : Float -> Finite -> Maybe Float
powerOf raw exponent =
    case nonNegative raw of
        Just base ->
            case power base exponent of
                Within n ->
                    Just (value n)

                _ ->
                    Nothing

        Nothing ->
            Nothing


sine : Finite -> Unit
sine (Finite v) =
    Unit (normal (sin v))


cosine : Finite -> Unit
cosine (Finite v) =
    Unit (normal (cos v))


pending : Finite -> Pending
pending (Finite v) =
    Pending v


{-| A number from outside the typed code, such as a field the callers still
hold as a Float. It is checked when settled.
-}
fromFloat : Float -> Pending
fromFloat =
    Pending


plus : Pending -> Pending -> Pending
plus (Pending a) (Pending b) =
    Pending (a + b)


minus : Pending -> Pending -> Pending
minus (Pending a) (Pending b) =
    Pending (a - b)


{-| A product; one of two non-zero numbers that rounds to zero becomes ±MIN.
-}
times : Pending -> Pending -> Pending
times (Pending a) (Pending b) =
    Pending (product a b)


product : Float -> Float -> Float
product a b =
    let
        r : Float
        r =
            a * b
    in
    if M.isZero r && M.truthy a && M.truthy b then
        if (a < 0) == (b < 0) then
            minimumNormal

        else
            negate minimumNormal

    else
        r


{-| Divide by a checked nonzero value, keeping the result pending until settled.
A quotient that rounds to zero from a nonzero numerator becomes ±MIN.
-}
over : Pending -> NonZero -> Pending
over (Pending a) (NonZero b) =
    let
        r : Float
        r =
            a / b
    in
    if M.isZero r && M.truthy a then
        if (a < 0) == (b < 0) then
            Pending minimumNormal

        else
            Pending (negate minimumNormal)

    else
        Pending r


{-| A pending value scaled by a unit factor.
-}
scaled : Unit -> Pending -> Pending
scaled (Unit u) (Pending v) =
    Pending (product u v)


hypot3 : Pending -> Pending -> Pending -> Pending
hypot3 (Pending a) (Pending b) (Pending c) =
    Pending (M.hypot3 a b c)


{-| A pending result checked against the range. MAX itself is beyond it.
-}
settle : Pending -> Settled
settle (Pending v) =
    if isNaN v then
        Indeterminate

    else if 1.7976931348623157e308 <= M.abs v then
        Beyond

    else
        Within (Finite (normal v))
