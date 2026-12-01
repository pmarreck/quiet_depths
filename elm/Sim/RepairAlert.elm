module Sim.RepairAlert exposing (seriousRepairs)

{-| Repair work serious enough to sound the boat's alert.
-}

import Sim.Boat as Boat
import Sim.Drone as Drone
import Sim.Equipment as Equipment
import Sim.PowerPlant as Plant
import Sim.World exposing (World)


needsMajorRepair : Float -> Float -> Bool
needsMajorRepair value limit =
    0 < value && value < 50 && value < limit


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
        || (0
                < s.repair
                && (0
                        < s.flood
                        || 4
                        < s.water
                        || needsMajorRepair s.hull s.repairLimits.hull
                        || List.any (\key -> needsMajorRepair (Boat.condition key s.systems) (Boat.condition key s.repairLimits)) Equipment.systems
                   )
           )
