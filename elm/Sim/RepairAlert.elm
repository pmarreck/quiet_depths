module Sim.RepairAlert exposing (seriousRepairs)

{-| Conditions that keep the boat's repair alert active.
-}

import Sim.Boat as Boat
import Sim.Drone as Drone
import Sim.Equipment as Equipment
import Sim.PowerPlant as Plant
import Sim.World exposing (World)


needsMajorRepair : Float -> Float -> Bool
needsMajorRepair value limit =
    value < 50 && needsRepair value limit


needsRepair : Float -> Float -> Bool
needsRepair value limit =
    0 < value && value < limit


seriousRepairs : World -> Bool
seriousRepairs s =
    let
        d : Drone.Drone
        d =
            s.drone

        powered : Bool
        powered =
            (1 < s.battery && 0 < Plant.batteryOutput s) || 0 < Plant.generatorOutput s

        droneWork : Bool
        droneWork =
            d.mode
                == Drone.Stowed
                && powered
                && 0
                < s.systems.crew
                && List.any (\( value, limit ) -> needsMajorRepair value limit)
                    [ ( d.hull, d.repairLimits.hull )
                    , ( d.mobility, d.repairLimits.mobility )
                    , ( d.buoyancy, d.repairLimits.buoyancy )
                    , ( d.camera, d.repairLimits.camera )
                    ]
    in
    0
        < s.fuelFire
        || droneWork
        || 0
        < s.flood
        || 4
        < s.water
        || needsRepair s.hull s.repairLimits.hull
        || List.any (\key -> needsRepair (Boat.condition key s.systems) (Boat.condition key s.repairLimits)) Equipment.systems
