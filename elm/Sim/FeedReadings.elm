module Sim.FeedReadings exposing (Availability, Config, availability, encode, encodeAvailability)

{-| Which camera feeds the operator can currently use.
-}

import Json.Encode as E
import Sim.Drone as Drone
import Sim.Electrical as Electrical
import Sim.Equipment as Equipment
import Sim.VehicleStatus as Vehicle
import Sim.World exposing (World)


type alias Config =
    { depth : Float
    , scope : Bool
    , periscope : Float
    , droneMode : String
    , droneCamera : Float
    , orbit : Bool
    }


type alias Availability =
    { orbit : Bool, scope : Bool, tower : Bool, gun : Bool, drone : Bool }


availability : Config -> Availability
availability c =
    let
        surfaced : Bool
        surfaced =
            Vehicle.isSurfaced { depth = c.depth }
    in
    { orbit = c.orbit
    , scope = c.scope && c.depth <= 15 && 0 < Equipment.operatingFraction c.periscope
    , tower = surfaced
    , gun = surfaced
    , drone = List.member c.droneMode [ "remote", "return" ] && 0 < Equipment.operatingFraction c.droneCamera
    }


encode : World -> E.Value
encode s =
    let
        feeds : Availability
        feeds =
            availability
                { depth = s.depth
                , scope = s.scope
                , periscope = s.systems.periscope
                , droneMode = Drone.modeName s.drone.mode
                , droneCamera = s.drone.camera
                , orbit = (s.difficulty |> Maybe.andThen .orbitCamera) == Just True
                }
    in
    if Electrical.online s then
        encodeAvailability feeds

    else
        encodeAvailability { feeds | gun = False, drone = False }


encodeAvailability : Availability -> E.Value
encodeAvailability feeds =
    E.object
        [ ( "orbit", E.bool feeds.orbit )
        , ( "scope", E.bool feeds.scope )
        , ( "tower", E.bool feeds.tower )
        , ( "gun", E.bool feeds.gun )
        , ( "drone", E.bool feeds.drone )
        ]
