module Sim.EquipmentReadings exposing (encode)

{-| Device output, condition captions and lens state for the page.
-}

import Json.Encode as E
import Sim.Boat as Boat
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
          , E.object
                [ ( "hull", label False s.drone.hull s.drone.repairLimits.hull )
                , ( "mobility", label True s.drone.mobility s.drone.repairLimits.mobility )
                , ( "buoyancy", label True s.drone.buoyancy s.drone.repairLimits.buoyancy )
                , ( "camera", label True s.drone.camera s.drone.repairLimits.camera )
                ]
          )
        , ( "optics", E.object [ ( "scope", optic s.systems.periscope ), ( "drone", optic s.drone.camera ) ] )
        ]
