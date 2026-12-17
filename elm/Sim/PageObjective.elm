module Sim.PageObjective exposing (encode)

{-| The mission panel's objective, read beside the canonical rules. Formatting
uses the same decimal conversion as the other simulation messages.
-}

import Json.Encode as E
import PatrolCriteria
import PatrolMission exposing (Mission(..))
import Sim.Carrier as Carrier
import Sim.ConvoyWatch as ConvoyWatch
import Sim.Drone as Drone
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.Operation as Operation
import Sim.PatrolPhase exposing (Phase(..))
import Sim.Site as Site
import Sim.Text as Text
import Sim.World exposing (World)


type alias Reading =
    { label : String, text : String, progress : String, advice : String }


encode : World -> E.Value
encode s =
    reading s
        |> Maybe.map
            (\r -> E.object [ ( "label", E.string r.label ), ( "text", E.string r.text ), ( "progress", E.string r.progress ), ( "advice", E.string r.advice ) ])
        |> Maybe.withDefault E.null


reading : World -> Maybe Reading
reading s =
    if s.convoy /= Nothing then
        Just { label = "PROTECT THE CONVOY", text = "Sink the hunter. Further convoy losses: " ++ String.fromInt (ConvoyWatch.convoyLosses s) ++ "/2.", progress = "", advice = "" }

    else if s.site /= Nothing && (s.search |> Maybe.map (\area -> not area.located) |> Maybe.withDefault False) then
        Just { label = "FIND THE MISSION SITE", text = "Search the last reported area.", progress = "", advice = "Look for the casualty or wreck. A close sonar ping can resolve the site." }

    else
        missionReading s


missionReading : World -> Maybe Reading
missionReading s =
    case s.mission of
        Tiebreaker ->
            Just
                (if s.phase == Extract then
                    { label = "EXTRACTION OPEN", text = "Stay to assist or surface at extraction.", progress = "CLEARED", advice = "" }

                 else
                    { label = "TURN THE TIDE", text = "Put the friendly fleet two vessels ahead. Your sub is excluded.", progress = "", advice = "" }
                )

        BigKahuna ->
            Just
                { label = "BIG KAHUNA"
                , text = "Sink fleet carrier Solstice and return to extraction"
                , progress =
                    if List.any (\ship -> ship.id == Carrier.carrierId && ship.wreckMark /= Nothing) s.ships then
                        "WRECK MARKED"

                    else
                        ""
                , advice = ""
                }

        Transit ->
            Just { label = "GATE A → GATE B", text = "Reach Gate B at any depth", progress = F.ratio (Mechanics.distance s s.home) 1000 |> Maybe.map (\km -> Text.toFixed 1 km ++ " km") |> Maybe.withDefault "Unknown range", advice = "The convoy is expecting you." }

        SubHunt ->
            Just { label = "HUNT OR WITHDRAW", text = "Surface at extraction to survive the patrol", progress = marked s, advice = "" }

        Convoy ->
            Just { label = "SINK THE CONVOY", text = "Find and sink the military transports", progress = marked s, advice = "" }

        Honeypot ->
            Just
                (if (s.honeypot |> Maybe.andThen .arrival) /= Nothing then
                    { label = "KEEP THEM ENGAGED", text = "Keep suspicion at 50% or higher until the area is clear.", progress = Text.toFixed 0 s.alert ++ "%", advice = "" }

                 else
                    { label = "DRAW OUT THE AIRCRAFT", text = "Surface away from the warships and draw the enemy to 100% suspicion.", progress = "", advice = "" }
                )

        _ ->
            case s.operation of
                Just o ->
                    if s.mission == Survey then
                        Just (survey s o)

                    else
                        case ( s.site, Operation.operationConditions s ) of
                            ( Just site, Just conditions ) ->
                                Just (rescue s o site conditions)

                            _ ->
                                Nothing

                Nothing ->
                    Just (ordinary s)


marked : World -> String
marked s =
    String.fromInt (List.length (List.filter (\ship -> ship.wreckMark /= Nothing) s.ships)) ++ " WRECK SITES"


