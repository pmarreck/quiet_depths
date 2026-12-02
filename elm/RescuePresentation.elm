module RescuePresentation exposing (decoder)

{-| The casualty's pose and the rescue crew's visible trips during an
operation. The scene applies the given positions and look targets.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import Sim.Foundering as Foundering
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SurfaceMotion as Motion
import Sim.Vessel exposing (SurfaceShip(..))


type alias Position =
    { x : Float, y : Float, depth : Float }


type alias Site =
    { position : Position, kind : String, heading : Float }


type alias Operation =
    { active : Bool, assessment : Float, remaining : Float }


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
    D.map3 Operation (D.field "active" D.bool) (D.field "assessment" D.float) (D.field "remaining" D.float)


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
    let
        elapsed : Float
        elapsed =
            assessment + offset

        phase : Float
        phase =
            M.remainder elapsed 18 / 18
    in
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


launch : Patrol -> Site -> Operation -> Float -> Float -> E.Value
launch world target rescue wave index =
    let
        { phase, progress } =
            trip rescue.assessment (index * 9)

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
    in
    E.object
        [ ( "position", encodePoint ( a.x + (b.x - a.x) * progress, wave, -a.y - (b.y - a.y) * progress ) )
        , ( "yaw", E.float yaw )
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
        in
        E.object
            [ ( "position", encodePoint ( x, -depth + wave * Motion.surfaceHeight x y time sea * 0.5, -y ) )
            , ( "rotation", encodePoint ( pitch, -(rad target.heading), roll ) )
            ]

    else
        E.object [ ( "position", encodePoint ( x, -depth, -y ) ) ]


frame : Patrol -> Motion.Sea a -> E.Value
frame world sea =
    let
        ( diverPoses, launchPoses ) =
            case ( world.site, world.operation ) of
                ( Just target, Just rescue ) ->
                    if not rescue.active || world.mission == "survey" then
                        ( [], [] )

                    else if world.mission == "undersea-rescue" then
                        ( List.map (diver world target rescue) [ 0, 1, 2 ], [] )

                    else
                        let
                            level : Float
                            level =
                                Motion.surfaceHeight world.boat.x world.boat.y world.time sea * 0.6
                        in
                        ( [], List.map (launch world target rescue level) [ 0, 1 ] )

                _ ->
                    ( [], [] )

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
        , ( "launchesVisible", E.bool (active && not under) )
        , ( "divers", E.list identity diverPoses )
        , ( "launches", E.list identity launchPoses )
        ]
