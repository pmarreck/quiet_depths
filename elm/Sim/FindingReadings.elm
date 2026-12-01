module Sim.FindingReadings exposing (encode, finding)

{-| The disciplinary stamp and explanation, outside the saved patrol.
-}

import Json.Encode as E
import Sim.PatrolReports as Reports
import Sim.Vessel as Vessel
import Sim.World exposing (World)


encode : World -> E.Value
encode s =
    Reports.disciplinaryFinding s.patrol.seed
        (List.map
            (\ship ->
                { name = ship.name
                , military = Maybe.withDefault False ship.military
                , side = Maybe.map Vessel.sideName ship.side
                , playerDamaged = Maybe.withDefault False ship.playerDamaged
                , neutralHitAt = ship.neutralHitAt
                }
            )
            s.ships
        )
        |> finding


finding : Maybe Reports.Finding -> E.Value
finding value =
    value
        |> Maybe.map (\f -> E.object [ ( "title", E.string f.title ), ( "angle", E.float f.angle ), ( "reason", E.string f.reason ) ])
        |> Maybe.withDefault E.null
