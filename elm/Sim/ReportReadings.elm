module Sim.ReportReadings exposing (encode)

{-| End-of-patrol facts and wording. The page adds the captain's personal line
and records lifetime totals in browser storage.
-}

import Json.Encode as E
import PatrolMission exposing (Mission(..))
import Sim.Debrief as Debrief
import Sim.EarlyEnd as EarlyEnd
import Sim.Extraction as Extraction
import Sim.Finite as F
import Sim.FleetTheater as Fleet
import Sim.Math as M
import Sim.PatrolReports as Reports
import Sim.PatrolTime as PatrolTime
import Sim.Ship exposing (Ship)
import Sim.Status exposing (Status(..))
import Sim.Vessel exposing (Kind(..), Side(..))
import Sim.World exposing (World)


type alias Totals =
    { ships : Int, submarines : Int, friendly : Int, hostile : Int }


tally : Ship -> Totals -> Totals
tally ship before =
    let
        counts : { friendly : Int, hostile : Int }
        counts =
            Fleet.countAfloat ship { friendly = before.friendly, hostile = before.hostile }

        total : Totals
        total =
            { before | friendly = counts.friendly, hostile = counts.hostile }
    in
    if ship.military == Just True && ship.side /= Just Friendly && ship.playerDamaged == Just True && M.isZero ship.hull then
        case ship.kind of
            Submarine ->
                { total | submarines = total.submarines + 1 }

            Surface _ ->
                { total | ships = total.ships + 1 }

    else
        total


operationVictory : World -> String
operationVictory s =
    case s.operation of
        Nothing ->
            "The intelligence is aboard. The crew is safe. Somewhere out there, the convoy sails on."

        Just o ->
            if s.mission == Survey then
                Maybe.withDefault "" o.find

            else
                String.fromInt o.rescued ++ " survivors brought home. " ++ String.fromInt o.dead ++ " lost before recovery. The rescue crew is safely aboard."


victory : World -> String
victory s =
    case s.convoy of
        Just _ ->
            "The hunter is down. The surviving convoy can continue."

        Nothing ->
            case s.mission of
                Tiebreaker ->
                    "Your fleet earned a two-vessel lead. You brought your sub and crew home."

                BigKahuna ->
                    "Solstice sank. You brought your sub and crew home."

                Transit ->
                    "Gate B reached. You crossed the patrol area and brought your crew through alive."

                Intercept ->
                    "The briefed freighter sank and your crew reached pickup."

                Convoy ->
                    "All three military transports sank. The sub and crew made it home."

                SubHunt ->
                    "You reached extraction alive. The sub and crew made it home."

                Recon ->
                    operationVictory s

                Shadow ->
                    operationVictory s

                UnderseaRescue ->
                    operationVictory s

                SurfaceRescue ->
                    operationVictory s

                Survey ->
                    operationVictory s

                Honeypot ->
                    if (s.honeypot |> Maybe.andThen .arrival) /= Nothing then
                        "Your crew held the enemy in the open. The relief flight cleared the area."

                    else
                        "Your crew cleared the enemy force before the relief flight was needed."

                Henhouse ->
                    operationVictory s


heading : Status -> String
heading status =
    case status of
        Won ->
            "Home, quietly."

        Compromised ->
            "A costly mistake."

        Expired ->
            "The window has closed."

        Patrol ->
            "The sea falls silent."

        Lost ->
            "The sea falls silent."

        Partial ->
            "The sea falls silent."

        Withdrawn ->
            "The sea falls silent."

        ConvoyLost ->
            "The sea falls silent."


clock : Float -> String
clock t =
    case F.ratio t 60 of
        Just minutes ->
            String.fromInt (floor minutes) ++ "m " ++ String.fromInt (floor (M.remainder t 60)) ++ "s"

        Nothing ->
            "Unknown time"


entryText : Debrief.Entry -> String
entryText entry =
    clock entry.time ++ " · " ++ entry.text


body : World -> String
body s =
    if s.status == Won then
        victory s

    else if s.cookoff then
        "A torpedo detonated aboard the submarine. The crew lost the sub."

    else if s.imploded then
        "Your pressure hull collapsed at " ++ String.fromInt (round s.depth) ++ " m."

    else if s.status == Compromised && s.mission == Honeypot then
        "Enemy suspicion fell below 50% before the area was clear. The enemy broke off the chase."

    else if s.status == Compromised then
        "A neutral vessel was lost. Your patrol has been recalled. Identify a silhouette before trusting a seeker."

    else if s.status == Expired then
        -- Only historical patrols can have ended on the mission clock.
        case s.search of
            Just _ ->
                "The extended patrol window closed. Command recalled the sub."

            Nothing ->
                "Command has recalled the patrol after 30 simulated minutes. Time compression is useful, but keep an eye on the clock."

    else
        "Your sub could take no more. A quieter speed, a little more water under the keel, or one fewer look might change the next patrol."


