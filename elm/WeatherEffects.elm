module WeatherEffects exposing (calculate)

{-| Frame values for the sky, lightning and the game's visual effects.
The renderer owns the life of its meshes and uniform buffers.
-}

import BlastPresentation
import Json.Decode as D
import Json.Encode as E
import Sim.Combat as Combat
import Sim.Math as M
import Sim.SaveCodec exposing (andMap)


type alias Camera =
    { x : Float, y : Float, z : Float }


type alias Sky =
    { cycle : Float, rain : Float, wind : Float, sunlight : Float, moonlight : Float }


type alias Flash =
    { x : Float, y : Float, altitude : Float, age : Float, surface : Float, underwater : Bool }


type alias ChargeMotion =
    { depth : Float, delay : Float, totalDelay : Float, exploded : Bool, airTime : Maybe Float, airHeight : Maybe Float }


type alias Charge =
    { x : Float, y : Float, age : Float, motion : ChargeMotion }


type alias Shell =
    { fromX : Float, fromY : Float, x : Float, y : Float, delay : Float, total : Float }


calculate : (Float -> Float) -> (Float -> Float -> Float -> Float) -> D.Value -> E.Value
calculate exp hypot input =
    let
        decoder : D.Decoder E.Value
        decoder =
            D.field "kind" D.string
                |> D.andThen
                    (\kind ->
                        case kind of
                            "sky" ->
                                D.map4 sky
                                    (D.field "environment" skyDecoder)
                                    (D.field "underwater" D.bool)
                                    (D.field "now" D.float)
                                    (D.field "previous" D.float)

                            "lightningAge" ->
                                D.map2
                                    (\now time ->
                                        let
                                            age : Float
                                            age =
                                                now - time
                                        in
                                        E.bool (not (age < 0 || 20 < age))
                                    )
                                    (D.field "now" D.float)
                                    (D.field "time" D.float)

                            "pulse" ->
                                D.map (pulse exp) (D.field "age" D.float)

                            "altitude" ->
                                D.map (Combat.chargeAltitude >> E.float) (D.field "charge" chargeMotion)

                            "charge" ->
                                D.map3 charge
                                    (D.field "charge" chargeDecoder)
                                    (D.field "eye" cameraDecoder)
                                    (D.field "underwater" D.bool)

                            "trail" ->
                                D.map4 trail
                                    (D.field "charge" chargeDecoder)
                                    (D.field "altitude" D.float)
                                    (D.field "time" D.float)
                                    (D.field "count" D.int)

                            "flash" ->
                                D.map2 (flash exp hypot)
                                    (D.field "flash" flashDecoder)
                                    (D.field "eye" cameraDecoder)

                            "shell" ->
                                D.map shell (D.field "shell" shellDecoder)

                            _ ->
                                D.fail ("Unknown weather effect " ++ kind)
                    )
    in
    D.decodeValue decoder input |> Result.withDefault E.null


cameraDecoder : D.Decoder Camera
cameraDecoder =
    D.map3 Camera (D.field "x" D.float) (D.field "y" D.float) (D.field "z" D.float)


skyDecoder : D.Decoder Sky
skyDecoder =
    D.map5 Sky
        (D.field "cycle" D.float)
        (D.field "rain" D.float)
        (D.field "wind" D.float)
        (D.field "daylight" D.float)
        (D.field "moonLight" D.float)


sky : Sky -> Bool -> Float -> Float -> E.Value
sky environment underwater now previous =
    E.object
        [ ( "visualDt", E.float (M.clamp 0 0.25 (now - previous)) )
        , ( "wakeLight", E.float (0.12 + 0.83 * environment.sunlight + 0.2 * environment.moonlight) )
        , ( "lunarCos", E.float (cos (environment.cycle * 2 * pi)) )
        , ( "rainVisible", E.bool (not underwater && 0.02 < environment.rain) )
        , ( "rainSpeed", E.float (25 + environment.wind * 0.35) )
        , ( "rainOpacity", E.float (environment.rain * (0.18 + 0.1 * environment.sunlight)) )
        ]


pulse : (Float -> Float) -> Float -> E.Value
pulse exp age =
    if 1.4 < age then
        E.null

    else
        E.float
            (M.clamp 0
                1
                (exp (-age * 6)
                    + 0.85
                    * exp (negate (((age - 0.25) / 0.08) ^ 2))
                    + 0.55
                    * exp (negate (((age - 0.55) / 0.1) ^ 2))
                )
            )


chargeMotion : D.Decoder ChargeMotion
chargeMotion =
    D.map6 ChargeMotion
        (D.field "depth" D.float)
        (D.field "delay" D.float)
        (D.field "totalDelay" D.float)
        (D.field "exploded" D.bool)
        (D.maybe (D.field "airTime" D.float))
        (D.maybe (D.field "airHeight" D.float))


