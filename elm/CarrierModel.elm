module CarrierModel exposing (decoder)

{-| The carrier's deck fittings and the two period aircraft silhouettes.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Part, Point, Shape(..), part, rotated, scaled)
import Sim.Carrier exposing (carrierDeck, carrierSize)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "carrier" ->
                        D.succeed carrier

                    "jet" ->
                        D.field "phantom" D.bool |> D.map jet

                    _ ->
                        D.fail ("Unknown carrier model " ++ kind)
            )


plate : String -> List ( Float, Float ) -> Float -> Int -> Point -> Part
plate name outline thickness color location =
    part name (Plate (List.map (\( x, z ) -> ( x, negate z )) outline) thickness) color location


ellipsoid : String -> Int -> Point -> Point -> Part
ellipsoid name color location size =
    part name (Sphere 1 18 12) color location |> scaled size


jet : Bool -> E.Value
jet phantom =
    let
        ( name, gray, length ) =
            if phantom then
                ( "F-4 Phantom II", 0x0089969D, 8.7 )

            else
                ( "A-4 Skyhawk", 0x0078868B, 6.1 )

        parts : List Part
        parts =
            [ ellipsoid "fuselage"
                gray
                ( 0, 0, 0 )
                ( if phantom then
                    1.1

                  else
                    0.83
                , 1
                , length
                )
            , ellipsoid "radome"
                0x00323A40
                ( 0, 0.02, -length * 0.78 )
                ( if phantom then
                    0.69

                  else
                    0.55
                , 0.62
                , length * 0.24
                )
            , ellipsoid "canopy"
                0x003F6574
                ( 0, 0.79, -length * 0.33 )
                ( 0.65
                , 0.64
                , if phantom then
                    2

                  else
                    0.95
                )
            ]
                ++ (if phantom then
                        [ ellipsoid "canopy bow" gray ( 0, 0.82, -2.9 ) ( 0.66, 0.66, 0.1 ) ]

                    else
                        []
                   )
                ++ List.concatMap (wing phantom gray length) [ -1, 1 ]
                ++ (if phantom then
                        []

                    else
                        [ ellipsoid "nozzle" 0x00323A40 ( 0, 0, 5.35 ) ( 0.44, 0.47, 0.7 ) ]
                   )
                ++ [ plate "swept fin" [ ( 0, -1.75 ), ( 2.65, 0.72 ), ( 2.65, 1.82 ), ( 0, 1.15 ) ] 0.14 gray ( 0.07, 0.65, length * 0.61 )
                        |> rotated ( 0, 0, pi / 2 )
                   ]
    in
    E.object [ ( "name", E.string name ), ( "parts", E.list ModelPlan.encode parts ) ]


wing : Bool -> Int -> Float -> Float -> List Part
wing phantom gray length side =
    let
        ( outline, span ) =
            if phantom then
                ( [ ( 0.55, -2.2 ), ( 3.8, 0.8 ), ( 3.75, 2.5 ), ( 1, 3.4 ) ], 2.95 )

            else
                ( [ ( 0.5, -1.75 ), ( 4.15, 2.6 ), ( 3.6, 3 ), ( 0.5, 2.4 ) ], 1.65 )

        fittings : List Part
        fittings =
            if phantom then
                [ plate "upturned wingtip"
                    [ ( 0, 0.8 ), ( side * 2.1, 2.7 ), ( side * 1.95, 3.2 ), ( 0, 2.5 ) ]
                    0.12
                    gray
                    ( side * 3.75, -0.25, 0 )
                    |> rotated ( 0, 0, side * 0.22 )
                , ellipsoid "engine fairing" 0x00B9C3BD ( side * 0.68, -0.13, 0.75 ) ( 0.64, 0.78, 6.4 )
                , ellipsoid "intake" 0x00323A40 ( side * 1.01, 0.02, -2.1 ) ( 0.37, 0.6, 1.25 )
                , ellipsoid "exhaust" 0x00515458 ( side * 0.65, -0.12, 6.55 ) ( 0.49, 0.55, 1 )
                , ellipsoid "nozzle" 0x00323A40 ( side * 0.65, -0.12, 7.28 ) ( 0.4, 0.43, 0.3 )
                ]

            else
                [ ellipsoid "intake" 0x00323A40 ( side * 0.72, 0.14, -1.4 ) ( 0.28, 0.46, 0.83 ) ]

        tail : Part
        tail =
            plate "stabilator"
                [ ( 0, -1.25 ), ( side * span, 0.65 ), ( side * span, 1.32 ), ( 0, 0.7 ) ]
                0.12
                0x00B9C3BD
                ( side * 0.25, 0.36, length * 0.72 )
                |> rotated
                    ( 0
                    , 0
                    , if phantom then
                        -side * 0.32

                      else
                        0
                    )
    in
    plate "main wing" (List.map (\( x, z ) -> ( side * x, z )) outline) 0.17 gray ( 0, -0.25, 0 )
        :: (fittings ++ [ tail ])


