port module Main exposing (main)

import Bench.GeometryFloat as Before
import Json.Encode as E
import Sim.CombatGeometry as After
import Sim.Finite as F exposing (Settled(..))
import Sim.HunterReports as HunterReports
import Sim.Mechanics as Mechanics
import Sim.Vessel exposing (Kind(..), SurfaceShip(..))


port check : (() -> msg) -> Sub msg


port result : E.Value -> Cmd msg


type Msg
    = Check


main : Program () () Msg
main =
    Platform.worker
        { init = \_ -> ( (), Cmd.none )
        , update = \Check model -> ( model, result report )
        , subscriptions = \_ -> check (\_ -> Check)
        }


settled : F.Pending -> E.Value
settled pending =
    settledResult (F.settle pending)


settledResult : F.Settled -> E.Value
settledResult outcome =
    case outcome of
        Within value ->
            E.object [ ( "kind", E.string "within" ), ( "value", E.float (F.value value) ) ]

        Beyond ->
            E.object [ ( "kind", E.string "beyond" ) ]

        Indeterminate ->
            E.object [ ( "kind", E.string "indeterminate" ) ]


quotient : F.Pending -> F.Finite -> E.Value
quotient numerator denominator =
    case F.nonZero denominator of
        Nothing ->
            E.object [ ( "kind", E.string "zero" ) ]

        Just divisor ->
            settled (F.over numerator divisor)


division : Float -> Float -> E.Value
division numerator denominator =
    case F.divisor denominator of
        Nothing ->
            E.object [ ( "kind", E.string "invalid" ) ]

        Just checked ->
            settledResult (F.divide numerator checked)


maybeNumber : Maybe Float -> E.Value
maybeNumber =
    Maybe.map E.float >> Maybe.withDefault E.null


pair : String -> Int -> Maybe Float -> Maybe Float -> E.Value
pair kind id expected actual =
    E.object [ ( "kind", E.string kind ), ( "id", E.int id ), ( "expected", maybeNumber expected ), ( "actual", maybeNumber actual ) ]


path : Int -> ( Before.Aloft, Before.Aloft )
path id =
    let
        from =
            if id == 0 then
                { x = 0, y = 0, altitude = 0 }

            else
                { x = toFloat (modBy 71 id - 35) * 8, y = toFloat (modBy 59 id - 29) * 8, altitude = toFloat (modBy 23 id - 11) * 4 }

        to =
            if modBy 19 id == 0 then
                from

            else if modBy 19 id == 1 then
                { x = from.x + 1.0e-12, y = from.y, altitude = from.altitude }

            else if modBy 2 id == 0 then
                { x = -from.x, y = -from.y, altitude = -from.altitude }

            else
                { x = from.x + 5, y = from.y + 5, altitude = from.altitude + 2 }
    in
    ( from, to )


box : Int -> E.Value
box id =
    let
        ( from, to ) =
            path id

        ship =
            { x = 0, y = 0, heading = toFloat (modBy 360 id), sinkDepth = 0, depth = Just 0 }

        kind =
            Just (Surface Merchant)
    in
    pair "box" id (Before.shipHit from to ship kind) (After.shipHit from to ship kind)


sphere : Int -> E.Value
sphere id =
    let
        ( from, to ) =
            path id

        body =
            { x = 0, y = 0, altitude = 0 }

        radius =
            toFloat (modBy 17 id + 1)
    in
    pair "sphere" id (Before.sphereHit from to body radius) (After.sphereHit from to body radius)


root : Float -> E.Value
root input =
    case F.nonNegative input of
        Just checked ->
            E.float (F.value (F.squareRoot checked))

        Nothing ->
            E.null


