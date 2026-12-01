module Sim.VehicleReadings exposing (droneStatus, encode)

{-| ROV eligibility and warnings, apart from renderer attachment geometry.
-}

import Json.Encode as E
import Sim.Drone as Drone
import Sim.VehicleStatus as Vehicle
import Sim.World exposing (World)


encode : World -> E.Value
encode s =
    Vehicle.droneStatus s
        { x = s.drone.x
        , y = s.drone.y
        , depth = s.drone.depth
        , mode = Drone.modeName s.drone.mode
        , mobility = Just s.drone.mobility
        }
        |> droneStatus


droneStatus : Vehicle.DroneStatus -> E.Value
droneStatus d =
    E.object
        [ ( "deployed", E.bool d.deployed )
        , ( "distance", E.float d.distance )
        , ( "returnSpeed", E.float d.returnSpeed )
        , ( "outrunning", E.bool d.outrunning )
        , ( "canRecover", E.bool d.canRecover )
        , ( "warning", E.string d.warning )
        ]