carrier : E.Value
carrier =
    let
        deck : Float
        deck =
            carrierSize.deckHeight

        hull : Int
        hull =
            0x0048555B

        island : Int
        island =
            0x008A9290

        stripe : Int
        stripe =
            0x00C7C4AE

        recess : Int
        recess =
            0x0039474D

        rail : Int
        rail =
            0x00A7AAA2

        box : Point -> Point -> Int -> Part
        box size location color =
            part "" (Box size) color location

        hangar : List ( Float, Float )
        hangar =
            [ ( -4, -103 ), ( 5, -103 ), ( 16, -70 ), ( 17, 75 ), ( 12, 98 ), ( -12, 98 ), ( -17, 77 ), ( -17, -64 ) ]

        body : List Part
        body =
            plate "" hangar 8 hull ( 0, 7.5, 0 )
                :: List.concatMap
                    (\z ->
                        [ box ( 0.3, 4.2, 12 ) ( -17.05, 11.5, z ) recess
                        , box ( 4.6, 0.55, 15 ) ( -18, 9.4, z ) island
                        ]
                    )
                    [ -45, 32, 69 ]
                ++ [ plate "flight deck" carrierDeck 1.6 0x0044494A ( 0, deck - 1.6, 0 ) ]
                ++ List.map (\side -> box ( 0.45, 0.08, 125 ) ( -9 + side * 7, deck + 0.04, 24 ) stripe |> rotated ( 0, 0.13, 0 )) [ -1, 1 ]
                ++ List.map (\n -> box ( 0.6, 0.1, 6 ) ( -9 + (toFloat n - 3.5) * 1.8, deck + 0.1, -19 + toFloat n * 13 ) stripe) (List.range 0 7)
                ++ List.map (\x -> box ( 1, 0.09, 6 ) ( x, deck + 0.1, 80 ) stripe) [ -12, -9, -6, -3, 0, 3 ]
                ++ List.map (\side -> box ( 0.6, 0.1, 50 ) ( side * 6, deck + 0.06, -72 ) stripe) [ -1, 1 ]
                ++ List.map (\z -> box ( 5, 0.8, 15 ) ( 20, deck - 1, z ) island) [ -48, 51 ]
                ++ [ box ( 8, 10, 29 ) ( 15, deck + 5, 4 ) island
                   , box ( 10, 3.5, 17 ) ( 14, deck + 11, -1 ) island
                   , box ( 11.6, 0.6, 19 ) ( 14, deck + 9.8, -1 ) rail
                   , box ( 10.4, 1.15, 14.6 ) ( 14, deck + 11.7, -2.4 ) recess
                   , box ( 7.8, 2.6, 10.8 ) ( 14.5, deck + 13.4, -1.4 ) island
                   , box ( 8.1, 0.95, 10.2 ) ( 14.5, deck + 14, -2 ) recess
                   , box ( 8.65, 0.45, 11.7 ) ( 14.5, deck + 14.7, -1.4 ) rail
                   , box ( 4, 5, 6 ) ( 15, deck + 14, 10 ) hull
                   , box ( 0.65, 12, 0.65 ) ( 15, deck + 19, 4 ) island
                   , box ( 7, 0.6, 1.3 ) ( 15, deck + 24, 4 ) hull
                   ]
                ++ List.map (\side -> box ( 0.33, 8, 0.33 ) ( 15 + side * 0.95, deck + 19, 4 ) rail |> rotated ( 0, 0, side * 0.24 )) [ -1, 1 ]
                ++ [ box ( 5.6, 2.1, 0.5 ) ( 15, deck + 25.4, 4 ) recess |> rotated ( 0, -0.35, 0 )
                   , box ( 0.25, 4, 0.25 ) ( 13, deck + 17, -3 ) rail
                   ]

        light : Float -> Part
        light z =
            part "" (Sphere 0.6 6 4) 0x00FFE2AD ( -21, deck + 0.7, z )
    in
    E.object
        [ ( "body", E.list ModelPlan.encode body )
        , ( "lights", E.list (light >> ModelPlan.encode) [ -62, -25, 16, 60 ] )
        , ( "parked", E.list (\i -> E.list E.float [ 12, deck + 1.1, 42 + toFloat i * 17 ]) (List.range 0 2) )
        , ( "parkedYaw", E.float -0.18 )
        ]
