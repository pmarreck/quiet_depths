module SeaShading exposing (lightDecoder, shader)

{-| Surface wave constants and attenuation used to shade render cameras.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.SurfaceMotion as Motion
import Sim.Text as Text


lightDecoder : D.Decoder E.Value
lightDecoder =
    D.map4 light
        (D.field "depth" D.float)
        (D.at [ "environment", "daylight" ] D.float)
        (D.at [ "environment", "cloud" ] D.float)
        (D.at [ "environment", "sunAltitude" ] D.float)


light : Float -> Float -> Float -> Float -> E.Value
light depth daylight cloud sunAltitude =
    let
        meters : Float
        meters =
            M.max 0 depth

        diffuse : Float
        diffuse =
            daylight * (1 - 0.52 * cloud)
    in
    E.object
        [ ( "red", E.float (diffuse * M.exp (-0.12 * meters)) )
        , ( "green", E.float (diffuse * M.exp (-0.045 * meters)) )
        , ( "blue", E.float (diffuse * M.exp (-0.023 * meters)) )
        , ( "direct", E.float (daylight * sqrt (M.max 0 sunAltitude) * (1 - cloud) ^ 2) )
        ]


shader : String
shader =
    "vec3 seaSample(vec2 p){vec3 s=vec3(0.);"
        ++ String.concat (List.indexedMap waveSource Motion.waveComponents)
        ++ "return s*waveScale;}"


waveSource : Int -> Motion.Wave -> String
waveSource index wave =
    let
        phase : String
        phase =
            "phase" ++ String.fromInt index

        number : Float -> String
        number =
            Text.toFixed 3
    in
    "float "
        ++ phase
        ++ "=p.x*"
        ++ number wave.kx
        ++ "+p.y*"
        ++ number wave.ky
        ++ "+wavePhase*"
        ++ number wave.omega
        ++ ";s+="
        ++ number wave.amplitude
        ++ "*vec3(sin("
        ++ phase
        ++ "),cos("
        ++ phase
        ++ ")*"
        ++ number wave.kx
        ++ ",cos("
        ++ phase
        ++ ")*"
        ++ number wave.ky
        ++ ");"
