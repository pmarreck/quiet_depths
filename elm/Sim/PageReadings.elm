module Sim.PageReadings exposing (extraction, fields)

{-| Rules the page displays, computed beside the patrol and sent separately
from its save. The page holds only presentation state and chooses a reading.
-}

import Json.Encode as E
import Sim.EarlyEnd as EarlyEnd
import Sim.Extraction as Extraction
import Sim.World exposing (World)


fields : World -> List ( String, E.Value )
fields s =
    [ ( "readings", E.object [ ( "extraction", extraction (Extraction.fromWorld s) ) ] ) ]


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