{-| The scatter formula before the checked-root change, preserving draw order.
-}
scatter : Int -> E.Value
scatter id =
    let
        seed =
            if modBy 2 id == 0 then
                id * 17027

            else
                negate (id * 17027)

        radius =
            toFloat (modBy 4 id) * 60

        target =
            { x = toFloat (id - 500), y = toFloat (300 - id) }

        ( first, rng1 ) =
            Mechanics.rand seed

        ( second, rng2 ) =
            Mechanics.rand rng1

        direction =
            2 * pi * first

        offset =
            radius * sqrt second

        ( actual, state ) =
            HunterReports.scatterAim radius target { rng = seed }

        point value rng =
            E.object [ ( "x", E.float value.x ), ( "y", E.float value.y ), ( "rng", E.int rng ) ]
    in
    E.object
        [ ( "id", E.int id )
        , ( "expected", point { x = target.x + sin direction * offset, y = target.y + cos direction * offset } rng2 )
        , ( "actual", point actual state.rng )
        ]


power : Float -> F.Finite -> E.Value
power base exponent =
    case F.nonNegative base of
        Just checked ->
            settledResult (F.power checked exponent)

        Nothing ->
            E.object [ ( "kind", E.string "invalid" ) ]


report : E.Value
report =
    E.object
        [ ( "zeroRejected", E.bool (F.nonZero F.zero == Nothing) )
        , ( "hits"
          , E.list (Maybe.map (Tuple.first >> E.string) >> Maybe.withDefault E.null)
                [ After.nearerHit "new" Nothing Nothing
                , After.nearerHit "new" (Just 0) Nothing
                , After.nearerHit "new" Nothing (Just ( "earlier", 0.6 ))
                , After.nearerHit "new" (Just 0.5) (Just ( "earlier", 0.6 ))
                , After.nearerHit "new" (Just 0.6) (Just ( "earlier", 0.6 ))
                , After.nearerHit "new" (Just 0.8) (Just ( "earlier", 0.6 ))
                ]
          )
        , ( "powers"
          , E.list identity
                [ power 0 F.zero
                , power 0 F.one
                , power 0 (F.literal -1)
                , power 9 (F.literal 0.5)
                , power 2 (F.literal -1)
                , power 2 (F.literal 1024)
                , power 2 (F.literal -1023)
                , power 2 (F.literal -2000)
                , power -1 (F.literal 0.5)
                ]
          )
        , ( "fades", E.list (F.endFade >> E.float) [ negate 0, -5.0e-324, -2.2250738585072014e-308, 2.2250738585072014e-308, 2.225073858507202e-308, -0.5 ] )
        , ( "quotients"
          , E.list identity
                [ quotient (F.pending (F.literal 6)) (F.literal 2)
                , quotient (F.pending (F.literal 6)) (F.literal -2)
                , quotient (F.pending F.zero) (F.literal -2)
                , quotient (F.pending F.one) F.zero
                , quotient (F.fromFloat 1.0e308) (F.literal 2.2250738585072014e-308)
                ]
          )
        , ( "geometry", E.list identity (List.map box (List.range 0 2999) ++ List.map sphere (List.range 0 2999)) )
        , ( "roots", E.list root [ 0, negate 0, 0.25, 1, 4, 9, 2.2250738585072014e-308, 5.0e-324, 1.0e308 ] )
        , ( "rejectedRoots", E.list (F.nonNegative >> (==) Nothing >> E.bool) [ -1, -2.2250738585072014e-308, -5.0e-324, 1.7976931348623157e308, -1.7976931348623157e308, 1 / 0, -1 / 0, 0 / 0 ] )
        , ( "scatter", E.list scatter (List.range 0 4095) )
        , ( "arcsines"
          , E.list (F.literal >> F.unit >> Maybe.map (F.arcsine >> F.value) >> maybeNumber)
                [ -1.0000000000000002, -1, -0.5, negate 0, 0.5, 1, 1.0000000000000002 ]
          )
        , ( "divisions"
          , E.list identity
                [ division 6 2
                , division 6 -2
                , division 0 -2
                , division 1 0
                , division 1 (1 / 0)
                , division 1 (0 / 0)
                , division 1 1.7976931348623157e308
                , division 1.0e308 2.2250738585072014e-308
                , division 2.2250738585072014e-308 2
                , division -2.2250738585072014e-308 2
                , division (0 / 0) 1
                ]
          )
        ]
