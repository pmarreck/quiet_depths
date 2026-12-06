port module RenderMath exposing (main)

{-| Pure geometry requested while drawing a frame. The build exposes the same
calculation to the scene within its current frame, including replay and photo
captures.
-}

import AlarmSound
import BlastPresentation
import BoatActions
import CanvasPresentation
import CaptainStorage
import CarrierModel
import ChartTiles
import CombatPresentation
import ControllerAudio
import CrewSound
import FloodParticles
import FramePlan
import HelmOrders
import InstrumentDamage
import Json.Decode as D
import Json.Encode as E
import ListenerAudio
import NavigationPresentation
import NoticeInput
import PageContracts
import PanelPresentation
import PatrolLaunch
import PatrolOrderPlan
import PatrolStorage
import PhotoCapture
import PhotoData
import RadioProgram
import ReconEvidence
import ReefLayout
import RenderMechanics
import RenderSurface
import RenderTerrain
import ReplayCamera
import ReplayCodec
import ReplayEnvironment
import ReplayGestures
import ReplayInterpolation
import ReplayPasses
import ReplayTimeline
import RescuePresentation
import RovModel
import SceneCamera
import SceneFittings
import SceneLighting
import SceneTerrain
import SceneVessels
import SchoolFish
import ScopeModel
import SeaShading
import ShortcutInput
import Sim.BoatSensors as Sensors
import Sim.ContactDisplay
import Sim.Finite as Finite
import Sim.FleetVolleys as Volleys
import Sim.Foundering as Foundering
import Sim.Math as M
import Sim.RovFlight as Rov
import Sim.SaveParts as Saves
import Sim.SurfaceMotion as Motion
import Sim.SurfaceWake as Wake
import Sim.Vessel as Vessel exposing (Kind(..))
import SonarImaging
import SonarPaper
import SonarPaperDisplay
import SonarPlot
import SonarStrip
import SoundPrograms
import StationActions
import StationControl
import StationGeometry
import StationGestures
import StationInput
import StationSound
import StepNotices
import SternParticles
import SubmarineGeometry
import SurfaceHull
import SurfaceShipModel
import SwimmerModel
import TetherMesh
import TorpedoCamera
import TorpedoPresentation
import TransferPresentation
import TransferWorkflow
import UnderseaMotion
import WakeRibbons
import WeatherEffects
import WeatherGeometry
import WhaleSwim
import WreckPresentation


port renderInput : (D.Value -> msg) -> Sub msg


port renderOutput : E.Value -> Cmd msg


calculate : D.Value -> E.Value
calculate input =
    case D.decodeValue operation input of
        Ok answer ->
            E.object [ ( "answer", answer ) ]

        Err problem ->
            E.object [ ( "problem", E.string (D.errorToString problem) ) ]


