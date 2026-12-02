module SimHarness.PanelDisplays exposing (function)

{-| Calls the mission, operation, equipment, and torpedo displays.
-}

import BoatCondition
import DroneBay
import EndMission
import Json.Decode as D
import Json.Encode as E
import MissionBlock
import OperationCard
import SimHarness.Codec exposing (andMap, call1, maybe)
import TorpedoControl
import UiText


subsystem : D.Decoder BoatCondition.Subsystem
subsystem =
    D.map3 BoatCondition.Subsystem (D.field "name" D.string) (D.field "condition" D.float) (D.field "label" D.string)


boat : D.Decoder BoatCondition.Reading
boat =
    D.succeed BoatCondition.Reading
        |> andMap (D.field "hull" D.float)
        |> andMap (D.field "hullLabel" D.string)
        |> andMap (D.field "limit" D.float)
        |> andMap (D.field "outerHull" D.float)
        |> andMap (D.field "flood" D.float)
        |> andMap (D.field "water" D.float)
        |> andMap (D.field "fuelFire" D.bool)
        |> andMap (D.field "fuelLeak" D.bool)
        |> andMap (D.field "repair" D.float)
        |> andMap (D.field "systemConditions" (D.list D.float))
        |> andMap (D.field "subsystems" (D.list subsystem))
        |> andMap (D.field "ballast" D.float)
        |> andMap (D.field "vertical" D.float)
        |> andMap (D.field "rpm" D.float)
        |> andMap (D.field "cavitation" D.float)
        |> andMap (D.field "repairEnabled" D.bool)


encodeSubsystem : BoatCondition.Subsystem -> E.Value
encodeSubsystem r =
    E.object [ ( "name", E.string r.name ), ( "condition", E.float r.condition ), ( "label", E.string r.label ) ]


encodeBoat : BoatCondition.Display -> E.Value
encodeBoat r =
    E.object
        [ ( "hull", E.float r.hull )
        , ( "hullText", E.string r.hullText )
        , ( "hullLimits", E.string r.hullLimits )
        , ( "outerHull", E.float r.outerHull )
        , ( "flood", E.float r.flood )
        , ( "floodText", E.string r.floodText )
        , ( "waterText", E.string r.waterText )
        , ( "fuelFire", E.bool r.fuelFire )
        , ( "fuelLeak", E.bool r.fuelLeak )
        , ( "repair", E.float r.repair )
        , ( "systemConditions", E.list E.float r.systemConditions )
        , ( "subsystems", E.list encodeSubsystem r.subsystems )
        , ( "ballast", E.float r.ballast )
        , ( "ballastText", E.string r.ballastText )
        , ( "verticalText", E.string r.verticalText )
        , ( "rpmText", E.string r.rpmText )
        , ( "cavitation", E.float r.cavitation )
        , ( "repairEnabled", E.bool r.repairEnabled )
        ]


drone : D.Decoder DroneBay.Reading
drone =
    D.map7 DroneBay.Reading
        (D.field "mode" D.string)
        (D.field "charge" D.float)
        (D.field "parts" (D.list (D.map2 DroneBay.Part (D.field "name" D.string) (D.field "label" D.string))))
        (D.field "lostReason" D.string)
        (D.field "deployReason" D.string)
        (D.field "link" D.float)
        (D.field "buoyancy" D.float)


encodeDrone : DroneBay.Display -> E.Value
encodeDrone r =
    E.object
        [ ( "mode", E.string r.mode )
        , ( "charge", E.string r.charge )
        , ( "parts", E.list (\p -> E.object [ ( "name", E.string p.name ), ( "label", E.string p.label ) ]) r.parts )
        , ( "lostReason", E.string r.lostReason )
        , ( "deployReason", E.string r.deployReason )
        , ( "link", E.string r.link )
        , ( "buoyancy", E.string r.buoyancy )
        ]


mission : D.Decoder MissionBlock.Reading
mission =
    D.succeed MissionBlock.Reading
        |> andMap (D.field "mission" D.string)
        |> andMap (D.field "extracting" D.bool)
        |> andMap (D.field "convoy" D.bool)
        |> andMap (D.field "objectiveLabel" D.string)
        |> andMap (D.field "objectiveText" D.string)
        |> andMap (D.field "objectiveProgress" D.string)
        |> andMap (D.field "distance" D.float)
        |> andMap (D.field "bearing" D.float)


encodeMission : MissionBlock.Display -> E.Value
encodeMission r =
    E.object
        [ ( "missionType", E.string r.missionType )
        , ( "missionName", E.string r.missionName )
        , ( "short", E.string r.short )
        , ( "pickup", E.bool r.pickup )
        , ( "returning", E.bool r.returning )
        , ( "convoy", E.bool r.convoy )
        , ( "objectiveLabel", E.string r.objectiveLabel )
        , ( "objectiveText", E.string r.objectiveText )
        , ( "objectiveProgress", E.string r.objectiveProgress )
        , ( "homeDistance", E.string r.homeDistance )
        ]


