module Sim.TransmissionReadings exposing (encode)

{-| Captions for every live page toggle combination. The worker owns hardware
availability; the page can choose immediately while its order is in flight.
-}

import Json.Encode as E
import Sim.Equipment as Equipment
import Sim.SonarTransmitters as Sonar


encode : Float -> E.Value
encode condition =
    let
        caption : Maybe Sonar.Profile -> Maybe Sonar.Profile -> E.Value
        caption scribbler painter =
            E.string (Sonar.notice { scribbler = scribbler, painter = painter } (0 < Equipment.operatingFraction condition))
    in
    E.object
        [ ( "off", caption Nothing Nothing )
        , ( "scribbler", caption (Just Sonar.Survey) Nothing )
        , ( "painter", caption Nothing (Just Sonar.Survey) )
        , ( "both", caption (Just Sonar.Survey) (Just Sonar.Survey) )
        ]
