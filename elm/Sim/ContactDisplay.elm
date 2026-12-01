module Sim.ContactDisplay exposing (encode, encodeExact)

{-| Contact affiliations and the omniscient chart's selection. The page chooses
its live chart setting and paints the positions supplied by the worker.
-}

import Json.Encode as E
import Sim.FleetTheater as Fleet
import Sim.TrackEstimates as Tracks
import Sim.Vessel as Vessel
import Sim.World exposing (World)


encodeExact : Tracks.ExactPosition -> E.Value
encodeExact p =
    E.object
        ([ ( "id", E.string p.id )
         , ( "label", E.string "LIVE" )
         , ( "name", E.string p.name )
         , ( "identified", E.bool True )
         , ( "kind", E.string (Vessel.kindName p.kind) )
         , ( "age", E.float 0 )
         , ( "range", E.float 1 )
         , ( "exact", E.bool True )
         , ( "x", E.float p.x )
         , ( "y", E.float p.y )
         , ( "fix", E.object [ ( "time", E.float p.time ), ( "x", E.float p.x ), ( "y", E.float p.y ), ( "vx", E.float p.vx ), ( "vy", E.float p.vy ), ( "positionSigma", E.float 0 ), ( "velocitySigma", E.float 0 ), ( "maneuverSigma", E.float 0 ) ] )
         ]
            ++ List.filterMap identity
                [ Maybe.map (\m -> ( "military", E.bool m )) p.military
                , Maybe.map (\side -> ( "side", E.string (Vessel.sideName side) )) p.side
                , Maybe.map (\depth -> ( "depthEstimate", E.float depth )) p.depthEstimate
                ]
        )


encode : World -> E.Value
encode s =
    let
        projected : List Tracks.ChartContact
        projected =
            Tracks.chartContacts { omniscientChart = True, searching = s.search /= Nothing, contacts = s.contacts, ships = s.ships, time = s.time }

        parts : { observed : List String, exact : List E.Value }
        parts =
            List.foldr
                (\entry acc ->
                    case entry of
                        Tracks.Observed contact ->
                            { acc | observed = contact.id :: acc.observed }

                        Tracks.Exact p ->
                            { acc
                                | exact =
                                    E.object
                                        [ ( "contact", encodeExact p )
                                        , ( "affiliation", E.string (Fleet.affiliation { side = p.side, probableSide = Nothing, military = p.military, identified = Just True }) )
                                        ]
                                        :: acc.exact
                            }
                )
                { observed = [], exact = [] }
                projected
    in
    E.object
        [ ( "affiliations", E.list (\c -> E.object [ ( "id", E.string c.id ), ( "label", E.string (Fleet.affiliation c) ) ]) s.contacts )
        , ( "chart", E.object [ ( "observed", E.list E.string parts.observed ), ( "exact", E.list identity parts.exact ) ] )
        ]
