module Sim.PageReadings exposing (encode, extraction, fields)

{-| Rules the page displays, computed beside the patrol and sent separately
from its save. The page holds only presentation state and chooses a reading.
-}

import Json.Encode as E
import Sim.Combat as Combat
import Sim.DroneOrders as DroneOrders
import Sim.EarlyEnd as EarlyEnd
import Sim.Extraction as Extraction
import Sim.Torpedo as Torpedo
import Sim.World exposing (World)


fields : World -> List ( String, E.Value )
fields s =
    [ ( "readings", encode s ) ]


encode : World -> E.Value
encode s =
    E.object
        [ ( "extraction", extraction (Extraction.fromWorld s) )
        , ( "combat", combat s )
        , ( "drone", E.object [ ( "deployReason", E.string (DroneOrders.droneDeployReason s) ) ] )
        ]


combat : World -> E.Value
combat s =
    E.object
        [ ( "maxRun", E.float Torpedo.maxRun )
        , ( "armingTime", E.float Torpedo.armingTime )
        , ( "firingBearings"
          , E.list
                (\contact ->
                    E.object
                        [ ( "id", E.string contact.id )
                        , ( "bearing", E.float (Combat.firingBearing s contact) )
                        ]
                )
                s.contacts
          )
        ]


extraction : EarlyEnd.Extraction s q ph o -> E.Value
extraction s =
    let
        prompt : { ask : Bool, armed : Bool } -> E.Value
        prompt value =
            E.object [ ( "ask", E.bool value.ask ), ( "armed", E.bool value.armed ) ]
    in
    E.object
        [ ( "whenArmed", prompt (EarlyEnd.extractionPrompt True s) )
        , ( "whenDisarmed", prompt (EarlyEnd.extractionPrompt False s) )
        , ( "offered", E.bool (EarlyEnd.earlyEndOffered s) )
        , ( "partialCredit", E.bool (EarlyEnd.partialCredit s) )
        , ( "partialSummary", EarlyEnd.partialSummary s |> Maybe.map E.string |> Maybe.withDefault E.null )
        ]
