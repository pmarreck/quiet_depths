module Sim.PatrolOrders exposing (Orders, Reading, apply, decoder, encodeFields, fields)

{-| The patrol fields the page writes itself between commands: the helm and
the drone's, silent running, the engine and its diesel routing, the route,
the scope, the tower, the gun's aim, the torpedo run setting, the imagers,
damage control, the photo cooldown, the count of archived reconnaissance
packets, the day the crew last wished the boat a happy new year, and the
patrol's id, which the page assigns when a patrol starts. The page keeps writing them on its mirror of the world, as it did
on the TypeScript world; each command brings them, and the world takes them
before acting. Everything else in the world only the simulation changes.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Cooldown as Cooldown
import Sim.Drone exposing (Drone)
import Sim.Electrical as Electrical
import Sim.PowerPlant as Plant exposing (DieselMode, EngineMode)
import Sim.SaveCodec exposing (andMap, optional)
import Sim.SonarTransmitters as SonarTransmitters exposing (Transmitters)
import Sim.Stored as Stored
import Sim.World exposing (World)
import Sim.WorldDecoder as WorldDecoder


type alias Reading =
    Stored.Value Stored.Signed


reading : D.Decoder Reading
reading =
    Stored.decode Stored.signed


type alias Orders =
    { targetSpeed : Reading
    , targetDepth : Reading
    , targetHeading : Reading
    , silent : Bool
    , engine : EngineMode
    , dieselMode : DieselMode
    , route : Maybe { x : Reading, y : Reading, radius : Maybe Reading }
    , scopeAngle : Reading
    , scopeSteerBearing : Maybe Reading
    , towerAngle : Reading
    , towerPitch : Reading
    , gun : { angle : Reading, elevation : Reading }
    , runSetting : Reading
    , imagers : Transmitters
    , repair : Reading
    , photoCooldown : Cooldown.Cooldown
    , reconArchivedSequence : Stored.Value Stored.Count
    , newYearWatch : Maybe (Stored.Value Stored.Count)
    , patrolId : Maybe String
    , drone : { targetSpeed : Reading, targetDepth : Reading, targetHeading : Reading, nosePitch : Maybe Reading }
    }


{-| The order fields by name, top-level and within the gun and the drone, as
the page's adapter sends them.
-}
fields : { boat : List String, gun : List String, drone : List String }
fields =
    { boat =
        [ "targetSpeed", "targetDepth", "targetHeading", "silent", "engine", "dieselMode", "route", "scopeAngle", "scopeSteerBearing", "towerAngle", "towerPitch", "runSetting", "imagers", "repair", "photoCooldown", "reconArchivedSequence", "newYearWatch", "patrolId" ]
    , gun = [ "angle", "elevation" ]
    , drone = [ "targetSpeed", "targetDepth", "targetHeading", "nosePitch" ]
    }


named : (a -> String) -> List a -> D.Decoder a
named name values =
    D.string
        |> D.andThen
            (\given ->
                case List.filter (\v -> name v == given) values of
                    v :: _ ->
                        D.succeed v

                    [] ->
                        D.fail ("not one of the expected names: " ++ given)
            )


{-| A field JavaScript reads as null when it is absent.
-}
nullable : String -> D.Decoder a -> D.Decoder (Maybe a)
nullable key value =
    optional key (D.nullable value) |> D.map (Maybe.andThen identity)


{-| The orders as the mirror holds them, in the save's shape; the route, the
scope's steering bearing and the drone's nose pitch may be absent, as
JavaScript reads an undefined one as none.
-}
decoder : D.Decoder Orders
decoder =
    D.succeed Orders
        |> andMap (D.field "targetSpeed" reading)
        |> andMap (D.field "targetDepth" reading)
        |> andMap (D.field "targetHeading" reading)
        |> andMap (D.field "silent" D.bool)
        |> andMap (D.field "engine" (named WorldDecoder.engineName [ Plant.Diesel, Plant.Electric ]))
        |> andMap (D.field "dieselMode" (named WorldDecoder.dieselModeName [ Plant.Charge, Plant.Drive, Plant.Assist ]))
        |> andMap (nullable "route" (WorldDecoder.route reading))
        |> andMap (D.field "scopeAngle" reading)
        |> andMap (nullable "scopeSteerBearing" reading)
        |> andMap (D.field "towerAngle" reading)
        |> andMap (D.field "towerPitch" reading)
        |> andMap (D.field "gun" (D.map2 (\angle elevation -> { angle = angle, elevation = elevation }) (D.field "angle" reading) (D.field "elevation" reading)))
        |> andMap (D.field "runSetting" reading)
        |> andMap (D.field "imagers" SonarTransmitters.decoder)
        |> andMap (D.field "repair" reading)
        |> andMap (D.field "photoCooldown" Cooldown.decoder)
        |> andMap (D.field "reconArchivedSequence" (Stored.decode Stored.count))
        |> andMap (optional "newYearWatch" (Stored.decode Stored.count))
        |> andMap (optional "patrolId" D.string)
        |> andMap
            (D.field "drone"
                (D.map4 (\speed depth heading pitch -> { targetSpeed = speed, targetDepth = depth, targetHeading = heading, nosePitch = pitch })
                    (D.field "targetSpeed" reading)
                    (D.field "targetDepth" reading)
                    (D.field "targetHeading" reading)
                    (nullable "nosePitch" reading)
                )
            )


{-| The world with the page's orders in place.
-}
apply : Orders -> World -> World
apply o s =
    if Electrical.online s then
        applyPowered o s

    else
        { s
            | scopeAngle = o.scopeAngle
            , towerAngle = o.towerAngle
            , towerPitch = o.towerPitch
            , patrolId = o.patrolId
        }


encodeFields : E.Value
encodeFields =
    E.object
        [ ( "boat", E.list E.string fields.boat )
        , ( "gun", E.list E.string fields.gun )
        , ( "drone", E.list E.string fields.drone )
        ]


applyPowered : Orders -> World -> World
applyPowered o s =
    let
        gun : { ammo : Float, cooldown : Cooldown.Cooldown, shots : Float, angle : Float, elevation : Float }
        gun =
            s.gun

        drone : Drone
        drone =
            s.drone
    in
    { s
        | targetSpeed = Stored.read o.targetSpeed
        , targetDepth = Stored.read o.targetDepth
        , targetHeading = Stored.read o.targetHeading
        , silent = o.silent
        , engine = o.engine
        , dieselMode = o.dieselMode
        , route = Maybe.map (\p -> { x = Stored.read p.x, y = Stored.read p.y, radius = Maybe.map Stored.read p.radius }) o.route
        , scopeAngle = o.scopeAngle
        , scopeSteerBearing = o.scopeSteerBearing
        , towerAngle = o.towerAngle
        , towerPitch = o.towerPitch
        , gun = { gun | angle = Stored.read o.gun.angle, elevation = Stored.read o.gun.elevation }
        , runSetting = Stored.read o.runSetting
        , imagers = o.imagers
        , repair = Stored.read o.repair
        , photoCooldown = o.photoCooldown
        , reconArchivedSequence = o.reconArchivedSequence
        , newYearWatch = o.newYearWatch
        , patrolId = o.patrolId
        , drone = { drone | targetSpeed = Stored.read o.drone.targetSpeed, targetDepth = Stored.read o.drone.targetDepth, targetHeading = Stored.read o.drone.targetHeading, nosePitch = Maybe.map Stored.read o.drone.nosePitch }
    }
