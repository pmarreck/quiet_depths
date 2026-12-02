module SwimmerMesh exposing (Station, encodeBody, encodeFin, point)

{-| Indexed body rings and closed fins in local model coordinates.
-}

import Array
import Json.Encode as E
import ModelPlan exposing (Point)
import Sim.Math as M


type alias Station =
    { z : Float, width : Float, height : Float, center : Float }


point : Point -> List Float
point ( x, y, z ) =
    [ x, y, z ]


sample : Float -> Float -> Float -> Float -> Float -> Float
sample t a b c d =
    let
        ahead : Float
        ahead =
            (c - a) * 0.5

        behind : Float
        behind =
            (d - b) * 0.5

        t2 : Float
        t2 =
            t * t

        t3 : Float
        t3 =
            t * t2
    in
    (2 * b - 2 * c + ahead + behind)
        * t3
        + (-3 * b + 3 * c - 2 * ahead - behind)
        * t2
        + ahead
        * t
        + b


rings : Station -> List Station -> List Station
rings first rest =
    let
        stations : Array.Array Station
        stations =
            Array.fromList (first :: rest)

        last : Int
        last =
            List.length rest

        count : Int
        count =
            (last + 1) * 4

        at : Int -> Station
        at index =
            Array.get (clamp 0 last index) stations |> Maybe.withDefault first

        interpolate : Int -> Station
        interpolate index =
            let
                position : Float
                position =
                    toFloat last * (toFloat index / toFloat (count - 1))

                lower : Int
                lower =
                    floor position

                fraction : Float
                fraction =
                    position - toFloat lower

                a : Station
                a =
                    at (lower - 1)

                b : Station
                b =
                    at lower

                c : Station
                c =
                    at (lower + 1)

                d : Station
                d =
                    at (lower + 2)

                channel : (Station -> Float) -> Float
                channel read =
                    sample fraction (read a) (read b) (read c) (read d)
            in
            Station (channel .z) (M.max 0.001 (channel .width)) (M.max 0.001 (channel .height)) (channel .center)
    in
    List.map interpolate (List.range 0 (count - 1))


encodeBody : Station -> List Station -> E.Value
encodeBody first rest =
    let
        sides : Int
        sides =
            24

        perimeter : List Int
        perimeter =
            List.range 0 (sides - 1)

        sections : List Station
        sections =
            rings first rest

        ring : Station -> List Float
        ring station =
            List.concatMap
                (\side ->
                    let
                        a : Float
                        a =
                            2 * pi * toFloat side / toFloat sides
                    in
                    [ station.width * cos a, station.center + station.height * sin a, station.z ]
                )
                perimeter

        indices : Int -> List Int
        indices section =
            List.concatMap
                (\side ->
                    let
                        a : Int
                        a =
                            (section - 1) * sides + side

                        b : Int
                        b =
                            (section - 1) * sides + modBy sides (side + 1)
                    in
                    [ a, b, a + sides, b, b + sides, a + sides ]
                )
                perimeter
    in
    E.object
        [ ( "positions", E.list E.float (List.concatMap ring sections) )
        , ( "indices", E.list E.int (List.concatMap indices (List.range 1 (List.length sections - 1))) )
        , ( "ringBlend"
          , E.list
                (\side -> E.float (M.clamp 0 1 ((-(sin (2 * pi * toFloat side / toFloat sides)) - 0.04) * 2.4)))
                perimeter
          )
        ]


encodeFin : Point -> List Point -> List ( String, E.Value )
encodeFin ( dx, dy, dz ) outline =
    let
        count : Int
        count =
            List.length outline

        divisor : Float
        divisor =
            toFloat count

        ( cx, cy, cz ) =
            List.foldl (\( x, y, z ) ( a, b, c ) -> ( a + x / divisor, b + y / divisor, c + z / divisor ))
                ( 0, 0, 0 )
                outline

        indices : Int -> List Int
        indices index =
            let
                next : Int
                next =
                    modBy count (index + 1)
            in
            [ index, next, count, next, index, count + 1 ]
    in
    [ ( "positions", E.list E.float (List.concatMap point outline ++ [ cx + dx, cy + dy, cz + dz, cx - dx, cy - dy, cz - dz ]) )
    , ( "indices", E.list E.int (List.concatMap indices (List.range 0 (count - 1))) )
    ]