ending : { a | friendly : Int } -> Maybe String -> World -> { title : String, body : String }
ending afloat summary s =
    if s.status == Partial then
        { title = "Home, short of the goal.", body = Maybe.withDefault "" summary ++ " The crew is safe. Recorded as a partial success." }

    else if s.status == Withdrawn then
        { title = "Home, empty-handed.", body = "You ended the patrol at extraction before any part of the objective was met. The crew is safe." }

    else if s.mission == Honeypot && s.status == Compromised then
        { title = "The enemy broke off.", body = body s }

    else if s.mission == Honeypot && s.status == Won then
        { title = "The trap closed.", body = victory s }

    else if s.status == ConvoyLost then
        { title = "Convoy broken.", body = "Two more friendly ships went down after Plover." }

    else if s.status == Won && s.convoy /= Nothing then
        { title = "Convoy secured.", body = victory s }

    else if s.status == Expired && M.isZero s.battery && M.isZero s.fuel then
        { title = "Power exhausted.", body = "The sub could no longer power its systems. Command recalled the patrol." }

    else if s.mission == Tiebreaker && s.status == Expired && afloat.friendly < 2 then
        { title = "Fleet recalled.", body = "Fewer than two friendly vessels survived to earn extraction clearance." }

    else if s.status == Expired && (s.unpoweredSince |> Maybe.map (\since -> M.isZero s.fuel || s.time - PatrolTime.timestamp since >= 120) |> Maybe.withDefault False) then
        -- Recognize the old battery watch in reports restored from saves.
        { title = "Power exhausted.", body = "The sub could no longer power its systems. Command recalled the patrol." }

    else
        { title = heading s.status, body = body s }


encode : Maybe Reports.Finding -> World -> E.Value
encode finding s =
    let
        totals : Totals
        totals =
            List.foldl tally { ships = 0, submarines = 0, friendly = 0, hostile = 0 } s.ships

        afloat : { friendly : Int, hostile : Int }
        afloat =
            { friendly = totals.friendly, hostile = totals.hostile }

        summary : Maybe String
        summary =
            if s.status == Partial then
                EarlyEnd.partialSummary (Extraction.fromWorld s)

            else
                Nothing

        stat : String -> String -> E.Value
        stat label value =
            E.object [ ( "label", E.string label ), ( "value", E.string value ) ]

        details : E.Value
        details =
            if s.status == Partial && summary == Nothing then
                E.null

            else
                let
                    result : { title : String, body : String }
                    result =
                        ending afloat summary s

                    entries : List { time : Float, text : String }
                    entries =
                        s.debrief
                            ++ (if s.mission == Tiebreaker then
                                    [ { time = s.time, text = "Fleet action ended with " ++ String.fromInt afloat.friendly ++ " friendly and " ++ String.fromInt afloat.hostile ++ " hostile vessels afloat, excluding your sub." } ]

                                else
                                    []
                               )
                            ++ (finding |> Maybe.map (\f -> [ { time = s.time, text = f.title ++ ". " ++ f.reason } ]) |> Maybe.withDefault [])
                in
                E.object
                    [ ( "title", E.string result.title )
                    , ( "body", E.string result.body )
                    , ( "medal"
                      , if M.isZero (toFloat totals.submarines) then
                            E.null

                        else
                            E.string
                                (if totals.submarines >= 2 then
                                    "✦ Two-submarine patrol commendation"

                                 else
                                    "✦ Submarine patrol commendation"
                                )
                      )
                    , ( "stamp", finding |> Maybe.map (\f -> E.object [ ( "title", E.string f.title ), ( "angle", E.float f.angle ) ]) |> Maybe.withDefault E.null )
                    , ( "debrief", E.list (entryText >> E.string) entries )
                    , ( "stats"
                      , E.list identity
                            ([ stat "PATROL" (clock s.time), stat "HULL" (String.fromInt (round s.hull) ++ "%"), stat "PHOTOS" (String.fromInt (List.length s.photos)), stat "SUNK" (String.fromInt totals.ships ++ " ships · " ++ String.fromInt totals.submarines ++ " subs") ]
                                ++ (if s.mission == Honeypot || s.aircraftDowned /= Nothing then
                                        [ stat "AIRCRAFT" (String.fromInt (Maybe.withDefault 0 s.aircraftDowned) ++ " downed") ]

                                    else
                                        []
                                   )
                            )
                      )
                    ]
    in
    E.object
        ([ ( "victory", E.string (victory s) )
         , ( "kills", E.object [ ( "ships", E.int totals.ships ), ( "submarines", E.int totals.submarines ) ] )
         , ( "civiliansRescued"
           , E.int
                (if s.mission == SurfaceRescue then
                    Maybe.map .rescued s.operation |> Maybe.withDefault 0

                 else
                    0
                )
           )
         , ( "afloat", E.object [ ( "friendly", E.int afloat.friendly ), ( "hostile", E.int afloat.hostile ) ] )
         , ( "details", details )
         ]
            ++ (case s.aircraftDowned of
                    Just count ->
                        [ ( "aircraftDowned", E.int count ) ]

                    Nothing ->
                        []
               )
        )
