module WreckPresentation exposing (decoder)

{-| Visible impact damage for an isolated wreck model. The browser supplies
the Three.js vertex buffers, materials, and scene objects.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Read a =
    Int -> Int -> a -> Float


type alias Write a =
    Int -> Float -> Float -> a -> a


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "pose" ->
                        D.field "heading" D.float
                            |> D.map
                                (\heading ->
                                    E.object
                                        [ ( "scale", E.float 0.5 )
                                        , ( "rotation", E.list E.float [ 0.04, negate heading, 0.18 ] )
                                        ]
                                )

                    "fitting" ->
                        D.map5 fitting
                            (D.field "span" D.float)
                            (D.field "x" D.float)
                            (D.field "y" D.float)
                            (D.field "z" D.float)
                            (D.field "roll" D.float)

                    "plates" ->
                        D.map details (D.field "sub" D.bool)

                    "skin" ->
                        D.map3
                            (\span sub count -> E.int (deform (\_ _ _ -> 0) (\_ _ _ n -> n + 1) span sub count 0))
                            (D.field "span" D.float)
                            (D.field "sub" D.bool)
                            (D.field "count" D.int)

                    _ ->
                        D.fail ("Unknown wreck presentation " ++ kind)
            )


crushAt : Float -> Float -> Float
crushAt span z =
    M.max 0 (1 - M.abs (z / span + 0.34) * 2.8)


deform : Read a -> Write a -> Float -> Bool -> Int -> a -> a
deform read write span sub count buffer =
    let
        width : Float
        width =
            if sub then
                1.4

            else
                3.3

        height : Float
        height =
            if sub then
                1

            else
                2

        walk : Int -> a -> a
        walk index current =
            if index < count then
                let
                    along : Float
                    along =
                        read index 2 current

                    crush : Float
                    crush =
                        crushAt span along

                    buckle : Float
                    buckle =
                        crush * (0.5 + 0.5 * cos (along * 2))

                    x : Float
                    x =
                        read index 0 current * (1 - 0.63 * crush) + buckle * width

                    y : Float
                    y =
                        read index 1 current * (1 - 0.45 * crush) - crush * height
                in
                walk (index + 1) (write index x y current)

            else
                current
    in
    walk 0 buffer


fitting : Float -> Float -> Float -> Float -> Float -> E.Value
fitting span x y z roll =
    let
        crush : Float
        crush =
            crushAt span z
    in
    E.object
        [ ( "x", E.float (x * (1 - 0.63 * crush)) )
        , ( "y", E.float (y * (1 - 0.45 * crush) - 2 * crush) )
        , ( "roll", E.float (roll + 0.13 * crush) )
        ]


details : Bool -> E.Value
details sub =
    let
        shape : { color : Int, side : Float, height : Float, length : Float, start : Float, step : Float }
        shape =
            if sub then
                { color = 0x004F483E, side = 3.7, height = 1.4, length = 2, start = 14, step = 1.4 }

            else
                { color = 0x00C4A289, side = 10.4, height = 3, length = 4, start = 28, step = 3 }

        plate : Int -> E.Value
        plate n =
            let
                i : Float
                i =
                    toFloat n
            in
            E.object
                [ ( "position", E.list E.float [ shape.side - i * 0.35, i * 0.15, -shape.start + i * shape.step ] )
                , ( "rotation", E.list E.float [ 0.2 * i, 0.25 + i * 0.24, 0.4 - i * 0.36 ] )
                ]
    in
    E.object
        [ ( "hullColor", E.int shape.color )
        , ( "plateColor", E.int 0x0054483D )
        , ( "mastRoll", E.float 0.58 )
        , ( "size", E.list E.float [ 0.18, shape.height, shape.length ] )
        , ( "plates", E.list plate (List.range 0 3) )
        ]
