module Sim.Extraction exposing (fromWorld)

{-| The extraction rules' view of a world. The rescue count is stored as an
Int in the world and read as a Float by the shared extraction rules.
-}

import Sim.EarlyEnd as EarlyEnd
import Sim.World exposing (World)


fromWorld : World -> EarlyEnd.Extraction {} {} String {}
fromWorld s =
    { x = s.x
    , y = s.y
    , mission = s.mission
    , status = s.status
    , phase = s.phase
    , depth = s.depth
    , time = s.time
    , home = s.home
    , patrol = { photoGoal = s.patrol.photoGoal, trackGoal = s.patrol.trackGoal }
    , photos = s.photos
    , trackTime = s.trackTime
    , ships = s.ships
    , operation = Maybe.map (\o -> { rescued = toFloat o.rescued, scan = o.scan, photoAngles = o.photoAngles }) s.operation
    , events = s.events
    , debrief = s.debrief
    }