operation : D.Decoder OperationCard.Reading
operation =
    D.map8 OperationCard.Reading
        (D.field "operation" (D.nullable (D.map2 OperationCard.Operation (D.field "completed" D.bool) (D.field "active" D.bool))))
        (D.field "mission" D.string)
        (D.field "site" (D.nullable (D.map2 OperationCard.Site (D.field "distance" D.float) (D.field "hull" D.float))))
        (D.field "located" (D.nullable D.bool))
        (D.field "advice" D.string)
        (D.field "startEnabled" D.bool)
        (D.field "approachEnabled" D.bool)
        (D.field "holdEnabled" D.bool)


encodeOperation : OperationCard.Display -> E.Value
encodeOperation r =
    E.object
        [ ( "operation", E.bool r.operation )
        , ( "survey", E.bool r.survey )
        , ( "completed", E.bool r.completed )
        , ( "underway", E.bool r.underway )
        , ( "range", E.string r.range )
        , ( "advice", E.string r.advice )
        , ( "startEnabled", E.bool r.startEnabled )
        , ( "approachEnabled", E.bool r.approachEnabled )
        , ( "holdEnabled", E.bool r.holdEnabled )
        ]


target : D.Decoder TorpedoControl.TargetReading
target =
    D.map5 TorpedoControl.TargetReading
        (D.field "side" D.string)
        (D.field "probableSide" D.string)
        (D.field "identified" D.bool)
        (D.field "military" D.bool)
        (D.field "bearing" D.float)


shot : D.Decoder TorpedoControl.Shot
shot =
    D.map4 TorpedoControl.Shot
        (D.field "owner" D.string)
        (D.field "age" D.float)
        (D.field "locked" D.bool)
        (D.field "heading" D.float)


torpedo : D.Decoder TorpedoControl.Reading
torpedo =
    D.succeed TorpedoControl.Reading
        |> andMap (D.field "torps" D.float)
        |> andMap (D.field "portRemaining" (D.nullable D.float))
        |> andMap (D.field "starboardRemaining" (D.nullable D.float))
        |> andMap (D.field "tubesOffline" D.bool)
        |> andMap (D.field "runSetting" D.float)
        |> andMap (D.field "target" (D.nullable target))
        |> andMap (D.field "shots" (D.list shot))
        |> andMap (D.field "armingTime" D.float)
        |> andMap (D.field "fireEnabled" D.bool)
        |> andMap (D.field "runEnabled" D.bool)
        |> andMap (D.field "handled" D.int)


encodeTube : TorpedoControl.Tube -> E.Value
encodeTube t =
    E.object [ ( "key", E.string t.key ), ( "name", E.string t.name ), ( "offline", E.bool t.offline ), ( "remaining", maybe E.float t.remaining ) ]


encodeTarget : TorpedoControl.Target -> E.Value
encodeTarget t =
    E.object
        [ ( "side", E.string t.side )
        , ( "probableSide", E.string t.probableSide )
        , ( "identified", E.bool t.identified )
        , ( "military", E.bool t.military )
        , ( "bearing", E.string t.bearing )
        ]


encodeTorpedo : TorpedoControl.Display -> E.Value
encodeTorpedo r =
    E.object
        [ ( "torps", E.string r.torps )
        , ( "tubes", E.list encodeTube r.tubes )
        , ( "runSetting", E.float r.runSetting )
        , ( "runText", E.string r.runText )
        , ( "target", maybe encodeTarget r.target )
        , ( "running", E.string r.running )
        , ( "fireEnabled", E.bool r.fireEnabled )
        , ( "runEnabled", E.bool r.runEnabled )
        , ( "handled", E.int r.handled )
        ]


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "boatCondition.describe" ->
            Just (call1 boat encodeBoat BoatCondition.describe)

        "droneBay.describe" ->
            Just (call1 drone encodeDrone DroneBay.describe)

        "missionBlock.describe" ->
            Just (call1 mission encodeMission MissionBlock.describe)

        "endMission.objectiveLine" ->
            Just (call1 (D.map2 EndMission.Reading (D.field "mission" D.string) (D.field "partial" D.bool)) E.string EndMission.objectiveLine)

        "operationCard.describe" ->
            Just (call1 operation encodeOperation OperationCard.describe)

        "torpedoControl.describe" ->
            Just (call1 torpedo encodeTorpedo TorpedoControl.describe)

        "uiText.compass" ->
            Just (call1 D.float E.string UiText.compass)

        _ ->
            Nothing
