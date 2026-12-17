module Sim.PatrolTime exposing (crossing, uncompressed)

{-| Patrol time moves faster than the watcher's clock at high time rates.
Keep the order of operations when a caller scales an interval before
removing time compression.
-}

import Sim.Finite as F
import Sim.Math as M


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
            Just ( start, end ) ->
                let
                    beat : Int
                    beat =
                        floor end
                in
                if floor start < beat then
                    Just beat

                else
                    Nothing

            Nothing ->
                Nothing
