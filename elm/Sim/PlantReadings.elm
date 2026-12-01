module Sim.PlantReadings exposing (encode, propulsion)

{-| Available power and routing, computed alongside each patrol snapshot.
-}

import Json.Encode as E
import Sim.PowerPlant as Plant
import Sim.World exposing (World)


encode : World -> E.Value
encode s =
    let
        output : Plant.Propulsion
        output =
            Plant.propulsion s
    in
    E.object
        [ ( "generator", E.float (Plant.generatorOutput s) )
        , ( "battery", E.float (Plant.batteryOutput s) )
        , ( "propulsion", propulsion output )
        , ( "routing", E.string (Plant.dieselRoutingStatus s output) )
        ]


propulsion : Plant.Propulsion -> E.Value
propulsion p =
    E.object
        [ ( "generator", E.float p.generator )
        , ( "drive", E.float p.drive )
        , ( "ahead", E.float p.ahead )
        , ( "astern", E.float p.astern )
        , ( "chargeRate", E.float p.chargeRate )
        , ( "assistDrain", E.float p.assistDrain )
        ]
