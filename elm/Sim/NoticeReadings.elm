module Sim.NoticeReadings exposing (encode)

{-| Patrol notice facts. Live page controls choose the display context, while
report freshness, hazards and sortie eligibility stay beside the patrol.
-}

import Json.Encode as E
import PatrolMission exposing (Mission(..))
import Sim.AirSupport exposing (Aircraft, Sortie(..))
import Sim.AircraftPhase as Aircraft
import Sim.ConvoySaves exposing (StationMessage(..), stationLamp)
import Sim.Math as M
import Sim.PatrolPhase exposing (Phase(..))
import Sim.PatrolReports exposing (Report)
import Sim.Pressure as Pressure
import Sim.Ship exposing (Ship)
import Sim.SignalLamp as SignalLamp
import Sim.WatchWarnings as Warnings
import Sim.World exposing (World)


type alias Notice =
    { id : String, text : String, critical : Maybe Bool }


notice : String -> String -> Notice
notice id text =
    { id = id, text = text, critical = Nothing }


encodeNotice : Notice -> E.Value
encodeNotice n =
    E.object
        ([ ( "id", E.string n.id ), ( "text", E.string n.text ) ]
            ++ (n.critical |> Maybe.map (\flag -> [ ( "critical", E.bool flag ) ]) |> Maybe.withDefault [])
        )


maybeNotice : Maybe Notice -> E.Value
maybeNotice =
    Maybe.map encodeNotice >> Maybe.withDefault E.null


fresh : Float -> Report -> Bool
fresh now report =
    now - report.time < 18


fromSender : String -> Ship -> Bool
fromSender sender ship =
    ship.id == sender


flying : Aircraft -> Bool
flying plane =
    plane.hull
        > 0
        && (case plane.phase of
                Aircraft.Takeoff ->
                    True

                Aircraft.Approach ->
                    True

                Aircraft.Search ->
                    True

                Aircraft.Attack ->
                    True

                Aircraft.Egress ->
                    True

                Aircraft.Return ->
                    False

                Aircraft.Down ->
                    False

                Aircraft.Gone ->
                    False
           )


encode : World -> E.Value
encode s =
    let
        level : Int
        level =
            Pressure.pressureLevel s

        pressure : Maybe Notice
        pressure =
            if level > 0 then
                Just
                    { id = "pressure"
                    , text =
                        (if level == 2 then
                            "Critical · implosion risk"

                         else
                            "Pressure alarm"
                        )
                            ++ " · Rise above "
                            ++ String.fromFloat (Pressure.depthLimit s)
                            ++ " m"
                    , critical = Just (level == 2)
                    }

            else
                Nothing

        warningNotices : List Notice
        warningNotices =
            case s.watchWarnings of
                Nothing ->
                    []

                Just warning ->
                    List.filterMap identity
                        [ if warning.bottom then
                            Just { id = "bottom-clearance", text = Warnings.bottomCall, critical = Just True }

                          else
                            Nothing
                        , Warnings.batteryCall warning.battery |> Maybe.map (\text -> { id = "battery-reserve", text = text, critical = Just (warning.battery == Warnings.Critical) })
                        ]

        pin : Maybe SignalLamp.Estimate
        pin =
            Maybe.andThen .pin s.convoy

        telegramId : Maybe String
        telegramId =
            pin |> Maybe.map (\p -> "telegram-" ++ String.fromFloat p.number)

        recent : { reports : List Notice, hail : Bool, telegram : Bool }
        recent =
            List.foldr
                (\report acc ->
                    if fresh s.time report then
                        { reports = notice report.id report.text :: acc.reports
                        , hail = acc.hail || report.id == "convoy-hail" || report.id == "allied-hail"
                        , telegram = acc.telegram || Just report.id == telegramId
                        }

                    else
                        acc
                )
                { reports = [], hail = False, telegram = False }
                s.reports

        hail : Bool
        hail =
            not recent.hail
                && (case stationLamp s of
                        Just (AlliedSignal message) ->
                            not message.delivered

                        Just (ConvoySignal message) ->
                            not message.delivered

                        Nothing ->
                            False
                   )

        telegram : Maybe Notice
        telegram =
            if recent.telegram then
                Nothing

            else
                pin
                    |> Maybe.andThen
                        (\p ->
                            s.ships
                                |> List.filter (fromSender p.sender)
                                |> List.head
                                |> Maybe.map (\ship -> notice ("telegram-" ++ String.fromFloat p.number) ("TELEGRAM " ++ String.fromFloat p.number ++ " · " ++ String.toUpper ship.name ++ " · " ++ p.text ++ " FROM US · estimate on chart"))
                        )

        air : Maybe Notice
        air =
            case s.airSupport.status of
                Arming ->
                    Just (notice "air" ("Air support preparing · " ++ String.fromFloat (M.max 0 (toFloat (ceiling (Maybe.withDefault 0 s.airSupport.launchAt - s.time)))) ++ " s"))

                Airborne ->
                    if List.any flying s.aircraft then
                        Just (notice "air" "Aircraft airborne")

                    else
                        Nothing

                Idle ->
                    Nothing

                Spent ->
                    Nothing
    in
    E.object
        [ ( "hazards", E.list encodeNotice ((pressure |> Maybe.map List.singleton |> Maybe.withDefault []) ++ warningNotices) )
        , ( "damage"
          , E.list encodeNotice
                (List.filterMap identity
                    [ if s.fuelFire > 0 then
                        Just { id = "fuel-fire", text = "Fuel fire · Assign damage control", critical = Just True }

                      else
                        Nothing
                    , if s.fuelLeak > 0 then
                        Just (notice "fuel-leak" "Fuel tank leaking · Assign damage control")

                      else
                        Nothing
                    , if s.flood > 0 then
                        Just (notice "flood" "Taking on water")

                      else
                        Nothing
                    , if s.repair > 0 then
                        Just (notice "repair" "Damage control working")

                      else
                        Nothing
                    ]
                )
          )
        , ( "detectionPercent"
          , if s.alert >= 12 then
                E.int (round s.alert)

            else
                E.null
          )
        , ( "fleet"
          , maybeNotice
                (if s.mission == Tiebreaker && s.phase == Extract then
                    Just (notice "fleet-clearance" "Fleet lead confirmed · extraction open")

                 else
                    Nothing
                )
          )
        , ( "hail", E.bool hail )
        , ( "telegram", maybeNotice telegram )
        , ( "air", maybeNotice air )
        , ( "reports", E.list encodeNotice recent.reports )
        ]
