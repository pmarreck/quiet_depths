module Sim.CivilianTraffic exposing (course, peacetime, spawn)

import PatrolMission exposing (CrewWatch(..), EncounterOrders(..), Mission(..))
import Sim.Coast as Coast exposing (Coastline)
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.Sailing as Sailing
import Sim.Ship as Ship exposing (Ship)
import Sim.SurfaceMotion exposing (hash01)
import Sim.Vessel as Vessel exposing (Civilian(..), Kind(..), SurfaceShip(..))


type alias Route =
    { kind : Civilian, name : String, frequency : Float, stormAvoidance : Float, cruise : Float, distance : Float }


routes : List Route
routes =
    [ Route Tanker "M/T Northstar" 1 0.11 13 1920
    , Route Sailboat "Albatross" 0.96 0.68 6 1190
    , Route Motorboat "Marlark" 0.88 0.78 18 1640
    , Route Speedboat "Silver Streak" 0.25 0.94 43.4 2330
    ]


peacetime : Mission -> Bool
peacetime mission =
    let
        briefing : PatrolMission.Briefing
        briefing =
            PatrolMission.briefing mission
    in
    briefing.crewWatch /= ActionStations && briefing.encounterOrders /= Engage


spawn :
    { watch : Int, storm : Float, sonarClearance : Float }
    -> { s | x : Float, y : Float, chart : Maybe Coastline, mission : Mission, patrol : { p | seed : Float }, ships : List Ship }
    -> List Ship
spawn conditions world =
    let
        traffic : Float
        traffic =
            if world.mission == Honeypot then
                0

            else if peacetime world.mission then
                1

            else
                0.08

        candidate : Int -> Route -> Maybe Ship
        candidate index route =
            let
                roll : Int -> Float
                roll salt =
                    hash01 world.patrol.seed (toFloat (126000 + (conditions.watch + 1) * 93 + index * 11 + salt))
            in
            if roll 0 < route.frequency * traffic * (1 - route.stormAvoidance * conditions.storm) then
                place world conditions.watch index { route | distance = route.distance + conditions.sonarClearance } (roll 1 * 360) (roll 2)

            else
                Nothing
    in
    List.indexedMap candidate routes |> List.filterMap identity


place :
    { s | x : Float, y : Float, chart : Maybe Coastline, ships : List Ship }
    -> Int
    -> Int
    -> Route
    -> Float
    -> Float
    -> Maybe Ship
place world watch index route start variant =
    let
        dimensions : Vessel.CivilianSize
        dimensions =
            Vessel.civilianSize route.kind

        passage : Int -> Maybe Ship
        passage attempt =
            let
                bearing : Float
                bearing =
                    start + toFloat attempt * 45

                ( x, y ) =
                    Mechanics.project world.x world.y bearing route.distance 1

                heading : Float
                heading =
                    M.remainder (bearing + 110 + variant * 54) 360

                clear : Float -> Bool
                clear distance =
                    let
                        ( px, py ) =
                            Mechanics.project x y heading distance 1
                    in
                    dimensions.draft + 5 < Coast.chartDepth world.chart px py
            in
            if List.all clear [ -180, 0, 250, 650 ] && List.all (\ship -> 290 < Mechanics.distance ship { x = x, y = y }) world.ships then
                let
                    hull : Ship
                    hull =
                        Ship.fresh
                            { id = "civilian-" ++ String.fromInt (watch + 1) ++ "-" ++ String.fromInt index
                            , name = route.name
                            , kind = Surface (Civilian route.kind)
                            , x = x
                            , y = y
                            , heading = heading
                            , speed = route.cruise
                            }
                in
                Just
                    { hull
                        | military = Just False
                        , lights = Just True
                        , patrolSpeed = Just route.cruise
                    }

            else
                Nothing
    in
    List.range 0 7 |> List.filterMap passage |> List.head


course : Maybe Coastline -> { a | storm : Float, wind : Float } -> Float -> Civilian -> Ship -> Ship
course chart sea dt civilian ship =
    if civilian == Sailboat then
        Sailing.sail chart sea.wind dt ship

    else
        motorCourse chart sea.storm dt civilian ship


motorCourse : Maybe Coastline -> Float -> Float -> Civilian -> Ship -> Ship
motorCourse chart storm dt civilian ship =
    let
        reduction : Float
        reduction =
            case civilian of
                Tanker ->
                    0.18

                Sailboat ->
                    0

                Motorboat ->
                    0.47

                Speedboat ->
                    0.72

        speed : Float
        speed =
            F.endFade (Maybe.withDefault ship.speed ship.patrolSpeed * (1 - reduction * storm))

        ( aheadX, aheadY ) =
            Mechanics.project ship.x ship.y ship.heading (140 + speed * 4) 1

        dimensions : Vessel.CivilianSize
        dimensions =
            Vessel.civilianSize civilian
    in
    if Coast.chartDepth chart aheadX aheadY < dimensions.draft + 7 then
        { ship | speed = F.endFade (speed * 0.72), heading = M.remainder (ship.heading + 5 * dt) 360 }

    else
        { ship | speed = speed }
