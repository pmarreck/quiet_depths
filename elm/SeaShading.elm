module SeaShading exposing (ColumnLight, columnLight, lightDecoder, shader)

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


type alias ColumnLight =
    { red : Float, green : Float, blue : Float, direct : Float }


columnLight : Float -> Float -> Float -> Float -> ColumnLight
columnLight depth daylight cloud sunAltitude =
    let
        meters : Float
        meters =
            M.max 0 depth

        diffuse : Float
        diffuse =
            daylight * (1 - 0.52 * cloud)
    in
    ColumnLight
        (diffuse * M.exp (-0.12 * meters))
        (diffuse * M.exp (-0.045 * meters))
        (diffuse * M.exp (-0.023 * meters))
        (daylight * sqrt (M.max 0 sunAltitude) * (1 - cloud) ^ 2)


light : Float -> Float -> Float -> Float -> E.Value
light depth daylight cloud sunAltitude =
    let
        color : ColumnLight
        color =
            columnLight depth daylight cloud sunAltitude
    in
    E.object
        [ ( "red", E.float color.red )
        , ( "green", E.float color.green )
        , ( "blue", E.float color.blue )
        , ( "direct", E.float color.direct )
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
