module Sim.PageReadings exposing (encode, extraction, fields)

{-| Rules the page displays, computed beside the patrol and sent separately
from its save. The page holds only presentation state and chooses a reading.
-}

import Json.Encode as E
import PatrolCriteria
import Sim.AudioReadings as AudioReadings
import Sim.BoatSensors as BoatSensors
import Sim.Combat as Combat
import Sim.ContactDisplay as ContactDisplay
import Sim.CrewReadings as CrewReadings
import Sim.DroneOrders as DroneOrders
import Sim.EarlyEnd as EarlyEnd
import Sim.Electrical as Electrical
import Sim.Environment as Environment
import Sim.EnvironmentReadings as EnvironmentReadings
import Sim.EquipmentReadings as EquipmentReadings
import Sim.Extraction as Extraction
import Sim.FeedReadings as FeedReadings
import Sim.FindingReadings as FindingReadings
import Sim.GunTargets as GunTargets
import Sim.LampReadings as LampReadings
import Sim.NoticeReadings as NoticeReadings
import Sim.Operation as Operation
import Sim.PageObjective as PageObjective
import Sim.PatrolReports as PatrolReports
import Sim.PatrolTick as PatrolTick
import Sim.PatrolTime as PatrolTime
import Sim.PlantDisplay as PlantDisplay
import Sim.PlantReadings as PlantReadings
import Sim.Pressure as Pressure
import Sim.Recon as Recon
import Sim.RepairAlert as RepairAlert
import Sim.ReportReadings as ReportReadings
import Sim.Torpedo as Torpedo
import Sim.TorpedoTubes as Tubes
import Sim.TransmissionReadings as TransmissionReadings
import Sim.VehicleReadings as VehicleReadings
import Sim.ViewMessages as ViewMessages
import Sim.WatchReadings as WatchReadings
import Sim.World exposing (World)


fields : World -> List ( String, E.Value )
fields s =
    [ ( "readings", encode s ) ]


encode : World -> E.Value
encode s =
    let
        finding : Maybe PatrolReports.Finding
        finding =
            FindingReadings.resolve s

        environment : Environment.Environment
        environment =
            Environment.environmentAt (PatrolTick.sky s)
    in
    E.object
        [ ( "contactDisplay", ContactDisplay.encode s )
        , ( "report", ReportReadings.encode finding s )
        , ( "notices", NoticeReadings.encode s )
        , ( "audio", AudioReadings.encode environment.hour s )
        , ( "transmission", TransmissionReadings.encode s.systems.sonar )
        , ( "crew", CrewReadings.encode s )
        , ( "watch", WatchReadings.encode s )
        , ( "equipment", EquipmentReadings.encode s )
        , ( "electrical"
          , E.object
                [ ( "blackout", E.bool (not (Electrical.online s)) )
                , ( "critical", E.bool (Electrical.criticalReserve s) )
                , ( "repairable", E.bool (s.electricalFault /= Nothing && s.systems.crew > 0) )
                ]
          )
        , ( "alert", E.object [ ( "seriousRepairs", E.bool (RepairAlert.seriousRepairs s) ) ] )
        , ( "plant", PlantReadings.encode s )
        , ( "plantDisplay", PlantDisplay.encode s )
        , ( "feeds", FeedReadings.encode s )
        , ( "viewMessages", ViewMessages.encode s )
        , ( "finding", FindingReadings.finding finding )
        , ( "environment", EnvironmentReadings.encode environment )
        , ( "tubes", tubeReadings s )
        , ( "extraction", extraction (Extraction.fromWorld s) )
        , ( "combat", combat s )
        , ( "gunTargets", GunTargets.encode environment.opticalRange s )
        , ( "drone", E.object [ ( "deployReason", E.string (DroneOrders.droneDeployReason s) ), ( "status", VehicleReadings.encode s ) ] )
        , ( "operation", operation s )
        , ( "objective", PageObjective.encode s )
        , ( "pressure", E.object [ ( "depthLimit", E.float (Pressure.depthLimit s) ), ( "level", E.int (Pressure.pressureLevel s) ) ] )
        , ( "soundings", soundings s )
        , ( "recon", recon environment s )
        , ( "lamp", LampReadings.encode environment s )
        , ( "optics", E.object [ ( "scopeWashed", E.bool (BoatSensors.scopeWashed s environment) ) ] )
        ]


