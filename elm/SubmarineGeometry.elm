module SubmarineGeometry exposing (decoder, screwAngle)

{-| The boat's mesh coordinates and the frame-to-frame screw motion.
Three.js constructs the scene graph from these parts.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.HullDesign exposing (design)
import Sim.Math as M


type alias Point =
    ( Float, Float, Float )


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "angle" ->
                        D.map4 (\angle rpm elapsed blades -> E.float (screwAngle angle rpm elapsed blades))
                            (D.field "angle" D.float)
                            (D.field "rpm" D.float)
                            (D.field "elapsed" D.float)
                            (D.field "blades" D.float)

                    "screw" ->
                        D.succeed screw

                    "foil" ->
                        D.map4 foil
                            (D.field "span" D.float)
                            (D.field "chord" D.float)
                            (D.field "thickness" D.float)
                            (D.field "vertical" D.bool)

                    "layout" ->
                        D.succeed layout

                    _ ->
                        D.fail ("Unknown submarine geometry " ++ kind)
            )


screwAngle : Float -> Float -> Float -> Float -> Float
screwAngle angle rpm elapsed blades =
    let
        -- Half a blade spacing is the point where slow frames can look reversed.
        limit : Float
        limit =
            0.98 * pi / blades

        step : Float
        step =
            1.3 * rpm * pi / 30 * M.max 0 elapsed
    in
    M.remainder (angle + M.clamp (negate limit) limit step) (2 * pi)


mesh : List Point -> List (List Int) -> E.Value
mesh positions faces =
    E.object
        [ ( "positions", E.list E.float (List.concatMap (\( x, y, z ) -> [ x, y, z ]) positions) )
        , ( "indices", E.list E.int (List.concat faces) )
        ]


quad : Bool -> Int -> Int -> Int -> Int -> List Int
quad reverse a b c d =
    if reverse then
        [ a, c, b, a, d, c ]

    else
        [ a, b, c, a, c, d ]


screw : E.Value
screw =
    let
        rows : Int
        rows =
            14

        columns : Int
        columns =
            10

        point : Int -> Int -> Int -> Point
        point face i j =
            let
                t : Float
                t =
                    toFloat i / toFloat rows

                cross : Float
                cross =
                    toFloat j / toFloat columns * 2 - 1

                radius : Float
                radius =
                    0.36 + (design.propellerRadius - 0.38) * t

                skew : Float
                skew =
                    0.28 * t * t

                chord : Float
                chord =
                    0.12 + 0.7 * sin (pi * (0.12 + 0.88 * t)) ^ 0.7

                offset : Float
                offset =
                    cross * chord / 2

                pitch : Float
                pitch =
                    atan (design.propellerPitch / (2 * pi * radius))

                tangent : Float
                tangent =
                    offset * cos pitch

                shell : Float
                shell =
                    (0.009 + 0.035 * (1 - t) * sqrt (M.max 0 (1 - cross * cross)))
                        * (if face == 0 then
                            1

                           else
                            -1
                          )

                camber : Float
                camber =
                    0.025 * (1 - cross * cross) * sin (t * pi)
            in
            ( radius * cos skew - tangent * sin skew
            , radius * sin skew + tangent * cos skew
            , -offset * sin pitch + shell + camber
            )

        at : Int -> Int -> Int -> Int
        at face i j =
            face * (rows + 1) * (columns + 1) + i * (columns + 1) + j

        faceCells : Int -> List (List Int)
        faceCells face =
            List.concatMap
                (\i ->
                    List.map
                        (\j -> quad (face == 1) (at face i j) (at face (i + 1) j) (at face (i + 1) (j + 1)) (at face i (j + 1)))
                        (List.range 0 (columns - 1))
                )
                (List.range 0 (rows - 1))

        sides : List (List Int)
        sides =
            List.concatMap
                (\i -> List.map (\j -> quad True (at 0 i j) (at 0 (i + 1) j) (at 1 (i + 1) j) (at 1 i j)) [ 0, columns ])
                (List.range 0 (rows - 1))

        ends : List (List Int)
        ends =
            List.concatMap
                (\j -> List.map (\i -> quad False (at 0 i j) (at 0 i (j + 1)) (at 1 i (j + 1)) (at 1 i j)) [ 0, rows ])
                (List.range 0 (columns - 1))
    in
    mesh
        (List.concatMap (\face -> List.concatMap (\i -> List.map (point face i) (List.range 0 columns)) (List.range 0 rows)) [ 0, 1 ])
        (faceCells 0 ++ faceCells 1 ++ sides ++ ends)


