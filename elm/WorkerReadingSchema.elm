module WorkerReadingSchema exposing (shape)

{-| Render and instrument readings checked before the page adopts a reply.
-}

import PageSchema exposing (Shape(..))
import PatrolViewSchema exposing (sideWords, vesselWords)
import Sim.Equipment as Equipment
import Sim.EquipmentReadings as EquipmentReadings


labelsFor : List String -> Shape
labelsFor keys =
    Record (List.map (\key -> ( key, Text )) keys)


environment : Shape
environment =
    Record
        [ ( "cloud", Number )
        , ( "rain", Number )
        , ( "storm", Number )
        , ( "waveScale", Number )
        , ( "waveSpeed", Number )
        , ( "wind", Number )
        , ( "visibility", Number )
        , ( "sampledAt", Optional Number )
        , ( "wavePhase", Optional Number )
        , ( "weather", Text )
        , ( "weatherId", Text )
        , ( "hour", Number )
        , ( "sunAltitude", Number )
        , ( "daylight", Number )
        , ( "twilight", Number )
        , ( "phase", Text )
        , ( "fog", Number )
        , ( "date", Text )
        , ( "holiday", Nullable (Words [ "christmas", "new-year" ]) )
        , ( "day", Number )
        , ( "cycle", Number )
        , ( "illumination", Number )
        , ( "moonDirection", Record [ ( "x", Number ), ( "y", Number ), ( "z", Number ) ] )
        , ( "clearLight", Number )
        , ( "moonLight", Number )
        , ( "sunDirection", Record [ ( "x", Number ), ( "y", Number ), ( "z", Number ) ] )
        , ( "opticalRange", Number )
        , ( "subVisualRange", Number )
        , ( "lightRange", Number )
        , ( "navigationLights", Flag )
        , ( "seaState", Number )
        , ( "flash", Number )
        ]


