module SceneCamera exposing (decoder)

{-| Camera paths and light targets. Native Three.js applies the local
bridge and gun mounts and the orientation of the orbit camera.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import RenderSurface
import RenderTerrain
import Sim.BoatSensors as Sensors
import Sim.Coast as Coast exposing (Coastline)
import Sim.HullDesign exposing (design)
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.RovFlight as Rov
import Sim.SurfaceMotion as Motion
import StationGeometry
import UiText exposing (wrapHeading)


type alias Rig =
    { distance : Float, pitch : Float, yaw : Float, focus : Maybe Motion.Point }


type alias Rover =
    { position : Motion.Point, heading : Float, verticalSpeed : Float, nosePitch : Maybe Float }


type alias Camera =
    { position : Point, orientation : Point, local : Bool, look : Maybe Point, fov : Float, lightTarget : Maybe Point, light : Float, lightRange : Float }


rovLight : Float
rovLight =
    1100


encodePoint : Point -> E.Value
encodePoint =
    E.list E.float << coordinates


encodeCamera : Camera -> E.Value
encodeCamera camera =
    E.object
        [ ( "position", encodePoint camera.position )
        , ( "local", E.bool camera.local )
        , ( "look", Maybe.map encodePoint camera.look |> Maybe.withDefault E.null )
        , ( "rotation", encodePoint camera.orientation )
        , ( "fov", E.float camera.fov )
        , ( "lightTarget", Maybe.map encodePoint camera.lightTarget |> Maybe.withDefault E.null )
        , ( "light", E.float camera.light )
        , ( "lightRange", E.float camera.lightRange )
        ]


rig : D.Decoder Rig
rig =
    D.map4 Rig
        (D.field "distance" D.float)
        (D.field "pitch" D.float)
        (D.field "yaw" D.float)
        (D.maybe (D.field "focus" RenderSurface.pointDecoder))


rover : D.Decoder Rover
rover =
    D.map4 Rover
        RenderSurface.pointDecoder
        (D.field "heading" D.float)
        (D.field "verticalSpeed" D.float)
        (D.maybe (D.field "nosePitch" D.float))


orbitCamera : Maybe Coastline -> Bool -> Float -> Motion.Point -> Rig -> E.Value
orbitCamera chart replay aspect vessel orbit =
    let
        focus : Motion.Point
        focus =
            Maybe.withDefault vessel orbit.focus

        offset : Float
        offset =
            orbit.distance * cos orbit.pitch

        x : Float
        x =
            focus.x + offset * sin orbit.yaw

        y : Float
        y =
            focus.y + offset * cos orbit.yaw

        elevation : Float
        elevation =
            M.max (-(Coast.chartDepth chart x y) + 1) (-focus.depth + orbit.distance * sin orbit.pitch)

        target : Maybe Point
        target =
            Just ( focus.x, -focus.depth, -focus.y )

        range : Float
        range =
            if replay then
                M.max 240 (orbit.distance * 3)

            else
                240
    in
    encodeCamera (Camera ( x, elevation, -y ) ( 0, 0, 0 ) False target (StationGeometry.orbitFov aspect) target (2.8 * orbit.distance ^ 2) range)


roverCamera : Rover -> E.Value
roverCamera vehicle =
    let
        { x, y, depth } =
            vehicle.position

        altitude : Float
        altitude =
            if depth < 0.5 then
                0.8

            else
                -depth

        yaw : Float
        yaw =
            rad vehicle.heading

        pitch : Float
        pitch =
            Rov.droneCameraPitch vehicle.verticalSpeed vehicle.nosePitch

        reach : Float
        reach =
            100 * cos pitch

        target : Point
        target =
            ( x + sin yaw * reach, altitude + 100 * sin pitch, -y - cos yaw * reach )
    in
    encodeCamera (Camera ( x, altitude, -y ) ( pitch, -(rad (wrapHeading vehicle.heading)), 0 ) False Nothing 65 (Just target) rovLight 240)


mountedCamera : Point -> Bool -> Float -> Float -> Float -> E.Value
mountedCamera position local fov yaw pitch =
    encodeCamera (Camera position ( pitch, -(rad yaw), 0 ) local Nothing fov Nothing rovLight 240)


scopeCamera : Float -> Motion.Pose -> Bool -> Maybe Float -> Float -> E.Value
scopeCamera zoom hull raised travel angle =
    let
        eye : Motion.Point
        eye =
            Sensors.scopePosition hull { scope = raised, scopeTravel = travel }
    in
    mountedCamera ( eye.x, -eye.depth, -eye.y ) False (38 / zoom) angle 0


decoder : D.Decoder E.Value
decoder =
    D.field "view" D.string
        |> D.andThen
            (\view ->
                case view of
                    "orbit" ->
                        orbitDecoder False

                    "replay" ->
                        orbitDecoder True

                    "drone" ->
                        D.map roverCamera (D.at [ "state", "drone" ] rover)

                    "tower" ->
                        D.map3
                            (\zoom yaw pitch -> mountedCamera ( 0, design.bridgeEye, design.bridgeZ ) True (65 / zoom) yaw pitch)
                            (D.field "zoom" D.float)
                            (D.at [ "state", "towerAngle" ] D.float)
                            (D.at [ "state", "towerPitch" ] D.float)

                    "gun" ->
                        D.map3
                            (\zoom yaw elevation -> mountedCamera ( 0, 6, -16 ) True (55 / zoom) yaw (rad elevation))
                            (D.field "zoom" D.float)
                            (D.at [ "state", "gun", "angle" ] D.float)
                            (D.at [ "state", "gun", "elevation" ] D.float)

                    _ ->
                        D.map5 scopeCamera
                            (D.field "zoom" D.float)
                            (D.field "hull" RenderSurface.poseDecoder)
                            (D.at [ "state", "scope" ] D.bool)
                            (D.maybe (D.at [ "state", "scopeTravel" ] D.float))
                            (D.at [ "state", "scopeAngle" ] D.float)
            )


orbitDecoder : Bool -> D.Decoder E.Value
orbitDecoder replay =
    D.map4 (\chart aspect vessel view -> orbitCamera chart replay aspect vessel view)
        RenderTerrain.chartDecoder
        (D.field "aspect" D.float)
        (D.field "hull" RenderSurface.pointDecoder)
        (D.field "orbit" rig)
