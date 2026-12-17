module Sim.Stored exposing (Fraction, Signed, Value, decode, fraction, read, signed, zero)

{-| A reading that can survive the next save. Both domains allow zero.
The domain parameter prevents assigning a signed shaft speed to a fraction.
Keep saturation handling at the write site, where a caller knows whether
to hold the last reading, end a fade or omit an unavailable measurement.
-}

import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M


type Value domain
    = Value Float


type Signed
    = Signed


type Fraction
    = Fraction


zero : Value domain
zero =
    Value 0


read : Value domain -> Float
read (Value n) =
    n


signed : Float -> Maybe (Value Signed)
signed =
    checked


fraction : Float -> Maybe (Value Fraction)
fraction n =
    if 0 <= n && n <= 1 then
        checked n

    else
        Nothing


checked : Float -> Maybe (Value domain)
checked n =
    if M.isZero n then
        Just zero

    else if F.savable n then
        Just (Value n)

    else
        Nothing


decode : (Float -> Maybe (Value domain)) -> D.Decoder (Value domain)
decode validate =
    D.float
        |> D.andThen
            (\n ->
                case validate n of
                    Just valid ->
                        D.succeed valid

                    Nothing ->
                        D.fail "invalid stored reading"
            )