operation : D.Decoder E.Value
operation =
    D.field "operation" D.string
        |> D.andThen
            (\name ->
                case name of
                    "foundering" ->
                        D.map2
                            (\kind drop ->
                                let
                                    pose : { roll : Float, pitch : Float, wave : Float }
                                    pose =
                                        Foundering.founderingPose kind drop
                                in
                                E.object [ ( "roll", E.float pose.roll ), ( "pitch", E.float pose.pitch ), ( "wave", E.float pose.wave ) ]
                            )
                            (D.field "kind" surfaceKind)
                            (D.field "drop" D.float)

                    "submergedDepth" ->
                        D.map (E.float << Foundering.submergedDepth) (D.field "kind" surfaceKind)

                    "surfaceKind" ->
                        D.map (\kind -> E.bool (kind /= Nothing)) (D.maybe (D.field "kind" surfaceKind))

                    "wreck" ->
                        D.map2 (\vessel time -> E.bool (Foundering.wreckVisible vessel time))
                            (D.field "vessel" Foundering.vesselDecoder)
                            (D.field "time" D.float)

                    "rovModel" ->
                        D.succeed
                            (E.object
                                [ ( "maxNosePitch", E.float Rov.maxNosePitch )
                                , ( "cableGland", E.object [ ( "side", E.float Rov.cableGland.side ), ( "forward", E.float Rov.cableGland.forward ), ( "down", E.float Rov.cableGland.down ) ] )
                                ]
                            )

                    "rovPitch" ->
                        D.map2 (\speed pitch -> E.float (Rov.droneCameraPitch speed pitch)) verticalSpeed nosePitch

                    "rovAttachment" ->
                        D.field "drone" dronePose
                            |> D.map (Rov.droneTetherAttachment >> encodePoint)

                    "rovOrderPitch" ->
                        D.map3
                            (\drone degrees inverted ->
                                let
                                    changed : { nosePitch : Maybe Float, verticalSpeed : Float, depth : Float, targetDepth : Float }
                                    changed =
                                        Rov.changeNosePitch degrees inverted drone
                                in
                                E.object
                                    [ ( "nosePitch", Maybe.map E.float changed.nosePitch |> Maybe.withDefault E.null )
                                    , ( "targetDepth", E.float changed.targetDepth )
                                    ]
                            )
                            (D.field "drone" (D.map4 (\nose speed depth target -> { nosePitch = nose, verticalSpeed = speed, depth = depth, targetDepth = target }) nosePitch verticalSpeed (D.field "depth" D.float) (D.field "targetDepth" D.float)))
                            (D.field "degrees" D.float)
                            (D.field "inverted" D.bool)

                    "wakeLifetime" ->
                        D.succeed (E.float Wake.wakeLifetime)

                    "wakeCrossing" ->
                        D.map2 (\boat sea -> Wake.surfaceCrossing boat sea |> Maybe.map Wake.encodeSample |> Maybe.withDefault E.null)
                            (D.field "boat" Wake.boatDecoder)
                            (D.field "sea" Motion.seaDecoder)

                    "activeVolleys" ->
                        D.map (Volleys.activeVolleys >> E.list identity) (D.field "patrol" (Volleys.shotsDecoder D.value))

                    "fleetShotPose" ->
                        D.map2 (\volley time -> Volleys.fleetShotPose volley time |> Volleys.encodeShotPose)
                            (D.field "volley" Saves.volley)
                            (D.field "time" D.float)

                    "replayCamera" ->
                        ReplayCamera.decoder

                    "replayMetadata" ->
                        D.succeed ReplayCamera.metadata

                    "replayEnvironment" ->
                        ReplayEnvironment.decoder

                    "replayPasses" ->
                        ReplayPasses.decoder

                    "replayMark" ->
                        ReplayTimeline.mark

                    "replayCapture" ->
                        ReplayTimeline.capture

                    "replayReady" ->
                        ReplayTimeline.ready

                    "replayStart" ->
                        ReplayTimeline.start

                    "replayAdvance" ->
                        ReplayTimeline.advance

                    "replayPicture" ->
                        ReplayInterpolation.decoder

                    "replayMove" ->
                        ReplayGestures.move

                    "replayZoom" ->
                        ReplayGestures.zoom

                    "replayWheel" ->
                        ReplayGestures.wheel

                    "stationGeometry" ->
                        StationGeometry.decoder

                    "helmOrders" ->
                        HelmOrders.decoder

                    "stepNotices" ->
                        StepNotices.decoder

                    "stationGestures" ->
                        StationGestures.decoder

                    "shortcutInput" ->
                        ShortcutInput.decoder

                    "patrolStorage" ->
                        PatrolStorage.decoder

                    "captainStorage" ->
                        CaptainStorage.decoder

                    "transferWorkflow" ->
                        TransferWorkflow.decoder

                    "transferPresentation" ->
                        TransferPresentation.decoder

                    "stationInput" ->
                        StationInput.decoder

                    "scalarMath" ->
                        D.field "value" D.float |> D.map scalarMath

                    "sonarGlass" ->
                        InstrumentDamage.glassDecoder

                    "lensFilter" ->
                        D.field "health" D.float |> D.map (InstrumentDamage.lensFilter >> E.string)

                    "signalOpacity" ->
                        D.map4
                            (\health phase seconds reduced -> E.float (InstrumentDamage.signalOpacity health phase seconds reduced))
                            (D.field "health" D.float)
                            (D.field "phase" D.float)
                            (D.field "seconds" D.float)
                            (D.field "reducedMotion" D.bool)

                    "sonarLayout" ->
                        SonarPlot.layoutDecoder

                    "sonarRangeFraction" ->
                        D.map2
                            (\range scale ->
                                case range of
                                    Nothing ->
                                        SonarPlot.rangeFraction False 0 scale

                                    Just distance ->
                                        SonarPlot.rangeFraction True distance scale
                            )
                            (D.field "range" (D.nullable D.float))
                            (D.field "scale" D.float)

                    "hydrophoneTrace" ->
                        D.map4
                            (\angles width height time -> SonarPlot.trace M.exp angles width height time |> E.list E.float)
                            (D.field "angles" (D.list D.float))
                            (D.field "width" D.float)
                            (D.field "height" D.float)
                            (D.field "time" D.float)

                    "noticeInput" ->
                        NoticeInput.decoder

                    "surfaceHull" ->
                        SurfaceHull.decoder

                    "rovParts" ->
                        D.succeed RovModel.model

                    "waterColumnLight" ->
                        SeaShading.lightDecoder

                    "seaShader" ->
                        D.succeed (E.string SeaShading.shader)

                    "tetherAttachment" ->
                        TetherMesh.attachmentDecoder

                    "tetherDeployed" ->
                        D.field "mode" D.string |> D.map (TetherMesh.deployed >> E.bool)

                    "tetherPath" ->
                        D.map (TetherMesh.plan M.exp M.hypot3) D.value

                    "surfaceGeometry" ->
                        RenderSurface.decoder

                    "sceneGeometry" ->
                        RenderMechanics.decoder

                    "scopeGeometry" ->
                        ScopeModel.decoder

                    "terrainGeometry" ->
                        RenderTerrain.decoder

                    "chartTile" ->
                        ChartTiles.decoder

                    "framePlan" ->
                        FramePlan.decoder

                    "torpedoFocus" ->
                        TorpedoCamera.decoder

                    "boatAction" ->
                        BoatActions.decoder

                    "stationAction" ->
                        StationActions.decoder

                    "reconEvidence" ->
                        ReconEvidence.decoder

                    "stationControl" ->
                        StationControl.decoder

                    "panel" ->
                        PanelPresentation.decoder

                    "patrolLaunch" ->
                        PatrolLaunch.decoder

                    "stationSound" ->
                        StationSound.decoder

                    "shapeImpulse" ->
                        SoundPrograms.impulse

                    "listenerAudio" ->
                        ListenerAudio.decoder

                    "controllerAudio" ->
                        ControllerAudio.decoder

                    "alarmSound" ->
                        AlarmSound.decoder

                    "radioProgram" ->
                        RadioProgram.decoder

                    "crewSound" ->
                        CrewSound.decoder

                    "canvasPresentation" ->
                        CanvasPresentation.decoder

                    "schoolFish" ->
                        D.succeed SchoolFish.shape

                    "underseaPhases" ->
                        D.succeed UnderseaMotion.beatPhases

                    "torpedoPresentation" ->
                        TorpedoPresentation.decoder

                    "combatPresentation" ->
                        CombatPresentation.decoder

                    "combatFrame" ->
                        D.map (CombatPresentation.frame M.exp) D.value

                    "sceneCamera" ->
                        SceneCamera.decoder

                    "sceneFittings" ->
                        SceneFittings.decoder

                    "navigationAids" ->
                        NavigationPresentation.decoder

                    "sceneLight" ->
                        D.map SceneLighting.frame D.value

                    "sceneTerrain" ->
                        SceneTerrain.decoder

                    "sceneVessels" ->
                        D.map (SceneVessels.frame M.hypot2) D.value

                    "pageContracts" ->
                        PageContracts.decoder

                    "patrolOrderPlan" ->
                        PatrolOrderPlan.decoder

                    "underseaFrameCount" ->
                        UnderseaMotion.frameCount

                    "reefLayout" ->
                        ReefLayout.decoder

                    "rescuePresentation" ->
                        RescuePresentation.decoder

                    "swimmerModel" ->
                        D.map SwimmerModel.model (D.field "whale" D.bool)

                    "whaleSwim" ->
                        WhaleSwim.decoder

                    "floodParticles" ->
                        FloodParticles.decoder

                    "sternParticles" ->
                        SternParticles.decoder

                    "wakeRibbons" ->
                        WakeRibbons.decoder

                    "blastPresentation" ->
                        BlastPresentation.decoder

                    "sonarStrip" ->
                        SonarStrip.decoder

                    "sonarImaging" ->
                        SonarImaging.decoder

                    "sonarPaper" ->
                        SonarPaper.decoder

                    "sonarPaperDisplay" ->
                        SonarPaperDisplay.decoder

                    "photoCapture" ->
                        PhotoCapture.decoder

                    "weatherGeometry" ->
                        WeatherGeometry.decoder

                    "weatherEffects" ->
                        D.value |> D.map (WeatherEffects.calculate M.exp M.hypot3)

                    "replayCodec" ->
                        ReplayCodec.decoder

                    "photoData" ->
                        PhotoData.decoder

                    "contactChartFace" ->
                        D.succeed Sim.ContactDisplay.encodeChartFace

                    "submarineGeometry" ->
                        SubmarineGeometry.decoder

                    "wreckPresentation" ->
                        WreckPresentation.decoder

                    "surfaceShipModel" ->
                        SurfaceShipModel.decoder

                    "carrierModel" ->
                        CarrierModel.decoder

                    "soundingsGeometry" ->
                        D.map3
                            (\water depth keel ->
                                let
                                    reading : Sensors.Soundings
                                    reading =
                                        Sensors.soundings water depth keel
                                in
                                E.object
                                    [ ( "waterDepth", E.float reading.waterDepth )
                                    , ( "referenceDepth", E.float reading.referenceDepth )
                                    , ( "belowKeel", E.float reading.belowKeel )
                                    , ( "keelOffset", E.float reading.keelOffset )
                                    ]
                            )
                            (D.field "waterDepth" D.float)
                            (D.field "referenceDepth" D.float)
                            (D.field "keelOffset" D.float)

                    "firingBearingReading" ->
                        D.map2
                            firingBearingReading
                            (D.field "id" D.string)
                            (D.field "readings" (D.list (D.map2 Tuple.pair (D.field "id" D.string) (D.field "bearing" D.float))))

                    _ ->
                        D.fail ("Unknown render operation " ++ name)
            )


