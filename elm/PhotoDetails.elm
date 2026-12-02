module PhotoDetails exposing (Metadata, text)

{-| Camera and timing details shared by the gallery and the open photograph.
-}

import Sim.Math as Math
import UiText exposing (compass)


type alias Metadata =
    { source : String
    , takenAt : Float
    , receivedAt : Maybe Float
    , bearing : Float
    , depth : Float
    , coverage : Maybe Float
    , night : Bool
    }


captureName : String -> String
captureName source =
    case source of
        "scope" ->
            "PERISCOPE"

        "drone" ->
            "ROV CAMERA"

        _ ->
            "ORBITAL RECON"


recordedTime : Float -> String
recordedTime seconds =
    String.fromInt (floor (seconds / 60))
        ++ "m "
        ++ String.fromInt (floor (Math.remainder seconds 60))
        ++ "s"


location : Metadata -> String
location p =
    if p.source == "satellite" then
        Maybe.withDefault "COVERAGE UNKNOWN" (Maybe.map (\n -> String.fromInt (round (n * 100)) ++ "% COVERAGE") p.coverage)
            ++ (if p.night then
                    " · LIGHTS ONLY"

                else
                    ""
               )

    else
        compass p.bearing ++ "° · " ++ String.fromInt (round p.depth) ++ " m"


text : Metadata -> String
text photo =
    captureName photo.source
        ++ " · CAPTURE "
        ++ recordedTime photo.takenAt
        ++ Maybe.withDefault "" (Maybe.map (\time -> " · RECEIVED " ++ recordedTime time) photo.receivedAt)
        ++ " · "
        ++ location photo