soundings : World -> E.Value
soundings s =
    let
        encodeSounding : BoatSensors.Soundings -> E.Value
        encodeSounding reading =
            E.object
                [ ( "waterDepth", E.float reading.waterDepth )
                , ( "referenceDepth", E.float reading.referenceDepth )
                , ( "belowKeel", E.float reading.belowKeel )
                , ( "keelOffset", E.float reading.keelOffset )
                ]
    in
    E.object
        [ ( "boat", encodeSounding (BoatSensors.patrolSoundings False s) )
        , ( "drone", encodeSounding (BoatSensors.patrolSoundings True s) )
        ]


combat : World -> E.Value
combat s =
    E.object
        [ ( "maxRun", E.float Torpedo.maxRun )
        , ( "armingTime", E.float Torpedo.armingTime )
        , ( "firingBearings"
          , E.list
                (\contact ->
                    E.object
                        [ ( "id", E.string contact.id )
                        , ( "bearing", E.float (Combat.firingBearing s contact) )
                        ]
                )
                s.contacts
          )
        ]


extraction : EarlyEnd.Extraction s q ph o -> E.Value
extraction s =
    let
        prompt : { ask : Bool, armed : Bool } -> E.Value
        prompt value =
            E.object [ ( "ask", E.bool value.ask ), ( "armed", E.bool value.armed ) ]
    in
    E.object
        [ ( "whenArmed", prompt (EarlyEnd.extractionPrompt True s) )
        , ( "whenDisarmed", prompt (EarlyEnd.extractionPrompt False s) )
        , ( "offered", E.bool (EarlyEnd.earlyEndOffered s) )
        , ( "partialCredit", E.bool (EarlyEnd.partialCredit s) )
        , ( "partialSummary", EarlyEnd.partialSummary s |> Maybe.map E.string |> Maybe.withDefault E.null )
        ]


operation : World -> E.Value
operation s =
    let
        approach : E.Value
        approach =
            Operation.operationApproach s
                |> Maybe.map (\p -> E.object [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "depth", E.float p.depth ), ( "radius", E.float p.radius ) ])
                |> Maybe.withDefault E.null

        conditions : E.Value
        conditions =
            Operation.operationConditions s
                |> Maybe.map (\c -> E.object [ ( "range", E.float c.range ), ( "depth", E.float c.depth ), ( "onStation", E.bool c.onStation ), ( "holding", E.bool c.holding ) ])
                |> Maybe.withDefault E.null
    in
    E.object
        [ ( "approach", approach )
        , ( "conditions", conditions )
        , ( "criteria", E.object (( "kind", E.string "rescue" ) :: PatrolCriteria.rescueFields (Operation.rescueCriteria s)) )
        ]


recon : Environment.Environment -> World -> E.Value
recon environment s =
    let
        panel : Recon.Panel
        panel =
            Recon.reconStatus environment.storm { time = s.time, depth = s.depth, recon = Just s.recon }
    in
    E.object
        [ ( "footprint", E.float Recon.footprint )
        , ( "settled", E.bool (Recon.settled panel.phase) )
        , ( "panel"
          , E.object
                [ ( "phase", E.string (Recon.phaseName panel.phase) )
                , ( "title", E.string panel.title )
                , ( "detail", E.string panel.detail )
                , ( "progress", E.float panel.progress )
                , ( "canRequest", E.bool panel.canRequest )
                , ( "cooldownRemaining", E.float panel.cooldownRemaining )
                , ( "linkLabel", E.string panel.linkLabel )
                ]
          )
        ]


tubeReadings : World -> E.Value
tubeReadings s =
    let
        ready : Tubes.Tubes
        ready =
            Tubes.tubes { time = s.time, torps = s.torps, portReadyAt = PatrolTime.timestamp s.tubeReadyAt.port_, starboardReadyAt = PatrolTime.timestamp s.tubeReadyAt.starboard }

        name : Tubes.Tube -> String
        name tube =
            case tube of
                Tubes.Port ->
                    "port"

                Tubes.Starboard ->
                    "starboard"
    in
    E.object
        [ ( "port", ready.port_ |> Maybe.map E.float |> Maybe.withDefault E.null )
        , ( "starboard", ready.starboard |> Maybe.map E.float |> Maybe.withDefault E.null )
        , ( "next", ready.next |> Maybe.map (name >> E.string) |> Maybe.withDefault E.null )
        ]