scalarMath : Float -> E.Value
scalarMath value =
    E.object
        [ ( "exp", E.float (M.exp value) )
        , ( "expm1", E.float (M.expm1 value) )
        , ( "tanh", E.float (M.tanh value) )
        , ( "cbrt", E.float (M.cbrt value) )
        , ( "savable", E.bool (Finite.savable value) )
        ]


nosePitch : D.Decoder (Maybe Float)
nosePitch =
    D.maybe (D.field "nosePitch" D.float)


verticalSpeed : D.Decoder Float
verticalSpeed =
    D.field "verticalSpeed" D.float


dronePose : D.Decoder { x : Float, y : Float, depth : Float, heading : Float, verticalSpeed : Float, nosePitch : Maybe Float }
dronePose =
    D.map6 (\x y depth heading speed nose -> { x = x, y = y, depth = depth, heading = heading, verticalSpeed = speed, nosePitch = nose })
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.field "depth" D.float)
        (D.field "heading" D.float)
        verticalSpeed
        nosePitch


encodePoint : Motion.Point -> E.Value
encodePoint point =
    E.object [ ( "x", E.float point.x ), ( "y", E.float point.y ), ( "depth", E.float point.depth ) ]


firingBearingReading : String -> List ( String, Float ) -> E.Value
firingBearingReading id readings =
    case readings of
        [] ->
            E.null

        ( target, bearing ) :: rest ->
            if target == id then
                E.float bearing

            else
                firingBearingReading id rest


surfaceKind : D.Decoder Vessel.SurfaceShip
surfaceKind =
    Vessel.kindDecoder
        |> D.andThen
            (\kind ->
                case kind of
                    Surface ship ->
                        D.succeed ship

                    Submarine ->
                        D.fail "Expected a surface ship"
            )


main : Program () () D.Value
main =
    Platform.worker
        { init = \_ -> ( (), Cmd.none )
        , update = \input () -> ( (), renderOutput (calculate input) )
        , subscriptions = \_ -> renderInput identity
        }
