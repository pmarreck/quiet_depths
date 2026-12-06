module RescuePresentation exposing (decoder)

{-| The casualty's pose and the rescue crew's visible trips during an
operation. The scene applies the given positions and look targets.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import PatrolCriteria
import Sim.Foundering as Foundering
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SaveCodec exposing (optional)
import Sim.SurfaceMotion as Motion
import Sim.Vessel as Vessel exposing (SurfaceShip(..))
import Sim.VesselSea as VesselSea


type alias Position =
    { x : Float, y : Float, depth : Float }


type alias Site =
    { position : Position, kind : String, heading : Float }


type alias Operation =
    { active : Bool, assessment : Float, remaining : Float, boarding : Float, launchPassengers : Maybe Int }


type alias Patrol =
    { boat : Position, site : Maybe Site, operation : Maybe Operation, mission : String, time : Float }


encodePoint : Point -> E.Value
encodePoint =
    E.list E.float << coordinates


position : D.Decoder Position
position =
    D.map3 Position (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)


site : D.Decoder Site
site =
    D.map3 Site position (D.field "kind" D.string) (D.field "heading" D.float)


operation : D.Decoder Operation
operation =
    D.map5 Operation
        (D.field "active" D.bool)
        (D.field "assessment" D.float)
        (D.field "remaining" D.float)
        (D.field "boarding" D.float)
        (optional "launchPassengers" D.int)


patrol : D.Decoder Patrol
patrol =
    D.map5 Patrol
        position
        (D.maybe (D.field "site" site))
        (D.maybe (D.field "operation" operation))
        (D.field "mission" D.string)
        (D.field "time" D.float)


decoder : D.Decoder E.Value
decoder =
    D.map2 frame (D.field "state" patrol) (D.field "sea" Motion.seaDecoder)


type alias Trip =
    { phase : Float, progress : Float }


trip : Float -> Float -> Trip
trip assessment offset =
    tripFraction (M.remainder (assessment + offset) 18 / 18)


tripFraction : Float -> Trip
tripFraction phase =
    Trip phase
        (if phase < 0.5 then
            phase * 2

         else
            2 - phase * 2
        )


diver : Patrol -> Site -> Operation -> Float -> E.Value
diver world target rescue index =
    let
        { phase, progress } =
            trip rescue.assessment (index * 3)

        a : Position
        a =
            world.boat

        b : Position
        b =
            target.position

        low : Float
        low =
            -a.depth - 5.8

        high : Float
        high =
            -b.depth + 2
    in
    E.object
        [ ( "position"
          , encodePoint
                ( a.x + (b.x - a.x) * progress
                , low + (high - low) * progress - sin (progress * pi) * 2
                , -a.y + (-b.y - -a.y) * progress
                )
          )
        , ( "look"
          , encodePoint
                (if phase < 0.5 then
                    ( b.x, high, -b.y )

                 else
                    ( a.x, low, -a.y )
                )
          )
        , ( "passenger", E.bool (phase > 0.5 && rescue.remaining > 0) )
        , ( "legs", E.list (\j -> E.float (sin (world.time * 5 + j * pi + index) * 0.35)) [ 0, 1 ] )
        ]


launch : Patrol -> Site -> Operation -> Motion.Sea a -> E.Value
launch world target rescue sea =
    let
        { phase, progress } =
            tripFraction (M.clamp 0 1 (rescue.boarding / PatrolCriteria.surfaceRescue.transferSeconds))

        a : Position
        a =
            world.boat

        b : Position
        b =
            target.position

        yaw : Float
        yaw =
            -(atan2 (b.x - a.x) (b.y - a.y))
                + (if phase < 0.5 then
                    0

                   else
                    pi
                  )

        x : Float
        x =
            a.x + (b.x - a.x) * progress

        y : Float
        y =
            a.y + (b.y - a.y) * progress

        riding : VesselSea.Ride
        riding =
            VesselSea.ride Vessel.launchSize { x = x, y = y, heading = negate yaw * 180 / pi } sea world.time
    in
    E.object
        [ ( "position", encodePoint ( x, riding.height, -y ) )
        , ( "rotation", encodePoint ( riding.pitch, yaw, riding.roll ) )
        , ( "passengers", E.int (Maybe.withDefault 0 rescue.launchPassengers) )
        ]


sitePose : Float -> Motion.Sea a -> Site -> E.Value
sitePose time sea target =
    let
        { x, y, depth } =
            target.position
    in
    if target.kind == "surface" then
        let
            { pitch, roll, wave } =
                Foundering.founderingPose Fishing depth

            riding : VesselSea.Ride
            riding =
                VesselSea.ride (Vessel.surfaceSize Fishing) { x = x, y = y, heading = target.heading } sea time
        in
        E.object
            [ ( "position", encodePoint ( x, -depth + wave * riding.height, -y ) )
            , ( "rotation", encodePoint ( pitch + wave * riding.pitch, -(rad target.heading), roll + wave * riding.roll ) )
            ]

    else
        E.object [ ( "position", encodePoint ( x, -depth, -y ) ) ]


frame : Patrol -> Motion.Sea a -> E.Value
frame world sea =
    let
        ( diverPoses, launchPose ) =
            case ( world.site, world.operation ) of
                ( Just target, Just rescue ) ->
                    if not rescue.active || world.mission == "survey" then
                        ( [], E.null )

                    else if world.mission == "undersea-rescue" then
                        ( List.map (diver world target rescue) [ 0, 1, 2 ], E.null )

                    else if world.mission == "surface-rescue" then
                        ( [], launch world target rescue sea )

                    else
                        ( [], E.null )

                _ ->
                    ( [], E.null )

        active : Bool
        active =
            world.mission /= "survey" && (world.operation |> Maybe.map .active |> Maybe.withDefault False)

        under : Bool
        under =
            world.mission == "undersea-rescue"
    in
    E.object
        [ ( "site", Maybe.map (sitePose world.time sea) world.site |> Maybe.withDefault E.null )
        , ( "diversVisible", E.bool (active && under) )
        , ( "divers", E.list identity diverPoses )
        , ( "launch", launchPose )
        ]
