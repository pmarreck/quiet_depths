module Sim.PlantDisplay exposing (encode)

{-| The power-source status and speed the operator can request.
-}

import Json.Encode as E
import Sim.Math as M
import Sim.PowerPlant as Plant
import Sim.World exposing (World)


encode : World -> E.Value
encode s =
    let
        output : Plant.Propulsion
        output =
            Plant.propulsion s

        routing : String
        routing =
            Plant.dieselRoutingStatus s output

        source : String
        source =
            if s.engine == Plant.Diesel then
                if 14 < s.depth then
                    "INTAKE SUBMERGED"

                else if M.isZero s.fuel then
                    "NO FUEL"

                else if M.isZero output.generator then
                    "GENERATOR / FUEL OFFLINE"

                else if s.depth <= 1 then
                    "SURFACE DIESEL"

                else
                    "SNORKEL DIESEL"

            else if 0 < Plant.batteryOutput s then
                "BATTERY POWER"

            else
                "BATTERY UNAVAILABLE"
    in
    E.object
        [ ( "status"
          , E.string
                (source
                    ++ (if routing == "" then
                            ""

                        else
                            " · " ++ routing
                       )
                )
          )
        , ( "availableSpeed"
          , E.float
                (if s.silent then
                    M.min 3 output.ahead

                 else
                    output.ahead
                )
          )
        ]
