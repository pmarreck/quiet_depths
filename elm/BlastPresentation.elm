module BlastPresentation exposing (decoder, flashAt)

{-| Fixed visual particles and the uniforms for a detonation at an event age.
Replay can seek directly without advancing a particle or a random stream.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "seeds" ->
                        D.succeed seeds

                    "cloud" ->
                        D.map5 cloud
                            (D.field "age" D.float)
                            (D.field "extent" D.float)
                            (D.field "spray" D.bool)
                            (D.field "seed" D.float)
                            (D.field "ignited" D.bool)

                    "flash" ->
                        D.map3 (flash M.exp)
                            (D.field "age" D.float)
                            (D.field "depth" D.float)
                            (D.field "underwater" D.bool)

                    _ ->
                        D.fail ("Unknown blast presentation " ++ kind)
            )


seeds : E.Value
seeds =
    seedParticles 240 2791 [] []


seedParticles : Int -> Int -> List Float -> List Float -> E.Value
seedParticles remaining seed positions grain =
    if remaining == 0 then
        E.object
            [ ( "positions", E.list E.float (List.reverse positions) )
            , ( "grain", E.list E.float (List.reverse grain) )
            ]

    else
        let
            next : Int -> Int
            next state =
                Bitwise.shiftRightZfBy 0 (M.imul state 1664525 + 1013904223)

            fraction : Int -> Float
            fraction state =
                toFloat state / 4294967296

            x : Int
            x =
                next seed

            y : Int
            y =
                next x

            z : Int
            z =
                next y

            opacity : Int
            opacity =
                next z
        in
        seedParticles
            (remaining - 1)
            opacity
            (fraction z :: fraction y :: fraction x :: positions)
            (fraction opacity :: grain)


cloud : Float -> Float -> Bool -> Float -> Bool -> E.Value
cloud age extent spray seed ignited =
    E.object
        [ ( "visible", E.bool ((0 < age || M.isZero age) && age < 3) )
        , ( "age", E.float age )
        , ( "extent", E.float extent )
        , ( "spray"
          , E.int
                (if spray then
                    1

                 else
                    0
                )
          )
        , ( "seed", E.float (seed * 2.39996) )
        , ( "ignition"
          , E.float
                (if ignited then
                    M.clamp 0 1 ((0.95 - age) / 0.53)

                 else
                    0
                )
          )
        ]


flash : (Float -> Float) -> Float -> Float -> Bool -> E.Value
flash exp age depth underwater =
    flashAt exp age depth underwater
        |> Maybe.map
            (\pulse ->
                E.object
                    [ ( "diameter", E.float pulse.diameter )
                    , ( "intensity", E.float pulse.intensity )
                    , ( "lift", E.float pulse.lift )
                    ]
            )
        |> Maybe.withDefault E.null


type alias Flash =
    { diameter : Float, intensity : Float, lift : Float }


flashAt : (Float -> Float) -> Float -> Float -> Bool -> Maybe { diameter : Float, intensity : Float, lift : Float }
flashAt exp age depth underwater =
    let
        duration : Float
        duration =
            1.15

        transmission : Float
        transmission =
            if underwater then
                1

            else
                M.max 0 (1 - M.max 0 depth / 16) ^ 2
    in
    if age < 0 || duration < age || age == duration || M.isZero transmission then
        Nothing

    else
        let
            fade : Float
            fade =
                M.max 0 ((age - 0.12) / (duration - 0.12))
        in
        Just
            (Flash
                (12 + 86 * (1 - exp (-age * 3.7)))
                (transmission * (1 - fade * fade * (3 - 2 * fade)))
                (if underwater || depth < 0 then
                    0

                 else
                    depth + 0.8
                )
            )
