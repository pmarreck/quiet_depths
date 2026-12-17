module Sim.Coast exposing (Coastline, Island, Outcrop, chartDepth, chartDepths3, coastline, encodeChart, shelfOutcrops)

{-| The patrol chart's seabed: the surveyed inner shelf, and beyond it a
seeded coast of islands and a mainland shore.
-}

import Json.Encode as E
import Sim.Finite as F
import Sim.Math as M exposing (exp)
import Sim.Mechanics as Mechanics
import Sim.SurfaceMotion exposing (hash01)


type alias Island =
    { x : Float, y : Float, length : Float, width : Float, cos : Float, sin : Float, height : Float, phase : Float }


type alias Coastline =
    { phase : Float, second : Float, islands : List Island, mainland : Float }


encodeChart : Maybe Coastline -> E.Value
encodeChart chart =
    case chart of
        Nothing ->
            E.null

        Just coast ->
            encodeCoast coast


encodeCoast : Coastline -> E.Value
encodeCoast coast =
    E.object
        [ ( "phase", E.float coast.phase )
        , ( "second", E.float coast.second )
        , ( "mainland", E.float coast.mainland )
        , ( "islands", E.list encodeIsland coast.islands )
        ]


encodeIsland : Island -> E.Value
encodeIsland island =
    E.object
        [ ( "x", E.float island.x )
        , ( "y", E.float island.y )
        , ( "length", E.float island.length )
        , ( "width", E.float island.width )
        , ( "cos", E.float island.cos )
        , ( "sin", E.float island.sin )
        , ( "height", E.float island.height )
        , ( "phase", E.float island.phase )
        ]


{-| Draws from the seed in sequence, as the TypeScript's `roll()` does.
-}
type alias Rolls =
    { seed : Float, next : Float }


roll : Rolls -> ( Float, Rolls )
roll rolls =
    ( hash01 rolls.seed rolls.next, { rolls | next = rolls.next + 1 } )


{-| A chain of three to six islands on each side of the inner shelf. Every
draw happens in the TypeScript's order, so a seed gives the same coast.
-}
coastline : Float -> Coastline
coastline seed =
    let
        ( phaseRoll, r1 ) =
            roll { seed = seed, next = 8500 }

        ( secondRoll, r2 ) =
            roll r1

        ( islands, r3 ) =
            List.foldl
                (\side ( found, rolls ) ->
                    let
                        ( startX, ra ) =
                            roll rolls

                        ( startY, rb ) =
                            roll ra

                        ( bearingRoll, rc ) =
                            roll rb

                        ( countRoll, rd ) =
                            roll rc

                        bearing : Float
                        bearing =
                            bearingRoll * pi * 2

                        place : Int -> ( Float, Float, ( List Island, Rolls ) ) -> ( Float, Float, ( List Island, Rolls ) )
                        place i ( x, y, ( placed, rs ) ) =
                            if i <= 0 then
                                ( x, y, ( placed, rs ) )

                            else
                                let
                                    ( tiltRoll, s1 ) =
                                        roll rs

                                    ( lengthRoll, s2 ) =
                                        roll s1

                                    ( widthRoll, s3 ) =
                                        roll s2

                                    ( heightRoll, s4 ) =
                                        roll s3

                                    ( islandPhase, s5 ) =
                                        roll s4

                                    ( stepX, s6 ) =
                                        roll s5

                                    ( stepAlong, s7 ) =
                                        roll s6

                                    ( stepAcross, s8 ) =
                                        roll s7

                                    tilt : Float
                                    tilt =
                                        bearing + (tiltRoll - 0.5) * 1.7

                                    island : Island
                                    island =
                                        { x = x
                                        , y = y
                                        , length = 950 + lengthRoll * 2300
                                        , width = 580 + widthRoll * 1300
                                        , cos = cos tilt
                                        , sin = sin tilt
                                        , height = 260 + heightRoll * 270
                                        , phase = islandPhase * pi * 2
                                        }
                                in
                                place (i - 1)
                                    ( x + side * (800 + stepX * 2100)
                                      -- y += a + b adds the whole step at once.
                                    , y + ((1000 + stepAlong * 2300) * sin bearing + (stepAcross - 0.5) * 1500)
                                    , ( placed ++ [ island ], s8 )
                                    )

                        ( _, _, result ) =
                            place (3 + floor (countRoll * 4)) ( side * (9400 + startX * 3800), (startY - 0.45) * 15000, ( found, rd ) )
                    in
                    result
                )
                ( [], r2 )
                [ -1, 1 ]

        ( mainlandRoll, _ ) =
            roll r3
    in
    { phase = phaseRoll * pi * 2, second = secondRoll * pi * 2, islands = islands, mainland = 11000 + mainlandRoll * 5500 }


