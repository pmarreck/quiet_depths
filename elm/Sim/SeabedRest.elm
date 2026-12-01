module Sim.SeabedRest exposing (restingStealth, scrapedSpeed, seabedWear, sweepClutter, touchdownChance, touchdownDamage, touchdownImpact)

{-| Resting on the seabed. A gentle landing is safe and a hard one risks
damage. A stopped sub on the bottom blends into it; trying to move scrapes the
outer hull.
-}

import Sim.Finite as F exposing (Settled(..))
import Sim.Math as M


restingKnots : Float
restingKnots =
    0.3


safeImpact : Float
safeImpact =
    0.4


heavyImpact : Float
heavyImpact =
    2


wearPerKnotSecond : Float
wearPerKnotSecond =
    0.06


{-| Driving into a bank counts as an impact as well as sinking onto it.
-}
touchdownImpact : Float -> Float -> Float
touchdownImpact descent speedKnots =
    M.max descent (0.2 * M.abs speedKnots)


touchdownChance : Float -> Float
touchdownChance =
    touchdownFraction 1


touchdownDamage : Float -> Float
touchdownDamage impact =
    if impact <= safeImpact then
        0

    else
        4 + 12 * touchdownFraction 1.5 impact


touchdownFraction : Float -> Float -> Float
touchdownFraction limit impact =
    case F.divisor (heavyImpact - safeImpact) of
        Just interval ->
            case F.divide (impact - safeImpact) interval of
                Within fraction ->
                    M.clamp 0 limit (F.value fraction)

                Beyond ->
                    if safeImpact < impact then
                        limit

                    else
                        0

                Indeterminate ->
                    impact

        Nothing ->
            0


{-| Friction slows the boat until it stops. End the fade at the normal floor
so the speed cannot get stuck at a signed saturation boundary.
-}
scrapedSpeed : Float -> Float -> Float
scrapedSpeed dt speed =
    let
        remaining : Float
        remaining =
            speed * M.exp (negate dt * 1.5)
    in
    if F.atNormalFloor remaining then
        0

    else
        remaining


{-| Outer hull points lost while the sub works against the seabed.
-}
seabedWear : Float -> Float -> Float
seabedWear effortKnots dt =
    let
        effort : Float
        effort =
            M.abs effortKnots
    in
    if restingKnots < effort then
        wearPerKnotSecond * effort * dt

    else
        0


restingStealth : Bool -> Float -> Float
restingStealth bottomed effortKnots =
    if bottomed && M.abs effortKnots <= restingKnots then
        0.25

    else
        1


sweepClutter : Bool -> Float -> Float
sweepClutter bottomed effortKnots =
    if bottomed && M.abs effortKnots <= restingKnots then
        0.5

    else
        1
