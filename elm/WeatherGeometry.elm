module WeatherGeometry exposing (decoder)

{-| Coordinates and seeds of the sky texture, precipitation and lightning
bolts. The scene supplies texture storage and constructs the GPU objects.
-}

import Array exposing (Array)
import Json.Decode as D
import Json.Encode as E
import Sim.SurfaceMotion exposing (hash01)


type alias Grid =
    { period : Int, amplitude : Float, lattice : Array Float }


type alias Write a =
    Int -> Float -> a -> a


cloudSize : Int
cloudSize =
    256


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "size" ->
                        D.succeed (E.int cloudSize)

                    "clouds" ->
                        D.succeed (E.int (cloudPixels (\_ _ count -> count + 1) 0))

                    "rain" ->
                        D.succeed rain

                    "bolt" ->
                        D.map2 bolt (D.field "seed" D.float) (D.field "height" D.float)

                    _ ->
                        D.fail ("Unknown weather geometry " ++ kind)
            )


grids : List Grid
grids =
    List.map
        (\octave ->
            let
                period : Int
                period =
                    4 * 2 ^ octave
            in
            Grid period
                (0.5 / 2 ^ toFloat octave)
                (Array.initialize (period * period)
                    (\i -> hash01 5150 (toFloat (modBy period i + (i // period) * 1024)))
                )
        )
        (List.range 0 4)


cloudPixels : Write a -> a -> a
cloudPixels write buffer =
    let
        bake : Int -> Int -> Int -> a -> a
        bake x y index output =
            if y == cloudSize then
                output

            else if x == cloudSize then
                bake 0 (y + 1) index output

            else
                let
                    u : Float
                    u =
                        toFloat x / toFloat cloudSize

                    v : Float
                    v =
                        toFloat y / toFloat cloudSize

                    light : Float
                    light =
                        List.foldl (\grid total -> total + noise u v grid * grid.amplitude) 0 grids
                in
                bake (x + 1) y (index + 4) (write index (light * 255) output)
    in
    bake 0 0 0 buffer


noise : Float -> Float -> Grid -> Float
noise u v grid =
    let
        x : Float
        x =
            u * toFloat grid.period

        y : Float
        y =
            v * toFloat grid.period

        ix : Int
        ix =
            floor x

        iy : Int
        iy =
            floor y

        smooth : Float -> Float
        smooth value =
            value * value * (3 - 2 * value)

        fx : Float
        fx =
            smooth (x - toFloat ix)

        fy : Float
        fy =
            smooth (y - toFloat iy)

        at : Int -> Int -> Float
        at east north =
            Array.get (modBy grid.period east + modBy grid.period north * grid.period) grid.lattice
                |> Maybe.withDefault 0
    in
    (at ix iy * (1 - fx) + at (ix + 1) iy * fx)
        * (1 - fy)
        + (at ix (iy + 1) * (1 - fx) + at (ix + 1) (iy + 1) * fx)
        * fy


rain : E.Value
rain =
    let
        model : Int -> ( List Float, List Float ) -> ( List Float, List Float )
        model i ( positions, seeds ) =
            let
                x : Float
                x =
                    (hash01 901 (toFloat i) - 0.5) * 180

                z : Float
                z =
                    (hash01 902 (toFloat i) - 0.5) * 180

                seed : Float
                seed =
                    hash01 903 (toFloat i) * 100
            in
            ( x :: 0 :: z :: (x + 0.7) :: 3.6 :: z :: positions, seed :: seed :: seeds )

        ( geometry, attributes ) =
            List.foldr model ( [], [] ) (List.range 0 999)
    in
    E.object [ ( "position", E.list E.float geometry ), ( "seed", E.list E.float attributes ) ]


bolt : Float -> Float -> E.Value
bolt seed height =
    let
        point : Int -> E.Value
        point i =
            let
                index : Float
                index =
                    toFloat i

                progress : Float
                progress =
                    index / 14
            in
            E.list E.float
                [ (hash01 seed index - 0.5) * 100 * progress
                , height * progress
                , (hash01 seed (index + 20) - 0.5) * 80 * progress
                ]

        branch : Int -> E.Value
        branch j =
            let
                side : Float
                side =
                    if modBy 2 j == 0 then
                        -1

                    else
                        1
            in
            E.object
                [ ( "start", E.int (6 + j * 2) )
                , ( "offset", E.list E.float [ side * (120 + toFloat j * 65), -210, 60 - toFloat j * 70 ] )
                ]
    in
    E.object [ ( "points", E.list point (List.range 0 14) ), ( "branches", E.list branch (List.range 0 2) ) ]
