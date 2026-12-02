module SwimmerModel exposing (model)

{-| Humpback and reef shark figures, with their anatomical outlines in
body-length units. Three.js binds the whale's joints and makes tube and
sphere geometry for the markings.
-}

import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import SwimmerMesh exposing (Station)


type alias Profile =
    { first : Station, rest : List Station, last : Station }


profile : Bool -> Profile
profile whale =
    if whale then
        let
            last : Station
            last =
                Station 0.32 0.03 0.039 0
        in
        Profile (Station -0.53 0.009 0.008 0.024)
            [ Station -0.49 0.079 0.032 0.015
            , Station -0.42 0.116 0.064 0.003
            , Station -0.28 0.129 0.091 -0.002
            , Station -0.08 0.119 0.11 0.002
            , Station 0.1 0.095 0.088 0.014
            , Station 0.24 0.053 0.061 0.013
            , last
            ]
            last

    else
        let
            last : Station
            last =
                Station 0.32 0.032 0.04 0
        in
        Profile (Station -0.53 0.001 0.002 -0.025)
            [ Station -0.46 0.048 0.037 -0.014
            , Station -0.34 0.094 0.084 0
            , Station -0.16 0.111 0.103 0
            , Station 0.04 0.104 0.092 0
            , Station 0.2 0.067 0.062 0
            , last
            ]
            last


skinPoint : Profile -> Float -> Float -> Float -> Float -> Point
skinPoint anatomy z angle side offset =
    let
        bracket : Station -> List Station -> ( Station, Station )
        bracket previous candidates =
            case candidates of
                current :: rest ->
                    if current.z >= z then
                        ( previous, current )

                    else
                        bracket current rest

                [] ->
                    ( previous, previous )

        ( a, b ) =
            if anatomy.first.z >= z then
                ( anatomy.first, anatomy.first )

            else
                bracket anatomy.first anatomy.rest

        width : Float
        width =
            b.z - a.z

        fraction : Float
        fraction =
            if width == 0 then
                z - a.z

            else
                (z - a.z) / width

        interpolate : (Station -> Float) -> Float
        interpolate get =
            get a + (get b - get a) * fraction
    in
    ( side * (interpolate .width + offset) * cos angle
    , interpolate .center + (interpolate .height + offset) * sin angle
    , z
    )


type alias FinMount =
    { tail : Bool, flex : Bool, pale : Bool }


fin : FinMount -> Point -> List Point -> E.Value
fin mount lift outline =
    E.object
        ([ ( "kind", E.string "fin" ), ( "tail", E.bool mount.tail ), ( "flex", E.bool mount.flex ), ( "pale", E.bool mount.pale ) ]
            ++ SwimmerMesh.encodeFin lift outline
        )


sphere : Bool -> Float -> Point -> E.Value
sphere dark radius whereAt =
    E.object
        [ ( "kind", E.string "sphere" )
        , ( "dark", E.bool dark )
        , ( "radius", E.float radius )
        , ( "position", E.list E.float (coordinates whereAt) )
        ]


mark : Float -> List Point -> E.Value
mark width outline =
    E.object [ ( "kind", E.string "mark" ), ( "width", E.float width ), ( "outline", E.list (E.list E.float << coordinates) outline ) ]


