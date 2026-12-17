module Sim.DroneLine exposing (constrain, part, sink)

{-| The last ten meters of payout load the reel. Stretch pulls the ROV
toward the boat. A fast outward run adds enough load to part the line
before the hard limit. The patrol's 100 m link still includes depth.
-}

import Sim.Drone exposing (Drone, Mode(..), Parted, Strand)
import Sim.DroneOrders as Orders exposing (Flying, setDrone)
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.RovFlight as Rov
import Sim.SurfaceMotion exposing (Point)
import Sim.Systems as Systems
import Sim.VehicleStatus as Vehicle


constrain : Float -> Drone -> Flying w -> Flying w
constrain dt moved s =
    let
        length : Float
        length =
            Mechanics.separation moved s
    in
    if length <= 90 then
        setDrone moved s

    else
        let
            previous : Float
            previous =
                Mechanics.separation s.drone
                    { x = s.x - sin (Mechanics.rad s.heading) * s.speed * 0.514444 * dt
                    , y = s.y - cos (Mechanics.rad s.heading) * s.speed * 0.514444 * dt
                    , depth = s.depth
                    }

            outward : Float
            outward =
                M.max 0 (Maybe.withDefault 0 (F.ratio (length - previous) dt))

            load : Float
            load =
                (length - 90) * (1 + 0.1 * outward)
        in
        if load > 10 then
            part (setDrone moved s)

        else
            let
                pull : Float
                pull =
                    Maybe.withDefault 0 (F.ratio (load * 0.24 * dt) length)
            in
            setDrone
                { moved
                    | x = moved.x + pull * (s.x - moved.x)
                    , y = moved.y + pull * (s.y - moved.y)
                    , depth = moved.depth + pull * (s.depth - moved.depth)
                }
                s


{-| The free end starts at the reel and never follows the boat again.
Cache the local bed at each node, and resample only when a taut segment
pulls it sideways.
-}
part : Flying w -> Flying w
part s =
    if s.drone.mode == Lost then
        s

    else
        let
            lost : Flying w
            lost =
                Orders.loseDrone "Tether parted under tension." s

            d : Drone
            d =
                lost.drone

            reel : Point
            reel =
                Vehicle.tetherAttachment (Systems.hullOf s)

            gland : Point
            gland =
                Rov.droneTetherAttachment d

            node : Int -> Strand
            node index =
                let
                    f : Float
                    f =
                        toFloat index * 0.0625

                    x : Float
                    x =
                        gland.x + (reel.x - gland.x) * f

                    y : Float
                    y =
                        gland.y + (reel.y - gland.y) * f

                    bed : Float
                    bed =
                        M.max 0 (Systems.bottom s x y - 0.05)
                in
                Strand x y (M.clamp 0 bed (gland.depth + (reel.depth - gland.depth) * f)) bed

            line : Parted
            line =
                { bed = M.max 0 (Systems.bottom s d.x d.y - 0.7)
                , age = 0
                , line = List.map node (List.range 1 16)
                , settled = False
                }
        in
        setDrone { d | parted = Just line } lost


{-| A detached cable sinks more slowly than the ROV. Each section can
trail by at most one sixteenth of the paid-out length in open water.
-}
fall : Flying w -> Float -> Point -> Strand -> Strand
fall s dt ahead node =
    let
        down : Strand
        down =
            { node | depth = M.min node.bed (node.depth + 0.72 * dt) }

        distance : Float
        distance =
            Mechanics.separation ahead down
    in
    if distance <= 6.25 then
        down

    else
        let
            f : Float
            f =
                Maybe.withDefault 1 (F.ratio 6.25 distance)

            x : Float
            x =
                ahead.x + f * (down.x - ahead.x)

            y : Float
            y =
                ahead.y + f * (down.y - ahead.y)

            bed : Float
            bed =
                M.max 0 (Systems.bottom s x y - 0.05)
        in
        Strand x y (M.min bed (ahead.depth + f * (down.depth - ahead.depth))) bed


sink : Float -> Flying w -> Flying w
sink dt s =
    case s.drone.parted of
        Nothing ->
            s

        Just p ->
            if p.settled then
                s

            else
                let
                    d : Drone
                    d =
                        s.drone

                    age : Float
                    age =
                        p.age + dt

                    depth : Float
                    depth =
                        M.min p.bed (d.depth + dt * M.min 1.1 (0.35 * age))

                    sunk : Drone
                    sunk =
                        if p.bed <= depth then
                            { d | depth = p.bed, verticalSpeed = 0, nosePitch = Just 0 }

                        else
                            { d | depth = depth, verticalSpeed = M.min 1.1 (0.35 * age), heading = M.remainder (d.heading + 7 * dt) 360, nosePitch = Just (24 * sin (age * 0.55)) }

                    advance : Strand -> ( Point, List Strand ) -> ( Point, List Strand )
                    advance node ( ahead, nodes ) =
                        let
                            next : Strand
                            next =
                                fall s dt ahead node
                        in
                        ( { x = next.x, y = next.y, depth = next.depth }, next :: nodes )

                    line : List Strand
                    line =
                        List.foldl advance ( Rov.droneTetherAttachment sunk, [] ) p.line |> Tuple.second |> List.reverse

                    settled : Bool
                    settled =
                        p.bed <= depth && List.all (\node -> node.bed <= node.depth) line
                in
                setDrone { sunk | parted = Just { p | age = age, line = line, settled = settled } } s
