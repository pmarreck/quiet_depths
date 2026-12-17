module Sim.DroneReturn exposing (returnOrder)

{-| The drone's way home: hold clear of the hull, run in along the starboard
lane, rise to the hatch, then close on the recovery dock, steering for where
the turning boat will be.
-}

import Sim.Drone exposing (Drone)
import Sim.DroneCollisions exposing (Obstacle)
import Sim.DroneOrders exposing (Flying, dronePosition, setDrone)
import Sim.Equipment as Equipment
import Sim.Finite as F
import Sim.HullGeometry as Hull
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.SurfaceMotion exposing (Point, boatLocal, boatPoint)
import Sim.Systems as Systems
import Sim.VehicleStatus as VehicleStatus


{-| Project the actual collision capsule onto the chart, including the next
four seconds of travel along its course. Ignore distant ships before doing
the segment test. Recheck the corridor as the ship and the hatch move.
-}
crosses : Point -> Point -> Obstacle -> Bool
crosses start end object =
    let
        body : { x : Float, y : Float, depth : Float, heading : Float, pitch : Float, speed : Float }
        body =
            object.body

        travel : Float
        travel =
            body.speed * 0.514444 * 4

        axis : Float -> Point
        axis along =
            { x = body.x + along * sin (Mechanics.rad body.heading)
            , y = body.y + along * cos (Mechanics.rad body.heading)
            , depth = 0
            }
    in
    not object.own
        && Mechanics.distance start body
        < 140
        + object.half
        + object.radius
        + M.abs travel
        && (Hull.closestContact
                { a = { start | depth = 0 }, b = { end | depth = 0 }, r = 3 }
                { a = axis (M.min 0 travel - object.half), b = axis (M.max 0 travel + object.half), r = object.radius }
                body.heading
                /= Nothing
           )


{-| Find a depth clear of every hull on the approach. Choose the nearest
safe level on either side of a blockage, leaving room for the ROV to
brake vertically. The last few meters to the dock use the usual lane.
-}
passage : List Obstacle -> Flying w -> Point -> Maybe Float
passage bodies s goal =
    let
        start : Point
        start =
            dronePosition s.drone

        band : Obstacle -> ( Float, Float )
        band object =
            let
                extent : Float
                extent =
                    object.radius + 3 + object.half * M.abs (sin object.body.pitch)
            in
            ( object.body.depth - extent, object.body.depth + extent )

        bands : List ( Float, Float )
        bands =
            List.map band (List.filter (crosses start goal) bodies)

        blocked : ( Float, Float ) -> Bool
        blocked ( top, bottom ) =
            top < M.max start.depth goal.depth && M.min start.depth goal.depth < bottom

        floorDepth : Float
        floorDepth =
            M.min 280 (M.min (Systems.bottom s start.x start.y) (Systems.bottom s goal.x goal.y) - 2)

        clear : Float -> Bool
        clear depth =
            1
                <= depth
                && depth
                <= floorDepth
                && 8
                <= M.abs (depth - s.depth)
                && List.all (\( top, bottom ) -> depth <= top || bottom <= depth) bands

        levels : ( Float, Float ) -> List Float
        levels ( top, bottom ) =
            [ M.min top (s.depth - 8), M.max bottom (s.depth + 8) ]
    in
    if List.any blocked bands then
        List.concatMap levels bands
            |> List.filter clear
            |> List.sortBy (\depth -> M.abs (depth - start.depth))
            |> List.head

    else
        Nothing


returnOrder : List Obstacle -> Float -> Flying w -> Flying w
returnOrder bodies dt s =
    let
        hull : { x : Float, y : Float, heading : Float, depth : Float, pitch : Float, roll : Float }
        hull =
            Systems.hullOf s

        d : Drone
        d =
            s.drone

        local : { side : Float, forward : Float, down : Float }
        local =
            boatLocal hull (dronePosition d)

        clear : Float
        clear =
            d.returnClearance

        lane : Float
        lane =
            M.hypot2 (local.side - 14) local.forward

        stage : Int
        stage =
            [ ( 0, M.abs (local.down - clear) < 0.7 ), ( 1, lane < 3 && M.abs (local.down - clear) < 1 ), ( 2, lane < 3 && M.abs (local.down - 2.5) < 0.7 ) ]
                |> List.foldl
                    (\( from, ready ) current ->
                        if current == from && ready then
                            from + 1

                        else
                            current
                    )
                    d.returnStage

        direct : Point
        direct =
            case stage of
                0 ->
                    boatPoint hull { side = d.returnHoldSide, forward = d.returnHoldForward, down = clear }

                1 ->
                    boatPoint hull { side = 14, forward = 0, down = clear }

                2 ->
                    boatPoint hull { side = 14, forward = 0, down = 2.5 }

                _ ->
                    VehicleStatus.recoveryDock hull

        approach : Point
        approach =
            if stage < 1 then
                boatPoint hull { side = 14, forward = 0, down = clear }

            else
                direct

        detour : Maybe Float
        detour =
            passage bodies s approach

        goal : Point
        goal =
            case detour of
                Just depth ->
                    { approach | depth = depth }

                Nothing ->
                    direct

        a : Float
        a =
            Mechanics.rad s.heading

        turnRate : Float
        turnRate =
            1.7 * (0.25 + 0.75 * M.min 1 (Maybe.withDefault 0 (F.ratio (M.abs s.speed) 4))) * Equipment.operatingFraction s.systems.rudder

        omega : Float
        omega =
            F.ratio (Mechanics.delta s.targetHeading s.heading) (M.max dt 0.001)
                |> Maybe.withDefault 0
                |> M.clamp (negate turnRate) turnRate
                |> Mechanics.rad

        vx : Float
        vx =
            sin a * s.speed * 0.514444 + omega * (goal.y - s.y)

        vy : Float
        vy =
            cos a * s.speed * 0.514444 - omega * (goal.x - s.x)

        requestX : Float
        requestX =
            vx + (goal.x - d.x) * 0.35 - (sin (Mechanics.rad d.heading) * d.speed * 0.514444 - vx) * 0.6

        requestY : Float
        requestY =
            vy + (goal.y - d.y) * 0.35 - (cos (Mechanics.rad d.heading) * d.speed * 0.514444 - vy) * 0.6

        magnitude : Float
        magnitude =
            M.hypot2 requestX requestY

        targetHeading : Float
        targetHeading =
            if magnitude > 0.02 then
                Mechanics.bearingFrom requestX requestY

            else
                d.targetHeading
    in
    setDrone
        { d
            | returnStage =
                if detour /= Nothing then
                    -- Brake in the outboard lane after a crossing, even
                    -- when the initial recall pointed straight at the hatch.
                    1

                else
                    stage
            , targetDepth = M.clamp 0 280 goal.depth
            , targetHeading = targetHeading
            , targetSpeed =
                if detour /= Nothing && M.abs (goal.depth - d.depth) > 1 then
                    0

                else
                    let
                        alignment : Float
                        alignment =
                            M.max 0 (cos (Mechanics.rad (Mechanics.delta targetHeading d.heading)))
                    in
                    M.min (VehicleStatus.droneReturnSpeed (Just d.mobility)) (Maybe.withDefault 0 (F.ratio magnitude 0.514444)) * alignment * alignment
        }
        s