{-| Charted depth in meters; negative is above sea level. The surveyed inner
shelf and the island airstrip keep the original chart, as does every patrol
saved before coastlines existed (no coastline).
-}
chartDepth : Maybe Coastline -> Float -> Float -> Float
chartDepth chart x y =
    case chart of
        Nothing ->
            innerShelfDepth x y

        Just coast ->
            if M.abs x < 4500 && y < 5600 && y > -4500 then
                innerShelfDepth x y

            else
                offshoreChartDepth ( coast, encodeCoast ) x y


{-| Three chart points in the caller's order. The packaged sampler uses
one register frame and encodes the chart only when it first needs it.
-}
chartDepths3 : Maybe Coastline -> ( Float, Float ) -> ( Float, Float ) -> ( Float, Float ) -> ( Float, Float, Float )
chartDepths3 chart first second third =
    sampleChartTriple ( chart, encodeChart ) first second third


sampleChartTriple : ( Maybe Coastline, Maybe Coastline -> E.Value ) -> ( Float, Float ) -> ( Float, Float ) -> ( Float, Float ) -> ( Float, Float, Float )
sampleChartTriple ( chart, _ ) ( ax, ay ) ( bx, by ) ( cx, cy ) =
    ( chartDepth chart ax ay, chartDepth chart bx by, chartDepth chart cx cy )


{-| Distance along a terrain feature in units of its wavelength.
-}
phaseAt : Float -> Float -> Float
phaseAt distance wavelength =
    F.ratio distance wavelength |> Maybe.withDefault 0


{-| The optimized binding receives the chart encoder as well as the chart.
The scalar implementation operates on the Elm value directly.
-}
offshoreChartDepth : ( Coastline, Coastline -> E.Value ) -> Float -> Float -> Float
offshoreChartDepth ( coast, _ ) x y =
    let
        old : Float
        old =
            innerShelfDepth x y

        blend : Float
        blend =
            M.min 1 (M.max (M.max (M.max 0 (phaseAt (M.abs x - 4500) 2800)) (phaseAt (y - 5600) 2600)) (phaseAt (negate y - 4500) 2600))

        shelf : Float
        shelf =
            243 + 33 * sin (phaseAt x 3700 + sin (phaseAt y 5900 + coast.phase)) + 24 * cos (phaseAt y 3100 + phaseAt x 7600 + coast.second)

        blended : Float
        blended =
            old + (shelf - old) * blend

        ashore : Float
        ashore =
            if coast.mainland - 5600 < y then
                let
                    shore : Float
                    shore =
                        coast.mainland + 2500 * sin (phaseAt x 5200 + coast.phase) + 1300 * sin (phaseAt x 1900 + coast.second) + 440 * sin (phaseAt x 670 + coast.phase)
                in
                M.min blended ((shore - y) * 0.12)

            else
                blended

        island : Island -> Float -> Float
        island i depth =
            let
                dx : Float
                dx =
                    x - i.x

                dy : Float
                dy =
                    y - i.y

                reach : Float
                reach =
                    i.length * 2.5 + i.width
            in
            if reach < M.abs dx || reach < M.abs dy then
                depth

            else
                case ( F.ratio (dx * i.cos + dy * i.sin) i.length, F.ratio (dy * i.cos - dx * i.sin) i.width ) of
                    ( Just u, Just v ) ->
                        let
                            bend : Float
                            bend =
                                v + 0.24 * sin (2.9 * u + i.phase) + 0.08 * sin (5 * u + i.phase)
                        in
                        depth - blend * i.height * exp (-1.3 * (u * u + bend * bend))

                    _ ->
                        depth
    in
    M.max -360 (List.foldl island ashore coast.islands)


innerShelfDepth : Float -> Float -> Float
innerShelfDepth x y =
    let
        mound : Float -> Float -> Float -> Float
        mound dx dy widthSquared =
            F.ratio (negate (dx * dx + dy * dy)) widthSquared |> Maybe.map exp |> Maybe.withDefault 0

        reef : Float
        reef =
            155 * mound (x - 1900) (y - 700) 470000

        greybank : Float
        greybank =
            460 * mound (x + 3800) (y - 4000) 1900000
    in
    230 + 30 * sin (phaseAt x 1100) * cos (phaseAt y 900) - reef - greybank


type alias Outcrop =
    { x : Float, y : Float, length : Float, width : Float, height : Float, heading : Float }


{-| Fixed landmarks around a site, shared by the wreck scenery and the
acoustic recorders.
-}
shelfOutcrops : { a | x : Float, y : Float } -> Float -> List Outcrop
shelfOutcrops site seed =
    List.map
        (\i ->
            let
                angle : Float
                angle =
                    hash01 seed (19800 + i) * pi * 2

                range : Float
                range =
                    65 + hash01 seed (19820 + i) * 310
            in
            { x = site.x + sin angle * range
            , y = site.y + cos angle * range
            , length = 8 + hash01 seed (19840 + i) * 22
            , width = 4 + hash01 seed (19860 + i) * 8
            , height = 3 + hash01 seed (19880 + i) * 10
            , heading = Maybe.withDefault 0 (Mechanics.degreesFromRadians angle)
            }
        )
        (List.map toFloat (List.range 0 11))
