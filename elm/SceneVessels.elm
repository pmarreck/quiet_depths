module SceneVessels exposing (frame)

{-| How the vessels in a render picture ride the sea and which parts of
their models the observer can see.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import Sim.Foundering as Foundering
import Sim.Math as M
import Sim.Mechanics exposing (bearing, delta, rad)
import Sim.SaveCodec exposing (andMap)
import Sim.SurfaceMotion as Motion
import Sim.Vessel as Vessel exposing (Civilian(..), Kind(..), SurfaceShip(..))
import Sim.VesselSea as VesselSea


type alias Vessel =
    { id : String
    , motion : Motion.Pose
    , damage : Foundering.Vessel {}
    , flood : Float
    , speed : Float
    , collapsedAt : Maybe Float
    , fighterCount : Int
    , blackedOut : Bool
    , lights : Bool
    }


type alias Conditions =
    { sceneTime : Float
    , origin : { x : Float, y : Float }
    , underwater : Bool
    , seeSubs : Bool
    , optical : Float
    , lightRange : Float
    , navigationLights : Bool
    }


type alias Radio =
    { sender : Maybe String, distance : Float }


type alias AirSupport =
    { status : String, onDeck : Bool }


type alias Frame =
    { conditions : Conditions, signal : Radio, support : AirSupport, sea : Motion.Sea {} }


encodePoint : Point -> E.Value
encodePoint =
    E.list E.float << coordinates


float : String -> D.Decoder Float
float name =
    D.field name D.float


optionalFloat : String -> D.Decoder Float
optionalFloat name =
    D.maybe (float name) |> D.map (Maybe.withDefault 0)


vessel : D.Decoder Vessel
vessel =
    D.succeed Vessel
        |> andMap (D.field "id" D.string)
        |> andMap
            (D.map6 Motion.Pose
                (float "x")
                (float "y")
                (float "heading")
                (optionalFloat "depth")
                (optionalFloat "pitch")
                (optionalFloat "roll")
            )
        |> andMap Foundering.vesselDecoder
        |> andMap (optionalFloat "flood")
        |> andMap (float "speed")
        |> andMap (D.maybe (float "collapsedAt"))
        |> andMap (D.maybe (D.field "fighterCount" D.int) |> D.map (Maybe.withDefault 0))
        |> andMap (D.maybe (D.field "blackout" D.bool) |> D.map (Maybe.withDefault False))
        |> andMap (D.maybe (D.field "lights" D.bool) |> D.map (Maybe.withDefault True))


conditions : D.Decoder Conditions
conditions =
    D.map7 Conditions
        (float "time")
        (D.field "origin" (D.map2 (\x y -> { x = x, y = y }) (float "x") (float "y")))
        (D.field "underwater" D.bool)
        (D.field "seeSubs" D.bool)
        (D.at [ "sea", "opticalRange" ] D.float)
        (D.at [ "sea", "lightRange" ] D.float)
        (D.at [ "sea", "navigationLights" ] D.bool)


frameInput : D.Decoder Frame
frameInput =
    D.map4 Frame
        conditions
        (D.map2 Radio (D.field "sender" (D.nullable D.string)) (float "lampRange"))
        (D.field "support"
            (D.map2 AirSupport
                (D.field "status" D.string)
                (D.maybe (D.field "launchAt" (D.nullable D.float)) |> D.map ((==) (Just Nothing)))
            )
        )
        (D.field "sea" Motion.seaDecoder)


truthyFloat : Float -> Float
truthyFloat value =
    if M.truthy value then
        value

    else
        0


pose : (Float -> Float -> Float) -> Frame -> Vessel -> E.Value
pose hypot context ship =
    let
        { sceneTime, origin, underwater, seeSubs, optical, lightRange, navigationLights } =
            context.conditions

        motion : Motion.Pose
        motion =
            ship.motion

        sunk : Bool
        sunk =
            ship.damage.hull <= 0

        wreck : Bool
        wreck =
            Foundering.wreckVisible ship.damage sceneTime && (not sub || ship.damage.collapsed)

        sub : Bool
        sub =
            ship.damage.kind == Submarine

        drop : Float
        drop =
            truthyFloat (Maybe.withDefault 0 ship.damage.sinkDepth)

        distance : Float
        distance =
            hypot (origin.x - motion.x) (origin.y - motion.y)

        area : Float
        area =
            if underwater then
                350

            else
                optical

        surfaceLights : Bool
        surfaceLights =
            not underwater && not sunk && distance < lightRange

        beyondBody : Bool
        beyondBody =
            surfaceLights && not sub

        signal : Bool
        signal =
            context.signal.sender == Just ship.id && not underwater && not sunk && distance <= context.signal.distance

        vacancy : Int
        vacancy =
            if not context.support.onDeck && (context.support.status == "airborne" || context.support.status == "spent") then
                ship.fighterCount

            else
                0

        ( altitude, pitch, roll ) =
            case ship.damage.kind of
                Submarine ->
                    if sunk then
                        ( -motion.depth - drop, 0.06, M.min 1.38 (0.18 + drop * 0.018) )

                    else
                        let
                            riding : Motion.Pose
                            riding =
                                Motion.surfaceMotion motion context.sea sceneTime
                        in
                        ( -riding.depth - drop, riding.pitch, riding.roll + M.min 0.35 (truthyFloat ship.flood * 0.012) )

                Surface kind ->
                    let
                        sinking : { roll : Float, pitch : Float, wave : Float }
                        sinking =
                            Foundering.founderingPose kind drop

                        riding : VesselSea.Ride
                        riding =
                            if (distance < area || beyondBody) && 0 < sinking.wave then
                                VesselSea.ride (Vessel.surfaceSize kind) motion context.sea sceneTime

                            else
                                VesselSea.Ride 0 0 0

                        list : Float
                        list =
                            if pi / 2 < abs motion.roll then
                                motion.roll + sinking.roll * (1 - sinking.wave) * 0.32

                            else
                                sinking.roll
                                    + sinking.wave
                                    * (riding.roll
                                        + (if kind == Civilian Sailboat then
                                            motion.roll

                                           else
                                            0
                                          )
                                      )
                    in
                    ( sinking.wave * riding.height - drop
                    , sinking.pitch + sinking.wave * riding.pitch
                    , list
                    )

        crushScale : E.Value
        crushScale =
            if sub then
                let
                    crush : Float
                    crush =
                        ship.collapsedAt |> Maybe.map (\at -> M.min 1 (M.max 0 ((sceneTime - at) * 5))) |> Maybe.withDefault 0
                in
                encodePoint ( 1 - 0.48 * crush, 1 - 0.67 * crush, 1 - 0.12 * crush )

            else
                E.null
    in
    E.object
        ([ ( "id", E.string ship.id )
         , ( "sub", E.bool sub )
         , ( "wreck", E.bool wreck )
         , ( "normalVisible", E.bool ((seeSubs || not sub) && distance < area) )
         , ( "revealLights", E.bool beyondBody )
         , ( "showBody", E.bool (not beyondBody || distance < optical) )
         , ( "navigation", E.bool (surfaceLights && navigationLights && ship.lights && not ship.blackedOut) )
         , ( "signal", E.bool signal )
         , ( "vacant", E.int vacancy )
         , ( "position", encodePoint ( motion.x, altitude, -motion.y ) )
         , ( "rotation", encodePoint ( pitch, -(rad motion.heading), roll ) )
         , ( "scale", crushScale )
         , ( "screw", E.float (sceneTime * ship.speed * 0.8) )
         ]
            ++ (case ship.damage.kind of
                    Surface (Civilian _) ->
                        [ ( "lightSectors"
                          , if surfaceLights && navigationLights then
                                E.list E.string (runningLightSectors (delta (bearing motion origin) motion.heading))

                            else
                                E.list E.string []
                          )
                        ]

                    _ ->
                        []
               )
        )


runningLightSectors : Float -> List String
runningLightSectors fromBow =
    "all"
        :: (if M.abs fromBow <= 112.5 then
                "forward"
                    :: List.filterMap identity
                        [ if fromBow <= 0 then
                            Just "port"

                          else
                            Nothing
                        , if 0 <= fromBow then
                            Just "starboard"

                          else
                            Nothing
                        ]

            else
                [ "stern" ]
           )


decoder : (Float -> Float -> Float) -> D.Decoder E.Value
decoder hypot =
    D.map2 (\scene ships -> E.list (pose hypot scene) ships) frameInput (D.field "ships" (D.list vessel))


frame : (Float -> Float -> Float) -> D.Value -> E.Value
frame hypot input =
    case D.decodeValue (decoder hypot) input of
        Ok answer ->
            E.object [ ( "answer", answer ) ]

        Err failure ->
            E.object [ ( "problem", E.string (D.errorToString failure) ) ]
