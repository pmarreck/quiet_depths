module Sim.Electrical exposing (Fix, Supply, Watch, criticalReserve, online, transition, whenOnline)

{-| The boat's electrical bus and the last position it could display. A
tripped bus must be repaired before either source can feed the boat.
-}

import Sim.Mechanics as Mechanics exposing (LogEntry, LogKind(..))
import Sim.PatrolTime as PatrolTime
import Sim.PowerPlant as Plant
import Sim.Stored as Stored


type alias Fix =
    { x : Float, y : Float, time : Float }


type alias Supply w parts =
    Plant.Plant { w | electricalFault : Maybe Float } parts


source : Supply w parts -> Bool
source s =
    Plant.generatorOutput s > 0 || Plant.batteryOutput s > 0


online : Supply w parts -> Bool
online s =
    s.electricalFault == Nothing && source s


criticalReserve : Supply w parts -> Bool
criticalReserve s =
    online s && s.battery <= 5


whenOnline : (Supply w parts -> Supply w parts) -> Supply w parts -> Supply w parts
whenOnline work s =
    if online s then
        work s

    else
        s


type alias Watch w parts =
    Supply
        { w
            | time : Float
            , heading : Float
            , targetHeading : Float
            , targetSpeed : Float
            , route : Maybe { x : Float, y : Float, radius : Maybe Float }
            , scopeSteerBearing : Maybe (Stored.Value Stored.Signed)
            , blackoutFix : Maybe Fix
            , unpoweredSince : Maybe PatrolTime.Instant
            , events : List LogEntry
        }
        parts


{-| Keep the last powered plot across the blackout. Drop the route and
throttle orders so restored power leaves the boat stopped.
-}
transition : { old | x : Float, y : Float, time : Float } -> Watch w parts -> Watch w parts
transition before s =
    if online s then
        case s.blackoutFix of
            Just _ ->
                Mechanics.log "Power restored. The lights are back." Success { s | blackoutFix = Nothing, unpoweredSince = Nothing }

            Nothing ->
                s

    else if s.blackoutFix == Nothing then
        { s
            | blackoutFix = Just { x = before.x, y = before.y, time = before.time }
            , unpoweredSince = PatrolTime.at (Maybe.withDefault s.time (Maybe.map PatrolTime.timestamp s.unpoweredSince))
            , targetSpeed = 0
            , targetHeading = s.heading
            , route = Nothing
            , scopeSteerBearing = Nothing
        }

    else
        s
