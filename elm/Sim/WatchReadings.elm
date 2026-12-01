module Sim.WatchReadings exposing (encode)

{-| Detection wording and incoming torpedoes, computed once per worker reply.
-}

import Json.Encode as E
import Sim.SaveParts as SaveParts
import Sim.Ship exposing (Pursuit(..))
import Sim.Suspicion as Suspicion
import Sim.TorpedoWatch as TorpedoWatch
import Sim.World exposing (World)


encode : World -> E.Value
encode s =
    E.object
        [ ( "suspicion", E.string (Suspicion.suspicionLabelWith (\v -> v.tracking == Just Tracking) s.alert s.ships) )
        , ( "threats", E.list SaveParts.encodeTrack (TorpedoWatch.threats s.time s.torpedoTracks) )
        ]
