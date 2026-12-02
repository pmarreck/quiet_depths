module WhaleSwim exposing (decoder)

{-| Joint data and swimming rotations for the whale model. The scene
assigns the rotations to its live skeleton.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Joint =
    { z : Float, swing : Float, delay : Float }


spine : List Joint
spine =
    [ Joint -0.26 0 0
    , Joint -0.09 0.095 0
    , Joint 0.07 0.19 0.75
    , Joint 0.2 0.25 1.55
    , Joint 0.32 0.26 2.4
    ]


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "spine" ->
                        D.succeed (E.list joint spine)

                    "blend" ->
                        D.map (\z -> blend z 0 spine) (D.field "z" D.float)

                    "swim" ->
                        D.map3 swim
                            (D.field "time" D.float)
                            (D.field "turn" D.float)
                            (D.field "count" D.int)

                    _ ->
                        D.fail ("Unknown whale animation " ++ kind)
            )


joint : Joint -> E.Value
joint value =
    E.object [ ( "z", E.float value.z ), ( "swing", E.float value.swing ), ( "delay", E.float value.delay ) ]


blend : Float -> Int -> List Joint -> E.Value
blend z index joints =
    case joints of
        a :: b :: rest ->
            if not (List.isEmpty rest) && b.z < z then
                blend z (index + 1) (b :: rest)

            else
                E.object
                    [ ( "lower", E.int index )
                    , ( "blend", E.float (M.clamp 0 1 ((z - a.z) / (b.z - a.z))) )
                    ]

        _ ->
            E.null


swim : Float -> Float -> Int -> E.Value
swim time turn count =
    let
        phase : Float
        phase =
            time * 1.24 + 0.22 * sin (time * 0.31)

        effort : Float
        effort =
            0.82 + 0.18 * cos (time * 0.26)

        bend : Float
        bend =
            M.clamp -0.23 0.23 turn / 3

        rotation : Int -> Joint -> E.Value
        rotation index value =
            E.object
                [ ( "x", E.float (effort * value.swing * sin (phase - value.delay)) )
                , ( "y"
                  , E.float
                        (if index > 0 && index < count - 1 then
                            bend

                         else
                            0
                        )
                  )
                ]
    in
    E.list identity (List.indexedMap rotation spine)