chargeDecoder : D.Decoder Charge
chargeDecoder =
    D.map4 Charge (D.field "x" D.float) (D.field "y" D.float) (D.field "age" D.float) chargeMotion


charge : Charge -> Camera -> Bool -> E.Value
charge event eye underwater =
    let
        altitude : Float
        altitude =
            Combat.chargeAltitude event.motion

        distance : Float
        distance =
            sqrt ((event.x - eye.x) ^ 2 + (altitude - eye.y) ^ 2 + (negate event.y - eye.z) ^ 2)

        plumeAge : Float
        plumeAge =
            event.age - event.motion.depth / 65

        plumeVisible : Bool
        plumeVisible =
            not underwater
                && event.motion.exploded
                && event.motion.depth
                < 105
                && (0 < plumeAge || M.isZero plumeAge)
                && plumeAge
                < 2.8

        nearWater : Bool
        nearWater =
            if underwater then
                altitude <= 1

            else
                -2 <= altitude

        range : Float
        range =
            if underwater then
                500

            else
                3000
    in
    E.object
        [ ( "altitude", E.float altitude )
        , ( "visible", E.bool ((plumeVisible || nearWater) && distance < range) )
        , ( "plumeVisible", E.bool plumeVisible )
        , ( "plumeAge", E.float plumeAge )
        , ( "plumeSize", E.float (24 - event.motion.depth * 0.12) )
        , ( "trailVisible", E.bool (underwater && altitude < 0) )
        ]


trail : Charge -> Float -> Float -> Int -> E.Value
trail event altitude time count =
    let
        point : Int -> E.Value
        point i =
            let
                n : Float
                n =
                    toFloat i

                angle : Float
                angle =
                    n * 2.399 + time * 0.7

                height : Float
                height =
                    n * 0.55

                spread : Float
                spread =
                    if event.motion.exploded then
                        event.age * (0.6 + n * 0.08)

                    else
                        0.55 + height * 0.035

                lift : Float
                lift =
                    if event.motion.exploded then
                        event.age * 4

                    else
                        0
            in
            E.list E.float [ cos angle * spread, M.min (negate altitude) (height + lift), sin angle * spread ]
    in
    E.list point (List.range 0 (count - 1))


flashDecoder : D.Decoder Flash
flashDecoder =
    D.succeed Flash
        |> andMap (D.field "x" D.float)
        |> andMap (D.field "y" D.float)
        |> andMap (D.field "altitude" D.float)
        |> andMap (D.field "age" D.float)
        |> andMap (D.field "surface" D.float)
        |> andMap (D.field "underwater" D.bool)


flash : (Float -> Float) -> (Float -> Float -> Float -> Float) -> Flash -> Camera -> E.Value
flash exp hypot event eye =
    case BlastPresentation.flashAt exp event.age (event.surface - event.altitude) event.underwater of
        Nothing ->
            E.null

        Just source ->
            let
                height : Float
                height =
                    event.altitude + source.lift

                distance : Float
                distance =
                    hypot (event.x - eye.x) (height - eye.y) (negate event.y - eye.z)

                attenuation : Float
                attenuation =
                    if event.underwater then
                        0.008

                    else
                        0.00065

                brightness : Float
                brightness =
                    source.intensity * exp (-distance * attenuation)
            in
            if brightness < 0.01 then
                E.null

            else
                E.object
                    [ ( "height", E.float height )
                    , ( "diameter", E.float source.diameter )
                    , ( "core", E.float (source.diameter * 0.4) )
                    , ( "haloOpacity", E.float brightness )
                    , ( "coreOpacity", E.float (brightness * brightness) )
                    , ( "weight", E.float (brightness / (1 + distance / 120)) )
                    , ( "intensity", E.float (5200 * source.intensity) )
                    ]


shellDecoder : D.Decoder Shell
shellDecoder =
    D.map6 Shell
        (D.field "fromX" D.float)
        (D.field "fromY" D.float)
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.field "delay" D.float)
        (D.field "total" D.float)


shell : Shell -> E.Value
shell event =
    let
        progress : Float
        progress =
            M.clamp 0 1 (1 - event.delay / event.total)

        falling : Bool
        falling =
            event.delay <= 0
    in
    E.object
        [ ( "x", E.float (event.fromX + (event.x - event.fromX) * progress) )
        , ( "y"
          , E.float
                (if falling then
                    2

                 else
                    12 * (1 - progress) + sin (progress * pi) * 80
                )
          )
        , ( "z", E.float (negate event.fromY - (event.y - event.fromY) * progress) )
        , ( "shell", E.bool (0 < event.delay) )
        , ( "splash", E.bool falling )
        , ( "age", E.float (negate event.delay) )
        ]
