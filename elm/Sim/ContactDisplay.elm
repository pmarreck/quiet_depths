module Sim.ContactDisplay exposing (encode, encodeChartFace, encodeEstimate, encodeExact, encodeSonar)

{-| The sonar marks and plotted estimates, contact affiliations, and the
omniscient chart's selection. The page paints these worker readings.
-}

import Json.Encode as E
import Sim.Contact exposing (Contact)
import Sim.ContactReadings as Readings
import Sim.FleetTheater as Fleet
import Sim.TrackEstimates as Tracks
import Sim.Vessel as Vessel
import Sim.World exposing (World)


chartFace : { label : String, identified : Bool, age : Float, range : Float, exact : Bool }
chartFace =
    { label = "LIVE", identified = True, age = 0, range = 1, exact = True }


encodeChartFace : E.Value
encodeChartFace =
    E.object
        [ ( "label", E.string chartFace.label )
        , ( "identified", E.bool chartFace.identified )
        , ( "age", E.float chartFace.age )
        , ( "range", E.float chartFace.range )
        , ( "exact", E.bool chartFace.exact )
        ]


encodeExact : Tracks.ExactPosition -> E.Value
encodeExact p =
    E.object
        ([ ( "id", E.string p.id )
         , ( "label", E.string chartFace.label )
         , ( "name", E.string p.name )
         , ( "identified", E.bool chartFace.identified )
         , ( "kind", E.string (Vessel.kindName p.kind) )
         , ( "age", E.float chartFace.age )
         , ( "range", E.float chartFace.range )
         , ( "exact", E.bool chartFace.exact )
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


encodeEstimate : Maybe Readings.Estimate -> E.Value
encodeEstimate estimate =
    estimate
        |> Maybe.map (\e -> E.object [ ( "x", E.float e.x ), ( "y", E.float e.y ), ( "major", E.float e.major ), ( "minor", E.float e.minor ), ( "angle", E.float e.angle ), ( "age", E.float e.age ), ( "hasFix", E.bool e.hasFix ) ])
        |> Maybe.withDefault E.null


encodeSonar : { bearing : Float, range : Maybe Float } -> E.Value
encodeSonar reading =
    E.object [ ( "bearing", E.float reading.bearing ), ( "range", Maybe.map E.float reading.range |> Maybe.withDefault E.null ) ]


observedContact : World -> Contact -> E.Value
observedContact s c =
    let
        reading : Readings.Contact { id : String }
        reading =
            Tracks.readingContact c
    in
    E.object
        [ ( "id", E.string c.id )
        , ( "label", E.string (Fleet.affiliation c) )
        , ( "sonar", encodeSonar (Readings.sonarReading s reading) )
        , ( "estimate", encodeEstimate (Readings.estimateAt (Just reading) s.time) )
        ]


exactEstimate : Tracks.ExactPosition -> E.Value
exactEstimate p =
    let
        reading : Readings.Contact {}
        reading =
            { x = p.x
            , y = p.y
            , range = 1
            , bearing = 0
            , confidence = 0
            , age = 0
            , fix = Just { x = p.x, y = p.y, time = p.time, vx = p.vx, vy = p.vy, positionSigma = 0, velocitySigma = 0, maneuverSigma = 0 }
            }
    in
    encodeEstimate (Readings.estimateAt (Just reading) p.time)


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
                                        , ( "estimate", exactEstimate p )
                                        ]
                                        :: acc.exact
                            }
                )
                { observed = [], exact = [] }
                projected
    in
    E.object
        [ ( "affiliations", E.list (observedContact s) s.contacts )
        , ( "chart", E.object [ ( "observed", E.list E.string parts.observed ), ( "exact", E.list identity parts.exact ) ] )
        ]
