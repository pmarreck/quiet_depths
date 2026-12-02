module Sim.Difficulty exposing (Difficulty, Range, damageRange, decode, depthStealthRange, detectionRange, encode, limit, pingDetectionRange, pursuitRange)

{-| The patrol's difficulty settings. Reading them is lenient, as the
briefing and old saves require: a missing or malformed setting takes its
default, and a number outside its range is held to the nearest end.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Difficulty =
    { damage : Float
    , detection : Float
    , pingDetection : Float
    , showSuspicion : Bool
    , depthStealth : Float
    , pursuit : Float
    , airSupport : Bool
    , longPatrol : Bool
    , satellite : Bool
    , drone : Bool
    , omniscientChart : Bool
    , orbitCamera : Bool
    , instantReplay : Bool
    , enemyReplay : Bool
    , torpedoCam : Bool
    }


type alias Range =
    { id : String, minimum : Float, maximum : Float, step : Float, initial : Float }


damageRange : Range
damageRange =
    { id = "damage", minimum = -1, maximum = 1, step = 0.1, initial = 0 }


detectionRange : Range
detectionRange =
    { id = "detection", minimum = 0.4, maximum = 1.8, step = 0.1, initial = 1 }


pingDetectionRange : Range
pingDetectionRange =
    { id = "pingDetection", minimum = 0, maximum = 1, step = 0.05, initial = 0.9 }


depthStealthRange : Range
depthStealthRange =
    { id = "depthStealth", minimum = 0, maximum = 2, step = 0.1, initial = 1 }


pursuitRange : Range
pursuitRange =
    { id = "pursuit", minimum = 0.4, maximum = 2, step = 0.1, initial = 1 }


limit : Range -> Float -> Float
limit range value =
    if isNaN value || isInfinite value then
        range.initial

    else
        M.min range.maximum (M.max range.minimum value)


slider : Range -> D.Value -> Float
slider range stored =
    D.decodeValue (D.field range.id D.float) stored
        |> Result.map (limit range)
        |> Result.withDefault range.initial


switch : String -> Bool -> D.Value -> Bool
switch key initial stored =
    D.decodeValue (D.field key D.bool) stored |> Result.withDefault initial


{-| Reads any value; anything but an object reads as all defaults.
-}
decode : D.Value -> Difficulty
decode stored =
    { damage = slider damageRange stored
    , detection = slider detectionRange stored
    , pingDetection = slider pingDetectionRange stored
    , showSuspicion = switch "showSuspicion" True stored
    , depthStealth = slider depthStealthRange stored
    , pursuit = slider pursuitRange stored
    , airSupport = switch "airSupport" True stored
    , longPatrol = switch "longPatrol" False stored
    , satellite = switch "satellite" True stored
    , drone = switch "drone" True stored
    , omniscientChart = switch "omniscientChart" False stored
    , orbitCamera = switch "orbitCamera" True stored
    , instantReplay = switch "instantReplay" True stored
    , enemyReplay = switch "enemyReplay" False stored
    , torpedoCam = switch "torpedoCam" True stored
    }


encode : Difficulty -> E.Value
encode d =
    E.object
        [ ( "damage", E.float d.damage )
        , ( "detection", E.float d.detection )
        , ( "pingDetection", E.float d.pingDetection )
        , ( "showSuspicion", E.bool d.showSuspicion )
        , ( "depthStealth", E.float d.depthStealth )
        , ( "pursuit", E.float d.pursuit )
        , ( "airSupport", E.bool d.airSupport )
        , ( "longPatrol", E.bool d.longPatrol )
        , ( "satellite", E.bool d.satellite )
        , ( "drone", E.bool d.drone )
        , ( "omniscientChart", E.bool d.omniscientChart )
        , ( "orbitCamera", E.bool d.orbitCamera )
        , ( "instantReplay", E.bool d.instantReplay )
        , ( "enemyReplay", E.bool d.enemyReplay )
        , ( "torpedoCam", E.bool d.torpedoCam )
        ]
