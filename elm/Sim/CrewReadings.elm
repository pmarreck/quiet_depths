module Sim.CrewReadings exposing (encode)

{-| Crew alert eligibility, including the off-duty holiday watch.
-}

import Json.Encode as E
import Sim.MessWatch as MessWatch


encode : MessWatch.CrewWatch w b c t p a -> E.Value
encode s =
    let
        flags : MessWatch.Alerts
        flags =
            MessWatch.alertStates s
    in
    E.object
        [ ( "onAlert", E.bool flags.onAlert )
        , ( "offDutyAlert", E.bool flags.offDutyAlert )
        ]
