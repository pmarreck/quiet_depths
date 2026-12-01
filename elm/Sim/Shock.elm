module Sim.Shock exposing (Shock, active, decay, decoder, impact, quiet, seconds)

{-| The remaining time for the boat's impact effect, in seconds.
-}

import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M


type Shock
    = Shock Float


quiet : Shock
quiet =
    Shock 0


impact : Shock
impact =
    Shock 2


seconds : Shock -> Float
seconds (Shock value) =
    value


active : Shock -> Bool
active (Shock value) =
    0 < value


fromSeconds : Float -> Maybe Shock
fromSeconds value =
    if M.isZero value then
        Just quiet

    else if 0 < value && F.savable value then
        Just (Shock value)

    else
        Nothing


decay : Float -> Shock -> Shock
decay dt (Shock value) =
    fromSeconds (value - dt) |> Maybe.withDefault quiet


decoder : D.Decoder Shock
decoder =
    D.float
        |> D.andThen
            (\value ->
                case fromSeconds value of
                    Just shock ->
                        D.succeed shock

                    Nothing ->
                        D.fail "invalid shock duration"
            )
