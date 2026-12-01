module Sim.CapsuleGeometry exposing (CapsuleContact, contact)

import Sim.Finite as F exposing (Settled(..))
import Sim.Math as M


type alias CapsuleContact =
    { penetration : Float, nx : Float, ny : Float, nd : Float }


{-| How far a point of the given radius sinks into a capsule, and the outward
normal, using the same centerline and radius as the capsule's mesh.
-}
contact : Float -> Float -> { a | x : Float, y : Float, depth : Float } -> { b | x : Float, y : Float, depth : Float } -> Float -> Float -> Float -> Maybe CapsuleContact
contact angleInRadians pitchInRadians point body halfLength radius pointRadius =
    let
        sn : Float
        sn =
            sin angleInRadians

        cs : Float
        cs =
            cos angleInRadians

        cp : Float
        cp =
            cos pitchInRadians

        sp : Float
        sp =
            sin pitchInRadians

        dx : Float
        dx =
            point.x - body.x

        dy : Float
        dy =
            point.y - body.y

        dz : Float
        dz =
            point.depth - body.depth

        horizontal : Float
        horizontal =
            dx * sn + dy * cs

        forward : Float
        forward =
            horizontal * cp - dz * sp

        side : Float
        side =
            dx * cs - dy * sn

        along : Float
        along =
            forward - M.clamp (negate halfLength) halfLength forward

        down : Float
        down =
            horizontal * sp + dz * cp

        length : Float
        length =
            M.hypot3 side along down

        penetration : Float
        penetration =
            radius + pointRadius - length
    in
    case F.settle (F.fromFloat penetration) of
        Within p ->
            if F.below F.zero p then
                localNormal length side along down
                    |> Maybe.map
                        (\( ls, la, ld ) ->
                            { penetration = F.value p
                            , nx = ls * cs + la * sn * cp + ld * sn * sp
                            , ny = negate ls * sn + la * cs * cp + ld * cs * sp
                            , nd = negate la * sp + ld * cp
                            }
                        )

            else
                Nothing

        _ ->
            Nothing


localNormal : Float -> Float -> Float -> Float -> Maybe ( Float, Float, Float )
localNormal length side along down =
    if length <= 1.0e-8 then
        Just ( 1, 0, 0 )

    else
        F.divisor length
            |> Maybe.andThen
                (\denominator ->
                    case ( F.divide side denominator, F.divide along denominator, F.divide down denominator ) of
                        ( Within ls, Within la, Within ld ) ->
                            Just ( F.value ls, F.value la, F.value ld )

                        _ ->
                            Nothing
                )
