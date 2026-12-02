module Sim.EquipmentReadings exposing (dronePartKeys, encode)

{-| Device output, condition captions and lens state for the page.
-}

import Json.Encode as E
import Sim.Boat as Boat
import Sim.Drone exposing (Drone)
import Sim.Equipment as Equipment
import Sim.World exposing (World)


label : Bool -> Float -> Float -> E.Value
label offline condition limit =
    E.string (Equipment.conditionLabel offline { condition = condition, limit = limit })


optic : Float -> E.Value
optic condition =
    E.object
        [ ( "condition", E.float condition )
        , ( "online", E.bool (0 < Equipment.operatingFraction condition) )
        ]


droneParts : List ( String, Drone -> E.Value )
droneParts =
    [ ( "hull", \d -> label False d.hull d.repairLimits.hull )
    , ( "mobility", \d -> label True d.mobility d.repairLimits.mobility )
    , ( "buoyancy", \d -> label True d.buoyancy d.repairLimits.buoyancy )
    , ( "camera", \d -> label True d.camera d.repairLimits.camera )
    ]


dronePartKeys : List String
dronePartKeys =
    List.map Tuple.first droneParts


encode : World -> E.Value
encode s =
    E.object
        [ ( "outputs"
          , E.object
                (List.map
                    (\key -> ( Equipment.systemKey key, E.float (Equipment.operatingFraction (Boat.condition key s.systems)) ))
                    [ Equipment.Sonar, Equipment.Tubes, Equipment.Periscope, Equipment.Deckgun ]
                )
          )
        , ( "hullLabel", label False s.hull s.repairLimits.hull )
        , ( "systemLabels"
          , E.object
                (List.map
                    (\key -> ( Equipment.systemKey key, label (key /= Equipment.Crew) (Boat.condition key s.systems) (Boat.condition key s.repairLimits) ))
                    Equipment.systems
                )
          )
        , ( "droneLabels"
          , E.object (List.map (\( key, caption ) -> ( key, caption s.drone )) droneParts)
          )
        , ( "optics", E.object [ ( "scope", optic s.systems.periscope ), ( "drone", optic s.drone.camera ) ] )
        ]
