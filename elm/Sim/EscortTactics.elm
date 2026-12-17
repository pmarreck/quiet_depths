module Sim.EscortTactics exposing (Charge, Sortie, dropCharge, isResupplying, order, resupply)

import Sim.Debrief as Debrief
import Sim.Finite as F
import Sim.Greybank as Greybank exposing (Point)
import Sim.HunterReports as Reports exposing (Track)
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.Ship exposing (Ship, depthChargeCapacity)
import Sim.Systems as Systems
import Sim.Vessel exposing (Kind(..), SurfaceShip(..))


type alias Charge =
    { x : Float, y : Float, depth : Float, delay : Float }


type alias Sortie s =
    { s | time : Float, rng : Int, debrief : List Debrief.Entry }


order : Float -> Float -> Track -> Ship -> Ship
order dt time track ship =
    if track.depth <= 2 || track.reason == Just "surfaced hull" then
        let
            ramming : Bool
            ramming =
                track.reason == Just "surfaced hull" && track.age <= 4

            course : Float
            course =
                case ship.report of
                    Just report ->
                        if ramming then
                            Mechanics.bearing ship (Reports.projectedReport time (F.ratio (Mechanics.distance ship track) 12 |> Maybe.map (M.min 22) |> Maybe.withDefault 0) report)

                        else
                            Mechanics.bearing ship track

                    Nothing ->
                        Mechanics.bearing ship track
        in
        steer dt
            course
            (if ramming then
                M.clamp 6 24 (28 - M.abs (Mechanics.delta course ship.heading) * 0.32)

             else
                15
            )
            ship

    else
        let
            center : Point
            center =
                searchCenter track ship

            range : Float
            range =
                Mechanics.distance ship center

            tangent : Float
            tangent =
                M.clamp 0 112 (90 + (175 - range) * 0.56)
        in
        steer dt (Mechanics.bearing ship center - tangent) 15 ship


searchCenter : Track -> Ship -> Point
searchCenter track ship =
    case ship.report of
        Just report ->
            let
                fix : Track
                fix =
                    Reports.projectedReport (report.time + M.min 10 track.age) 3 report
            in
            { x = fix.x, y = fix.y }

        Nothing ->
            { x = track.x, y = track.y }


dropCharge :
    Float
    -> (Charge -> Sortie s -> Sortie s)
    -> Track
    -> Ship
    -> Sortie s
    -> ( Ship, Sortie s )
dropCharge dt launch track ship s =
    let
        remaining : Int
        remaining =
            Maybe.withDefault depthChargeCapacity ship.depthCharges

        timed : Ship
        timed =
            { ship | attack = M.max 0 (ship.attack - dt) }

        range : Float
        range =
            Mechanics.distance ship (searchCenter track ship)
    in
    if remaining <= 0 || ship.alert <= 55 || 0 < timed.attack || track.depth <= 2 || 220 < range then
        ( timed, s )

    else
        let
            ( draw, drawn ) =
                Systems.draw s

            fuse : Float
            fuse =
                M.clamp 8 220 (track.depth + (draw - 0.5) * (10 + track.age * 0.35))

            ( x, y ) =
                Mechanics.project ship.x ship.y ship.heading -28 1
        in
        ( { timed | depthCharges = Just (remaining - 1), attack = 16, lastAttackAt = Just s.time }
        , launch { x = x, y = y, depth = fuse, delay = F.ratio fuse 4.5 |> Maybe.map (M.max 4) |> Maybe.withDefault 4 } drawn
            |> Systems.addDebrief (ship.name ++ " dropped a depth charge.")
        )


isResupplying : Ship -> Bool
isResupplying ship =
    ship.kind == Surface Escort && (ship.escortResupply /= Nothing || ship.depthCharges == Just 0)


resupply :
    Float
    -> Ship
    -> { s | time : Float, debrief : List Debrief.Entry }
    -> ( Ship, { s | time : Float, debrief : List Debrief.Entry } )
resupply dt ship s =
    case ship.escortResupply of
        Nothing ->
            ( route dt
                Greybank.navalBase
                { ship
                    | escortResupply = Just { x = ship.x, y = ship.y, heading = ship.heading, speed = Maybe.withDefault ship.speed ship.patrolSpeed, readyAt = Nothing }
                    , alert = 0
                    , tracking = Nothing
                    , report = Nothing
                    , clue = Nothing
                    , parley = Nothing
                    , patrolSpeed = Nothing
                }
            , Systems.addDebrief (ship.name ++ " broke off to rearm at Greybank Naval Base.") s
            )

        Just sailBack ->
            if ship.depthCharges == Just 0 then
                case sailBack.readyAt of
                    Just ready ->
                        if s.time < ready then
                            ( { ship | speed = 0 }, s )

                        else
                            ( { ship | depthCharges = Just depthChargeCapacity, attack = 0, escortResupply = Just { sailBack | readyAt = Nothing } }
                            , Systems.addDebrief (ship.name ++ " rearmed at Greybank and returned to patrol.") s
                            )

                    Nothing ->
                        if Mechanics.distance ship Greybank.navalBase <= 32 then
                            ( { ship | speed = 0, escortResupply = Just { sailBack | readyAt = Just (s.time + 30) } }, s )

                        else
                            ( route dt Greybank.navalBase ship, s )

            else
                let
                    destination : Point
                    destination =
                        { x = sailBack.x, y = sailBack.y }
                in
                if Mechanics.distance ship destination <= 80 then
                    ( { ship | escortResupply = Nothing, heading = sailBack.heading, speed = sailBack.speed }, s )

                else
                    ( route dt destination ship, s )


route : Float -> Point -> Ship -> Ship
route dt destination ship =
    let
        dx : Float
        dx =
            destination.x - ship.x

        dy : Float
        dy =
            destination.y - ship.y

        island : Point
        island =
            Greybank.island

        fraction : Float
        fraction =
            F.ratio ((island.x - ship.x) * dx + (island.y - ship.y) * dy) (M.max 1 (dx * dx + dy * dy)) |> Maybe.map (M.clamp 0 1) |> Maybe.withDefault 0

        closest : Point
        closest =
            { x = ship.x + dx * fraction, y = ship.y + dy * fraction }

        aim : Point
        aim =
            if 1275 <= Mechanics.distance island closest then
                destination

            else
                let
                    radial : Float
                    radial =
                        Mechanics.bearing island ship

                    offset : Float
                    offset =
                        if Mechanics.delta (Mechanics.bearing island destination) radial < 0 then
                            -28

                        else
                            28

                    ( x, y ) =
                        Mechanics.project island.x island.y (radial + offset) 1550 1
                in
                { x = x, y = y }
    in
    steer dt (Mechanics.bearing ship aim) 20 ship


steer : Float -> Float -> Float -> Ship -> Ship
steer dt course speed ship =
    { ship
        | heading = M.remainder (ship.heading + M.clamp (negate dt * 4.5) (dt * 4.5) (Mechanics.delta course ship.heading) + 360) 360
        , speed = speed
    }
