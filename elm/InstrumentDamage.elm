module InstrumentDamage exposing (glassDecoder, lensFilter, signalOpacity)

{-| Glass fractures, echo brightness and lens effects share the displayed
instrument's health. The browser draws the returned paths and sets the filter.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Text as Text


type alias Point =
    ( Float, Float )


type alias Fracture =
    { first : Point, second : Point, joint : Point, fourth : Point, tip : Point }


fractures : List Fracture
fractures =
    [ Fracture ( 0, 0.21 ) ( 0.045, 0.25 ) ( 0.066, 0.24 ) ( 0.1, 0.31 ) ( 0.14, 0.33 )
    , Fracture ( 1, 0.74 ) ( 0.95, 0.71 ) ( 0.94, 0.67 ) ( 0.9, 0.66 ) ( 0.86, 0.6 )
    , Fracture ( 0.73, 0 ) ( 0.7, 0.08 ) ( 0.71, 0.12 ) ( 0.67, 0.18 ) ( 0.66, 0.27 )
    , Fracture ( 0.26, 1 ) ( 0.29, 0.92 ) ( 0.28, 0.88 ) ( 0.32, 0.82 ) ( 0.34, 0.74 )
    , Fracture ( 1, 0.14 ) ( 0.95, 0.18 ) ( 0.92, 0.17 ) ( 0.87, 0.24 ) ( 0.82, 0.25 )
    , Fracture ( 0, 0.81 ) ( 0.06, 0.76 ) ( 0.09, 0.77 ) ( 0.13, 0.72 ) ( 0.18, 0.7 )
    ]


damageAt : Float -> Float
damageAt health =
    (100 - health) / 100


glassDecoder : D.Decoder E.Value
glassDecoder =
    D.field "health" D.float |> D.map glass


glass : Float -> E.Value
glass health =
    if health >= 100 then
        E.null

    else
        let
            damage : Float
            damage =
                damageAt health

            count : Int
            count =
                if isNaN damage then
                    0

                else
                    ceiling (damage * toFloat (List.length fractures))
        in
        E.object
            [ ( "alpha", E.float (0.28 + damage * 0.52) )
            , ( "paths", List.take count fractures |> List.concatMap splitFracture |> E.list (E.list encodePoint) )
            ]


splitFracture : Fracture -> List (List Point)
splitFracture { first, second, joint, fourth, tip } =
    let
        ( x, y ) =
            joint

        ( tipX, tipY ) =
            tip
    in
    [ [ first, second, joint, fourth, tip ]
    , [ joint, ( x + (tipX - x) * 0.28, y - (tipY - y) * 0.38 ) ]
    ]


encodePoint : Point -> E.Value
encodePoint ( x, y ) =
    E.list E.float [ x, y ]


{-| Echoes only change brightness. The return remains at the measured range
and bearing, and the flicker uses presentation time even on fast play.
-}
signalOpacity : Float -> Float -> Float -> Bool -> Float
signalOpacity health phase seconds reducedMotion =
    if health >= 100 then
        1

    else
        let
            fade : Float
            fade =
                if reducedMotion then
                    0.55

                else
                    0.17 + 0.79 * ((1 + sin (seconds * 2.1 + phase)) / 2) ^ 2
        in
        1 - damageAt health * fade


lensFilter : Float -> String
lensFilter health =
    if health >= 100 then
        ""

    else
        let
            damage : Float
            damage =
                damageAt health
        in
        "blur("
            ++ Text.toFixed 2 (damage * 5)
            ++ "px) saturate("
            ++ String.fromFloat (1 - damage * 0.55)
            ++ ") contrast("
            ++ String.fromFloat (1 - damage * 0.42)
            ++ ")"
