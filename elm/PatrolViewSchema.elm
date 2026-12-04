module PatrolViewSchema exposing (droneModeWords, shape, sideWords, sightingWords, statusWords, vesselWords)

{-| The fields from a patrol snapshot used by chart and sonar readers.
-}

import PageSchema exposing (Shape(..))
import Sim.Vessel as Vessel


sideWords : List String
sideWords =
    [ "friendly", "hostile" ]


vesselWords : List String
vesselWords =
    List.map Vessel.kindName Vessel.kinds


sightingWords : List String
sightingWords =
    [ "visual", "passive", "active", "lights", "lamp", "satellite" ]


droneModeWords : List String
droneModeWords =
    [ "stowed", "remote", "return", "lost" ]


statusWords : List String
statusWords =
    [ "patrol", "won", "lost", "partial", "withdrawn", "compromised", "expired", "convoy-lost" ]


contact : Shape
contact =
    Record
        [ ( "id", Text )
        , ( "label", Text )
        , ( "x", Number )
        , ( "y", Number )
        , ( "range", Number )
        , ( "bearing", Number )
        , ( "confidence", Number )
        , ( "age", Number )
        , ( "identified", Optional Flag )
        , ( "name", Optional Text )
        , ( "side", Optional (Words sideWords) )
        , ( "probableSide", Optional (Words sideWords) )
        , ( "kind", Optional (Words vesselWords) )
        , ( "military", Optional Flag )
        , ( "method", Optional (Words sightingWords) )
        , ( "fix"
          , Optional
                (Record
                    [ ( "x", Number )
                    , ( "y", Number )
                    , ( "time", Number )
                    , ( "vx", Optional Number )
                    , ( "vy", Optional Number )
                    , ( "positionSigma", Optional Number )
                    , ( "velocitySigma", Optional Number )
                    , ( "maneuverSigma", Optional Number )
                    , ( "source", Optional Text )
                    ]
                )
          )
        , ( "sweepArea"
          , Optional
                (Record
                    [ ( "x", Number )
                    , ( "y", Number )
                    , ( "size", Number )
                    , ( "time", Number )
                    ]
                )
          )
        , ( "passiveAt", Optional Number )
        , ( "passiveBearing", Optional Number )
        , ( "passiveX", Optional Number )
        , ( "passiveY", Optional Number )
        , ( "depthEstimate", Optional Number )
        , ( "courseEstimated", Optional Flag )
        ]


ship : Shape
ship =
    Record
        [ ( "id", Text )
        , ( "name", Text )
        , ( "kind", Words vesselWords )
        , ( "military", Flag )
        , ( "side", Optional (Words sideWords) )
        , ( "hull", Number )
        , ( "x", Number )
        , ( "y", Number )
        , ( "depth", Optional Number )
        , ( "heading", Number )
        , ( "speed", Number )
        , ( "wreckMark", Optional (Record [ ( "x", Number ), ( "y", Number ), ( "observed", Flag ) ]) )
        ]


torpedoTrack : Shape
torpedoTrack =
    Record
        [ ( "id", Number )
        , ( "time", Number )
        , ( "x", Number )
        , ( "y", Number )
        , ( "depth", Number )
        , ( "speed", Number )
        , ( "inboundRun", Flag )
        , ( "fixes", Number )
        , ( "activeAt", Number )
        , ( "activeX", Number )
        , ( "activeY", Number )
        , ( "course", Nullable Number )
        ]


lampEstimate : Shape
lampEstimate =
    Record
        [ ( "text", Text )
        , ( "x", Number )
        , ( "y", Number )
        , ( "radius", Number )
        , ( "time", Number )
        , ( "sender", Text )
        , ( "number", Number )
        ]


position : Shape
position =
    Record [ ( "x", Number ), ( "y", Number ) ]


shape : Shape
shape =
    Record
        [ ( "status", Words statusWords )
        , ( "patrol", Record [ ( "seed", Number ) ] )
        , ( "time", Number )
        , ( "x", Number )
        , ( "y", Number )
        , ( "depth", Number )
        , ( "heading", Number )
        , ( "pitch", Number )
        , ( "pingAge", Number )
        , ( "scope", Flag )
        , ( "scopeAngle", Number )
        , ( "scopeTravel", Optional Number )
        , ( "wavePhase", Optional Number )
        , ( "mission", Text )
        , ( "phase", Text )
        , ( "blackoutFix", Optional (Record [ ( "x", Number ), ( "y", Number ), ( "time", Number ) ]) )
        , ( "lightning", Sequence (Record [ ( "time", Number ), ( "x", Number ), ( "y", Number ) ]) )
        , ( "systems", Record [ ( "sonar", Number ), ( "periscope", Number ) ] )
        , ( "imagers", Record [ ( "scribbler", Nullable (Words [ "survey", "detail" ]) ), ( "painter", Nullable (Words [ "survey", "detail" ]) ) ] )
        , ( "contacts", Sequence contact )
        , ( "ships", Sequence ship )
        , ( "torpedoTracks", Sequence torpedoTrack )
        , ( "soundBearings"
          , Sequence
                (Record
                    [ ( "x", Number )
                    , ( "y", Number )
                    , ( "bearing", Number )
                    , ( "time", Number )
                    , ( "kind", Text )
                    ]
                )
          )
        , ( "route", Nullable (Record [ ( "x", Number ), ( "y", Number ), ( "radius", Optional Number ) ]) )
        , ( "home", position )
        , ( "departure", Optional position )
        , ( "site"
          , Nullable
                (Record
                    [ ( "x", Number )
                    , ( "y", Number )
                    , ( "depth", Number )
                    , ( "name", Text )
                    ]
                )
          )
        , ( "search"
          , Optional
                (Record
                    [ ( "x", Number )
                    , ( "y", Number )
                    , ( "radius", Number )
                    , ( "located", Flag )
                    ]
                )
          )
        , ( "battle"
          , Optional
                (Record
                    [ ( "areas"
                      , Sequence
                            (Record
                                [ ( "x", Number )
                                , ( "y", Number )
                                , ( "radius", Number )
                                , ( "label", Text )
                                ]
                            )
                      )
                    ]
                )
          )
        , ( "convoy", Optional (Record [ ( "pin", Nullable lampEstimate ) ]) )
        , ( "drone", Record [ ( "mode", Words droneModeWords ), ( "x", Number ), ( "y", Number ) ] )
        , ( "environment"
          , Record
                [ ( "startDay", Number )
                , ( "chartSeed", Optional Number )
                , ( "startHour", Number )
                , ( "startWeather", Text )
                , ( "changing", Flag )
                , ( "seed", Number )
                ]
          )
        ]
