module Sim.GunTargets exposing (aimAt, encode)

{-| Targets sighted from the surfaced boat's deck-gun station.
-}

import Dict
import Json.Encode as E
import Sim.AircraftFlight as AircraftFlight
import Sim.AircraftPhase exposing (Phase(..))
import Sim.GunBallistics as Ballistics
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.VehicleStatus exposing (isSurfaced)
import Sim.Vessel exposing (Kind(..), Side(..))
import Sim.World exposing (World)


type alias Target =
    { id : String
    , name : String
    , aircraft : Bool
    , point : Ballistics.Target
    }


aimAt : Float -> String -> World -> Maybe Ballistics.Aim
aimAt opticalRange id s =
    candidates opticalRange s
        |> List.filter (\target -> target.id == id)
        |> List.head
        |> Maybe.andThen (\target -> Ballistics.aim (Ballistics.mount s) target.point)


encode : Float -> World -> E.Value
encode opticalRange s =
    E.list
        (\target ->
            let
                range : Float
                range =
                    Mechanics.distance s target.point
            in
            E.object
                [ ( "id", E.string target.id )
                , ( "name", E.string target.name )
                , ( "meters"
                  , E.float
                        (if target.aircraft then
                            target.point.altitude

                         else
                            range
                        )
                  )
                , ( "aircraft", E.bool target.aircraft )
                , ( "bearing", E.float (Mechanics.bearing s target.point) )
                , ( "range", E.float range )
                ]
        )
        (candidates opticalRange s)


candidates : Float -> World -> List Target
candidates opticalRange s =
    if isSurfaced s then
        let
            visible : { a | x : Float, y : Float, hull : Float } -> Bool
            visible actor =
                0 < actor.hull && Mechanics.distance s actor < M.min 2200 opticalRange

            known : Dict.Dict String String
            known =
                s.contacts
                    |> List.filter (\c -> c.identified == Just True)
                    |> List.filterMap (\c -> Maybe.map (Tuple.pair c.id) c.name)
                    |> Dict.fromList

            surface : List Target
            surface =
                s.ships
                    |> List.filter (\ship -> ship.kind /= Submarine && ship.side /= Just Friendly && visible ship)
                    |> List.map
                        (\ship ->
                            { id = ship.id
                            , name = Dict.get ship.id known |> Maybe.withDefault "Surface vessel"
                            , aircraft = False
                            , point = moving ship (ship.speed * 0.514444) 1
                            }
                        )

            aircraft : List Target
            aircraft =
                s.aircraft
                    |> List.filter (\plane -> plane.altitude > 0 && plane.phase /= Gone && visible plane)
                    |> List.map
                        (\plane ->
                            let
                                point : Ballistics.Target
                                point =
                                    moving plane plane.speed plane.altitude

                                vertical : Float
                                vertical =
                                    if s.airSupport.lastKnown /= Nothing || s.airSupport.convoySearch /= Nothing then
                                        AircraftFlight.verticalSpeed plane

                                    else
                                        0
                            in
                            { id = plane.id, name = plane.name, aircraft = True, point = { point | vz = vertical } }
                        )
        in
        surface ++ aircraft

    else
        []


moving : { a | x : Float, y : Float, heading : Float } -> Float -> Float -> Ballistics.Target
moving actor speed altitude =
    let
        heading : Float
        heading =
            Mechanics.rad actor.heading
    in
    { x = actor.x, y = actor.y, altitude = altitude, vx = sin heading * speed, vy = cos heading * speed, vz = 0 }