survey : World -> Operation.Operation -> Reading
survey s o =
    let
        v : PatrolCriteria.SurveyCriteria
        v =
            PatrolCriteria.surveyCriteria

        camera : Bool
        camera =
            (s.difficulty |> Maybe.andThen .drone |> Maybe.withDefault True) && s.drone.mode /= Drone.Lost

        tally : String
        tally =
            String.fromInt (floor o.scan) ++ "/" ++ String.fromFloat v.scanSeconds

        prefix : String
        prefix =
            if o.active then
                "Scanning. "

            else if s.drone.mode == Drone.Lost then
                "ROV lost. "

            else
                ""

        instructions : String
        instructions =
            prefix ++ "Your sub scans automatically at " ++ String.fromFloat v.slowestKnots ++ "–" ++ String.fromFloat v.fastestKnots ++ " kn, within " ++ String.fromFloat v.horizontalRange ++ " m horizontally and " ++ String.fromFloat v.verticalRange ++ " m vertically. Slow passes add up."
    in
    { label = "SURVEY THE WRECK"
    , text =
        tally
            ++ " s scan"
            ++ (if camera then
                    " · " ++ String.fromInt (List.length o.photoAngles) ++ "/" ++ String.fromInt v.photographs ++ " camera angles"

                else
                    ""
               )
    , progress = tally
    , advice =
        o.find
            |> Maybe.andThen
                (\text ->
                    if String.isEmpty text then
                        Nothing

                    else
                        Just text
                )
            |> Maybe.withDefault instructions
    }


rescue : World -> Operation.Operation -> Site.Site -> Operation.Conditions -> Reading
rescue s o site c =
    let
        aboard : String
        aboard =
            String.fromInt o.rescued

        inLaunch : Int
        inLaunch =
            Maybe.withDefault 0 o.launchPassengers

        waiting : String
        waiting =
            if o.known then
                String.fromInt o.remaining

            else
                "?"
    in
    { label =
        if site.kind == Site.SurfaceCasualty then
            "RECOVER SURVIVORS"

        else
            "DIVER RESCUE"
    , text =
        aboard
            ++ " aboard · "
            ++ waiting
            ++ " awaiting rescue"
            ++ (if inLaunch > 0 then
                    " · " ++ String.fromInt inLaunch ++ " in the launch"

                else
                    ""
               )
    , progress =
        aboard
            ++ "/"
            ++ (if o.known then
                    String.fromInt (o.rescued + o.remaining + inLaunch)

                else
                    "?"
               )
    , advice =
        if o.completed then
            aboard ++ " survivors and the rescue team aboard. Surface at extraction."

        else if c.holding then
            if o.known then
                "Hold position. Transfers every " ++ String.fromFloat (Operation.rescueCriteria s).transferSeconds ++ " seconds."

            else
                "Hold position. Rescue team assessing the casualty…"

        else
            let
                r : PatrolCriteria.RescueCriteria
                r =
                    Operation.rescueCriteria s
            in
            "Hold " ++ String.fromFloat r.closestRange ++ "–" ++ String.fromFloat r.farthestRange ++ " m away · depth " ++ Text.toFixed 0 c.depth ++ " m ±" ++ String.fromFloat r.depthTolerance ++ " · ≤" ++ String.fromFloat r.fastestKnots ++ " kn"
    }


ordinary : World -> Reading
ordinary s =
    case s.mission of
        Recon ->
            let
                goal : String
                goal =
                    String.fromFloat s.patrol.photoGoal
            in
            { label = "PHOTOGRAPH THE CONVOY", text = "Photograph " ++ goal ++ " different merchant ships", progress = String.fromInt (List.length s.photos) ++ "/" ++ goal, advice = "" }

        Shadow ->
            let
                goal : String
                goal =
                    String.fromFloat s.patrol.trackGoal
            in
            { label = "LISTEN WITHOUT BEING SEEN", text = "Track quietly for " ++ goal ++ " seconds", progress = String.fromFloat (M.min s.patrol.trackGoal (toFloat (floor s.trackTime))) ++ "/" ++ goal, advice = "" }

        _ ->
            { label =
                if s.mission == Intercept then
                    interceptLabel s

                else
                    "LISTEN WITHOUT BEING SEEN"
            , text = (PatrolMission.briefing s.mission).short
            , progress = "0/1"
            , advice = ""
            }


interceptLabel : World -> String
interceptLabel s =
    let
        target : String
        target =
            s.ships
                |> List.filter (\ship -> ship.id == "cobalt")
                |> List.head
                |> Maybe.map .name
                |> Maybe.andThen
                    (\name ->
                        if String.isEmpty name then
                            Nothing

                        else
                            Just name
                    )
                |> Maybe.withDefault "MILITARY FREIGHTER"
    in
    "INTERCEPT " ++ String.toUpper target