shape : Shape
shape =
    Record
        [ ( "contactDisplay"
          , Record
                [ ( "affiliations"
                  , Sequence
                        (Record
                            [ ( "id", Text )
                            , ( "label", Words [ "", "FRIENDLY", "HOSTILE", "PROBABLE FRIENDLY", "PROBABLE HOSTILE", "MILITARY", "NEUTRAL" ] )
                            , ( "sonar", Record [ ( "bearing", Number ), ( "range", Nullable Number ) ] )
                            , ( "estimate"
                              , Nullable
                                    (Record
                                        [ ( "x", Number )
                                        , ( "y", Number )
                                        , ( "major", Number )
                                        , ( "minor", Number )
                                        , ( "angle", Number )
                                        , ( "age", Number )
                                        , ( "hasFix", Flag )
                                        ]
                                    )
                              )
                            ]
                        )
                  )
                , ( "chart"
                  , Record
                        [ ( "observed", Sequence Text )
                        , ( "exact"
                          , Sequence
                                (Record
                                    [ ( "contact"
                                      , Record
                                            [ ( "id", Text )
                                            , ( "label", Text )
                                            , ( "name", Text )
                                            , ( "identified", Flag )
                                            , ( "kind", Words vesselWords )
                                            , ( "military", Flag )
                                            , ( "side", Optional (Words sideWords) )
                                            , ( "age", Number )
                                            , ( "range", Number )
                                            , ( "exact", Flag )
                                            , ( "x", Number )
                                            , ( "y", Number )
                                            , ( "depthEstimate", Optional Number )
                                            , ( "fix"
                                              , Record
                                                    [ ( "time", Number )
                                                    , ( "x", Number )
                                                    , ( "y", Number )
                                                    , ( "vx", Number )
                                                    , ( "vy", Number )
                                                    , ( "positionSigma", Number )
                                                    , ( "velocitySigma", Number )
                                                    , ( "maneuverSigma", Number )
                                                    ]
                                              )
                                            ]
                                      )
                                    , ( "affiliation", Words [ "", "FRIENDLY", "HOSTILE", "PROBABLE FRIENDLY", "PROBABLE HOSTILE", "MILITARY", "NEUTRAL" ] )
                                    , ( "estimate"
                                      , Nullable
                                            (Record
                                                [ ( "x", Number )
                                                , ( "y", Number )
                                                , ( "major", Number )
                                                , ( "minor", Number )
                                                , ( "angle", Number )
                                                , ( "age", Number )
                                                , ( "hasFix", Flag )
                                                ]
                                            )
                                      )
                                    ]
                                )
                          )
                        ]
                  )
                ]
          )
        , ( "report"
          , Record
                [ ( "victory", Text )
                , ( "kills", Record [ ( "ships", Number ), ( "submarines", Number ) ] )
                , ( "civiliansRescued", Number )
                , ( "aircraftDowned", Optional Number )
                , ( "afloat", Record [ ( "friendly", Number ), ( "hostile", Number ) ] )
                , ( "details"
                  , Nullable
                        (Record
                            [ ( "title", Text )
                            , ( "body", Text )
                            , ( "medal", Nullable Text )
                            , ( "stamp", Nullable (Record [ ( "title", Text ), ( "angle", Number ) ]) )
                            , ( "debrief", Sequence Text )
                            , ( "stats", Sequence (Record [ ( "label", Text ), ( "value", Text ) ]) )
                            ]
                        )
                  )
                ]
          )
        , ( "notices"
          , Record
                [ ( "hazards", Sequence (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                , ( "damage", Sequence (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                , ( "detectionPercent", Nullable Number )
                , ( "fleet", Nullable (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                , ( "hail", Flag )
                , ( "telegram", Nullable (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                , ( "air", Nullable (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                , ( "reports", Sequence (Record [ ( "id", Text ), ( "text", Text ), ( "critical", Optional Flag ) ]) )
                ]
          )
        , ( "transmission"
          , Record
                [ ( "off", Text )
                , ( "scribbler", Text )
                , ( "painter", Text )
                , ( "both", Text )
                ]
          )
        , ( "audio", Record [ ( "hushed", Flag ), ( "restClear", Flag ), ( "period", Nullable (Words [ "sleep", "breakfast", "coffee", "meal", "music", "lights-out" ]) ) ] )
        , ( "crew", Record [ ( "onAlert", Flag ), ( "offDutyAlert", Flag ) ] )
        , ( "watch"
          , Record
                [ ( "suspicion", Words [ "Under pursuit", "Searching", "Suspicious", "No suspicion" ] )
                , ( "threats"
                  , Sequence
                        (Record
                            [ ( "id", Number )
                            , ( "time", Number )
                            , ( "x", Number )
                            , ( "y", Number )
                            , ( "depth", Number )
                            , ( "speed", Number )
                            , ( "inboundRun", Flag )
                            , ( "arrival", Nullable Number )
                            , ( "fixes", Number )
                            , ( "activeAt", Number )
                            , ( "activeX", Number )
                            , ( "activeY", Number )
                            , ( "course", Nullable Number )
                            ]
                        )
                  )
                ]
          )
        , ( "equipment"
          , Record
                [ ( "outputs"
                  , Record
                        [ ( "sonar", Number )
                        , ( "tubes", Number )
                        , ( "periscope", Number )
                        , ( "deckgun", Number )
                        ]
                  )
                , ( "hullLabel", Text )
                , ( "systemLabels", labelsFor (List.map Equipment.systemKey Equipment.systems) )
                , ( "droneLabels", labelsFor EquipmentReadings.dronePartKeys )
                , ( "optics", Record [ ( "scope", Record [ ( "condition", Number ), ( "online", Flag ) ] ), ( "drone", Record [ ( "condition", Number ), ( "online", Flag ) ] ) ] )
                ]
          )
        , ( "alert", Record [ ( "seriousRepairs", Flag ) ] )
        , ( "plantDisplay", Record [ ( "status", Text ), ( "availableSpeed", Number ) ] )
        , ( "plant"
          , Record
                [ ( "generator", Number )
                , ( "battery", Number )
                , ( "propulsion"
                  , Record
                        [ ( "generator", Number )
                        , ( "drive", Number )
                        , ( "ahead", Number )
                        , ( "astern", Number )
                        , ( "chargeRate", Number )
                        , ( "assistDrain", Number )
                        ]
                  )
                , ( "routing", Words [ "", "CHARGING", "BATTERY FULL", "BATTERY OFFLINE", "CHARGE OFF", "ASSIST UNAVAILABLE", "BATTERY ASSIST ACTIVE", "BATTERY ASSIST READY" ] )
                ]
          )
        , ( "electrical", Optional (Record [ ( "blackout", Flag ), ( "critical", Flag ), ( "repairable", Flag ) ]) )
        , ( "viewMessages"
          , Record
                [ ( "scope"
                  , Record
                        [ ( "headline", Text )
                        , ( "detail", Text )
                        , ( "mastHint", Flag )
                        , ( "touchHint", Text )
                        ]
                  )
                , ( "gun"
                  , Record
                        [ ( "headline", Text )
                        , ( "detail", Text )
                        , ( "mastHint", Flag )
                        , ( "touchHint", Text )
                        ]
                  )
                , ( "tower"
                  , Record
                        [ ( "headline", Text )
                        , ( "detail", Text )
                        , ( "mastHint", Flag )
                        , ( "touchHint", Text )
                        ]
                  )
                , ( "drone"
                  , Record
                        [ ( "headline", Text )
                        , ( "detail", Text )
                        , ( "mastHint", Flag )
                        , ( "touchHint", Text )
                        ]
                  )
                ]
          )
        , ( "feeds"
          , Record
                [ ( "orbit", Flag )
                , ( "scope", Flag )
                , ( "tower", Flag )
                , ( "gun", Flag )
                , ( "drone", Flag )
                ]
          )
        , ( "finding", Nullable (Record [ ( "title", Text ), ( "angle", Number ), ( "reason", Text ) ]) )
        , ( "environment", environment )
        , ( "optics", Record [ ( "scopeWashed", Flag ) ] )
        , ( "lamp"
          , Record
                [ ( "selected", Nullable (Words [ "allied", "convoy" ]) )
                , ( "lit", Flag )
                , ( "copyPercent", Number )
                , ( "range", Number )
                , ( "hail", Nullable Text )
                , ( "pin", Nullable (Record [ ( "radius", Number ), ( "contact", Nullable Text ) ]) )
                ]
          )
        , ( "tubes", Record [ ( "port", Nullable Number ), ( "starboard", Nullable Number ), ( "next", Nullable (Words [ "port", "starboard" ]) ) ] )
        , ( "extraction"
          , Record
                [ ( "whenArmed", Record [ ( "ask", Flag ), ( "armed", Flag ) ] )
                , ( "whenDisarmed", Record [ ( "ask", Flag ), ( "armed", Flag ) ] )
                , ( "offered", Flag )
                , ( "partialCredit", Flag )
                , ( "partialSummary", Nullable Text )
                ]
          )
        , ( "gunTargets"
          , Sequence
                (Record
                    [ ( "id", Text )
                    , ( "name", Text )
                    , ( "meters", Number )
                    , ( "aircraft", Flag )
                    , ( "bearing", Number )
                    , ( "range", Number )
                    ]
                )
          )
        , ( "combat", Record [ ( "maxRun", Number ), ( "armingTime", Number ), ( "firingBearings", Sequence (Record [ ( "id", Text ), ( "bearing", Number ) ]) ) ] )
        , ( "drone"
          , Record
                [ ( "deployReason", Text )
                , ( "status"
                  , Record
                        [ ( "deployed", Flag )
                        , ( "distance", Number )
                        , ( "returnSpeed", Number )
                        , ( "outrunning", Flag )
                        , ( "canRecover", Flag )
                        , ( "warning", Text )
                        ]
                  )
                ]
          )
        , ( "operation"
          , Record
                [ ( "approach"
                  , Nullable
                        (Record
                            [ ( "x", Number )
                            , ( "y", Number )
                            , ( "depth", Number )
                            , ( "radius", Number )
                            ]
                        )
                  )
                , ( "conditions"
                  , Nullable
                        (Record
                            [ ( "range", Number )
                            , ( "depth", Number )
                            , ( "onStation", Flag )
                            , ( "holding", Flag )
                            ]
                        )
                  )
                , ( "criteria"
                  , Record
                        [ ( "closestRange", Number )
                        , ( "farthestRange", Number )
                        , ( "depthTolerance", Number )
                        , ( "fastestKnots", Number )
                        , ( "transferSeconds", Number )
                        ]
                  )
                ]
          )
        , ( "objective"
          , Nullable
                (Record
                    [ ( "label", Text )
                    , ( "text", Text )
                    , ( "progress", Text )
                    , ( "advice", Text )
                    ]
                )
          )
        , ( "pressure", Record [ ( "depthLimit", Number ), ( "level", Number ) ] )
        , ( "soundings"
          , Record
                [ ( "boat"
                  , Record
                        [ ( "waterDepth", Number )
                        , ( "referenceDepth", Number )
                        , ( "belowKeel", Number )
                        , ( "keelOffset", Number )
                        ]
                  )
                , ( "drone"
                  , Record
                        [ ( "waterDepth", Number )
                        , ( "referenceDepth", Number )
                        , ( "belowKeel", Number )
                        , ( "keelOffset", Number )
                        ]
                  )
                ]
          )
        , ( "recon"
          , Record
                [ ( "footprint", Number )
                , ( "settled", Flag )
                , ( "panel"
                  , Record
                        [ ( "phase", Text )
                        , ( "title", Text )
                        , ( "detail", Text )
                        , ( "progress", Number )
                        , ( "canRequest", Flag )
                        , ( "cooldownRemaining", Number )
                        , ( "linkLabel", Text )
                        ]
                  )
                ]
          )
        ]