swimmerSide : Bool -> Profile -> Float -> List E.Value
swimmerSide whale anatomy side =
    let
        mirror : List Point -> List Point
        mirror =
            List.map (\( x, y, z ) -> ( side * x, y, z ))

        skin : Float -> Float -> Float -> Point
        skin z angle =
            skinPoint anatomy z angle side

        ordinary : FinMount
        ordinary =
            FinMount False False False

        bumps : List Float
        bumps =
            List.map toFloat (List.range 0 4)
    in
    if whale then
        [ sphere False 0.006 (skin -0.28 0.07 0.001)
        , fin { ordinary | pale = True }
            ( 0, 0.011, 0 )
            (mirror [ ( 0.102, -0.033, -0.23 ), ( 0.156, -0.052, -0.212 ), ( 0.183, -0.071, -0.179 ), ( 0.211, -0.073, -0.162 ), ( 0.242, -0.088, -0.121 ), ( 0.264, -0.091, -0.103 ), ( 0.326, -0.112, -0.03 ), ( 0.385, -0.124, 0.072 ), ( 0.325, -0.104, 0.044 ), ( 0.236, -0.078, -0.009 ), ( 0.163, -0.055, -0.085 ), ( 0.109, -0.038, -0.122 ) ])
        , fin { ordinary | tail = True }
            ( 0, 0.009, 0 )
            (mirror [ ( 0, 0.011, 0.095 ), ( 0.076, 0.023, 0.092 ), ( 0.137, 0.034, 0.115 ), ( 0.206, 0.046, 0.159 ), ( 0.234, 0.061, 0.211 ), ( 0.19, 0.041, 0.193 ), ( 0.154, 0.03, 0.19 ), ( 0.12, 0.025, 0.18 ), ( 0.084, 0.012, 0.189 ), ( 0.047, 0.007, 0.18 ), ( 0, 0.008, 0.15 ) ])
        , mark 0.0024 (List.indexedMap (\index z -> skin z (-0.12 - toFloat index * 0.04) 0.003) [ -0.51, -0.485, -0.42, -0.36, -0.3 ])
        ]
            ++ List.map (\j -> mark 0.0013 (List.map (\z -> skin z (-0.53 - j * 0.18) 0.002) [ -0.49, -0.42, -0.36, -0.28, -0.2 ])) bumps
            ++ List.map (\j -> sphere True (0.005 + j * 0.0006) (skin (-0.505 + j * 0.021) 0.56 0.001)) bumps

    else
        [ sphere False 0.009 (skin -0.34 0.07 0.001)
        , fin ordinary ( 0, 0.011, 0 ) (mirror [ ( 0.082, -0.038, -0.16 ), ( 0.14, -0.06, -0.13 ), ( 0.27, -0.093, 0.08 ), ( 0.17, -0.069, 0.049 ), ( 0.086, -0.043, -0.04 ) ])
        ]
            ++ List.map (\j -> mark 0.0022 (mirror [ ( 0.1, 0.033, -0.265 + j * 0.013 ), ( 0.108, 0, -0.27 + j * 0.013 ), ( 0.104, -0.034, -0.25 + j * 0.013 ) ])) bumps
            ++ [ fin ordinary ( 0, 0.006, 0 ) (mirror [ ( 0.04, -0.052, 0.13 ), ( 0.112, -0.083, 0.24 ), ( 0.043, -0.045, 0.19 ) ]) ]


axialFins : Bool -> List E.Value
axialFins whale =
    if whale then
        [ fin (FinMount False True False)
            ( 0.009, 0, 0 )
            [ ( 0, 0.068, 0.17 ), ( 0, 0.112, 0.198 ), ( 0, 0.125, 0.238 ), ( 0, 0.07, 0.227 ), ( 0, 0.056, 0.264 ) ]
        ]

    else
        [ fin (FinMount False False False)
            ( 0.009, 0, 0 )
            [ ( 0, 0.09, -0.105 ), ( 0, 0.225, -0.012 ), ( 0, 0.236, 0.015 ), ( 0, 0.116, 0.028 ), ( 0, 0.081, 0.082 ) ]
        , fin (FinMount True False False)
            ( 0.008, 0, 0 )
            [ ( 0, 0.014, 0.09 ), ( 0, 0.198, 0.22 ), ( 0, 0.2, 0.244 ), ( 0, 0.038, 0.194 ), ( 0, 0.008, 0.16 ), ( 0, -0.095, 0.201 ), ( 0, -0.103, 0.18 ), ( 0, -0.014, 0.1 ) ]
        , fin (FinMount False False False) ( 0.004, 0, 0 ) [ ( 0, 0.046, 0.245 ), ( 0, 0.093, 0.295 ), ( 0, 0.044, 0.31 ) ]
        ]


model : Bool -> E.Value
model whale =
    let
        anatomy : Profile
        anatomy =
            profile whale

        last : Station
        last =
            anatomy.last

        ( name, length, colors ) =
            if whale then
                ( "Humpback whale", 14, [ 0x00344954, 0x00B6C1B6 ] )

            else
                ( "Reef shark", 3.8, [ 0x00607D83, 0x00C6D4BF ] )
    in
    E.object
        [ ( "name", E.string name )
        , ( "length", E.float length )
        , ( "colors", E.list E.int colors )
        , ( "body", SwimmerMesh.encodeBody anatomy.first anatomy.rest )
        , ( "tail", SwimmerMesh.encodeBody { last | z = 0 } [ Station 0.075 0.022 0.033 0.001, Station 0.14 0.009 0.018 0.008, Station 0.16 0.003 0.008 0.012 ] )
        , ( "details", E.list identity (swimmerSide whale anatomy -1 ++ swimmerSide whale anatomy 1 ++ axialFins whale) )
        ]
