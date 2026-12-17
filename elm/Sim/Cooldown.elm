module Sim.Cooldown exposing (Cooldown, active, collision, decay, decoder, photograph, ping, positive, ready, seconds)

{-| Time remaining before the next shot, ping, photograph or collision damage.
-}

import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M


type Cooldown
    = Cooldown Float


ready : Cooldown
ready =
    Cooldown 0


ping : Cooldown
ping =
    Cooldown 15


photograph : Cooldown
photograph =
    Cooldown 4


collision : Cooldown
collision =
    Cooldown 2


active : Cooldown -> Bool
active (Cooldown value) =
    0 < value


seconds : Cooldown -> Float
seconds (Cooldown value) =
    value


decay : Float -> Cooldown -> Cooldown
decay dt (Cooldown value) =
    positive (value - dt) |> Maybe.withDefault ready


decoder : D.Decoder Cooldown
decoder =
    D.float
        |> D.andThen
            (\value ->
                if M.isZero value then
                    D.succeed ready

                else
                    case positive value of
                        Just cooldown ->
                            D.succeed cooldown

                        Nothing ->
                            D.fail "invalid cooldown duration"
            )


positive : Float -> Maybe Cooldown
positive value =
    if 0 < value && F.savable value then
        Just (Cooldown value)

    else
        Nothing