foil : Float -> Float -> Float -> Bool -> E.Value
foil span chord thickness vertical =
    let
        n : Int
        n =
            10

        point : Int -> Int -> Int -> Point
        point tip side i =
            let
                f : Float
                f =
                    toFloat i / toFloat n

                ( width, rake ) =
                    if tip == 0 then
                        ( chord, 0 )

                    else
                        ( chord * 0.64, 0.38 )

                along : Float
                along =
                    (f - 0.5) * width + rake

                offset : Float
                offset =
                    (if side == 0 then
                        1

                     else
                        -1
                    )
                        * (0.012 + thickness * 0.5 * sin (f * pi))

                reach : Float
                reach =
                    toFloat tip * span
            in
            if vertical then
                ( offset, reach, along )

            else
                ( reach, offset, along )

        at : Int -> Int -> Int -> Int
        at tip side i =
            tip * 2 * (n + 1) + side * (n + 1) + i

        cells : List Int
        cells =
            List.range 0 (n - 1)

        sides : List (List Int)
        sides =
            List.concatMap
                (\side ->
                    List.map
                        (\i -> quad (vertical == (side == 1)) (at 0 side i) (at 1 side i) (at 1 side (i + 1)) (at 0 side (i + 1)))
                        cells
                )
                [ 0, 1 ]

        tips : List (List Int)
        tips =
            List.concatMap
                (\tip -> List.map (\i -> quad False (at tip 0 i) (at tip 0 (i + 1)) (at tip 1 (i + 1)) (at tip 1 i)) cells)
                [ 0, 1 ]

        ends : List (List Int)
        ends =
            List.map (\i -> quad False (at 0 0 i) (at 1 0 i) (at 1 1 i) (at 0 1 i)) [ 0, n ]
    in
    mesh
        (List.concatMap (\tip -> List.concatMap (\side -> List.map (point tip side) (List.range 0 n)) [ 0, 1 ]) [ 0, 1 ])
        (sides ++ tips ++ ends)


layout : E.Value
layout =
    let
        post : Int -> E.Value
        post i =
            let
                angle : Float
                angle =
                    (toFloat i + 0.5) * pi / 2
            in
            E.list E.float [ cos angle * design.bridgeRailRadius, design.bridgeRoof + 0.43, design.bridgeZ + sin angle * design.bridgeRailRadius ]

        seam : Float -> E.Value
        seam z =
            let
                radius : Float
                radius =
                    case design.stations of
                        first :: rest ->
                            (List.foldl
                                (\station best ->
                                    if M.abs (station.z - z) < M.abs (best.z - z) then
                                        station

                                    else
                                        best
                                )
                                first
                                rest
                            ).radius

                        [] ->
                            0
            in
            E.list E.float [ z, radius + 0.015 ]

        vents : Float -> List Float
        vents z =
            if z < 17 then
                z :: vents (z + 2.8)

            else
                []

        tube : Float -> E.Value
        tube side =
            let
                x : Float
                x =
                    side * design.tubeSide

                y : Float
                y =
                    negate design.tubeDown

                z : Float
                z =
                    negate design.tubeForward
            in
            E.object
                [ ( "port", E.list E.float [ x, y, z ] )
                , ( "hinge", E.list E.float [ x + side * 0.34, y, z - 0.05 ] )
                , ( "coverX", E.float (-side * 0.34) )
                ]
    in
    E.object
        [ ( "sailY", E.float (design.bridgeRoof - design.sailRadius - design.sailBarrel / 2) )
        , ( "bridgeHatchY", E.float (design.bridgeRoof + 0.01) )
        , ( "bridgeRailY", E.float (design.bridgeRoof + 0.94) )
        , ( "posts", E.list post (List.range 0 3) )
        , ( "rudderStock", E.float (3.5 / 4) )
        , ( "seams", E.list seam [ -17, -7, 6, 16 ] )
        , ( "vents", E.list E.float (vents -14) )
        , ( "blades", E.list (\i -> E.float (toFloat i * 2 * pi / toFloat design.propellerBlades)) (List.range 0 (design.propellerBlades - 1)) )
        , ( "tubes", E.list tube [ -1, 1 ] )
        ]
