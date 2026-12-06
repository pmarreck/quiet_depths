module CivilianShipModel exposing (design)

import Json.Encode as E
import ModelPlan exposing (Part, Point, Shape(..), coordinates, part, rotated)
import Sim.Vessel as Vessel exposing (Civilian(..))


type alias Lamp =
    { position : Point, color : Int, size : Float, sector : String }


design : Civilian -> E.Value
design kind =
    let
        dimensions : Vessel.CivilianSize
        dimensions =
            Vessel.civilianSize kind

        deck : Float
        deck =
            dimensions.freeboard

        signal : Point
        signal =
            ( 0, dimensions.height, -1 )

        sideZ : Float
        sideZ =
            if kind == Tanker then
                53

            else
                -1

        lamps : List Lamp
        lamps =
            [ Lamp ( negate dimensions.halfBeam, deck + 0.6, sideZ ) 0x00FF483C 13 "port"
            , Lamp ( dimensions.halfBeam, deck + 0.6, sideZ ) 0x005BFF96 13 "starboard"
            , Lamp ( 0, deck + 0.5, dimensions.halfLength - 0.3 ) 0x00FFF4DE 12 "stern"
            ]
                ++ (case kind of
                        Sailboat ->
                            [ Lamp signal 0x00FF483C 3 "all"
                            , Lamp ( 0, dimensions.height - 1.65, -1 ) 0x005BFF96 3 "all"
                            ]

                        Tanker ->
                            [ Lamp ( 0, 15, -62 ) 0x00FFF4DE 20 "forward"
                            , Lamp ( 0, dimensions.height, 57 ) 0x00FFF4DE 25 "forward"
                            ]

                        _ ->
                            [ Lamp signal 0x00FFF4DE 15 "forward" ]
                   )
    in
    E.object
        [ ( "scale", E.float 1 )
        , ( "signalAt", point signal )
        , ( "flagAt", point signal )
        , ( "bridgeAt", point ( dimensions.halfBeam, deck + 0.6, sideZ ) )
        , ( "parts", E.list ModelPlan.encode (parts kind dimensions) )
        , ( "navigation", E.list light lamps )
        ]


point : Point -> E.Value
point =
    E.list E.float << coordinates


light : Lamp -> E.Value
light lamp =
    E.object
        [ ( "position", point lamp.position )
        , ( "color", E.int lamp.color )
        , ( "size", E.float lamp.size )
        , ( "sector", E.string lamp.sector )
        ]


parts : Civilian -> Vessel.CivilianSize -> List Part
parts kind dimensions =
    let
        deck : Float
        deck =
            dimensions.freeboard
    in
    case kind of
        Tanker ->
            [ part "aft superstructure" (Box ( 20, 11, 24 )) 0x00D4CFC0 ( 0, deck + 5.5, 58 )
            , part "bridge glazing" (Box ( 20.4, 2, 9 )) 0x002A444B ( 0, deck + 11, 52 )
            , part "bridge roof" (Box ( 21, 0.75, 11 )) 0x00D4CFC0 ( 0, deck + 12, 52 )
            , part "exhaust stack" (Box ( 5, 9, 6 )) 0x00853B32 ( 0, deck + 13.5, 68 )
            , part "aft mast" (Column 0.25 0.4 12 8) 0x00D4CFC0 ( 0, 22, 57 )
            , part "foremast" (Column 0.14 0.25 8 8) 0x0065524B ( 0, 11, -62 )
            , part "cargo piping" (Column 0.55 0.55 118 8) 0x00905A4B ( 0, deck + 1.7, -21 )
                |> rotated ( pi / 2, 0, 0 )
            ]
                ++ List.map (\z -> part "tank access" (Box ( 21, 1.1, 4 )) 0x007B4D42 ( 0, deck + 0.75, z )) [ -63, -48, -33, -18, -3, 12, 27 ]

        Sailboat ->
            [ part "mast" (Column 0.065 0.1 (dimensions.height - deck) 8) 0x00B1A68F ( 0, (dimensions.height + deck) / 2, -1 )
            , part "boom" (Box ( 0.1, 0.14, 5.7 )) 0x009C8770 ( 0, deck + 1.45, 1.75 )
            , part "mainsail" (Plate [ ( 1.5, 0 ), ( 12.6, -0.06 ), ( 1.45, -5.7 ) ] 0.04) 0x00F1E4C8 ( 0, deck, -1 )
                |> rotated ( 0, 0.18, pi / 2 )
            , part "jib" (Plate [ ( 1.1, 0.2 ), ( 10.2, 0.25 ), ( 0.55, 7 ) ] 0.04) 0x00DDD3BE ( 0, deck, -1 )
                |> rotated ( 0, 0.16, pi / 2 )
            , part "cabin" (Box ( 2.6, 0.53, 3.2 )) 0x00EADCCC ( 0, deck + 0.33, -1.3 )
            , part "keel fin" (Box ( 0.27, 0.75, 1.75 )) 0x00654438 ( 0, -1.68, 0.25 )
            , part "ballast bulb" (Column 0.24 0.24 1.9 10) 0x0048332F ( 0, -2.05, 0.31 )
                |> rotated ( pi / 2, 0, 0 )
            ]

        Motorboat ->
            [ part "wheelhouse" (Box ( 2.55, 1.18, 3.5 )) 0x00DEDBC5 ( 0, deck + 0.69, 0.9 )
            , part "windshield" (Box ( 2.36, 0.44, 0.23 )) 0x0029444A ( 0, deck + 1.1, -0.9 )
            , part "cabin roof" (Box ( 2.7, 0.13, 3.6 )) 0x00F2ECDE ( 0, deck + 1.36, 0.9 )
            ]

        Speedboat ->
            [ part "low windscreen" (Box ( 1.87, 0.4, 0.12 )) 0x0028363A ( 0, deck + 0.31, 0.65 )
                |> rotated ( -0.62, 0, 0 )
            , part "cockpit" (Box ( 1.75, 0.15, 1.9 )) 0x004A3934 ( 0, deck + 0.1, 1.66 )
            , part "engine hatch" (Box ( 1.85, 0.19, 1.77 )) 0x00BA3930 ( 0, deck + 0.11, 3.55 )
            ]
