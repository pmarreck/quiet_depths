module SurfaceShipModel exposing (decoder)

{-| The surface ship silhouettes and their upper-deck fittings. The
waterline hull profile is shared with the other render and sim geometry.
-}

import CivilianShipModel
import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Part, Point, Shape(..), part, rotated)
import Sim.Math as M
import Sim.Vessel as Vessel


type Class
    = Merchant
    | Escort
    | Fishing


type alias Deck =
    { scale : Float
    , bridgeZ : Float
    , beam : Float
    , bridgeY : Float
    , mainLength : Float
    , mainFloor : Float
    , mastZ : Float
    , mastY : Float
    , mastBase : Float
    , funnelZ : Float
    , rail : List Point
    }


type alias Paint =
    { steel : Int, cream : Int, glass : Int, charcoal : Int, timber : Int, ocher : Int }


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "classes" ->
                        D.succeed
                            (Vessel.kinds
                                |> List.filter (\vessel -> vessel /= Vessel.Submarine && vessel /= Vessel.Surface Vessel.Carrier)
                                |> E.list (E.string << Vessel.kindName)
                            )

                    "model" ->
                        D.field "class" D.string
                            |> D.andThen
                                (\name ->
                                    case name of
                                        "merchant" ->
                                            D.succeed merchant

                                        "escort" ->
                                            D.succeed escort

                                        "fishing" ->
                                            D.succeed fishing

                                        _ ->
                                            case Vessel.fromName name of
                                                Just (Vessel.Surface (Vessel.Civilian civilian)) ->
                                                    D.succeed (CivilianShipModel.design civilian)

                                                _ ->
                                                    D.fail ("Unknown surface ship " ++ name)
                                )

                    _ ->
                        D.fail ("Unknown surface ship geometry " ++ kind)
            )


merchant : E.Value
merchant =
    design Merchant


escort : E.Value
escort =
    design Escort


fishing : E.Value
fishing =
    design Fishing


layout : Class -> Deck
layout vessel =
    case vessel of
        Merchant ->
            Deck 1 33 18 16 30 7 -15 39 8 48 [ ( 0.12, 11.7, -64 ), ( 5.1, 10.1, -53 ), ( 9.5, 8.9, -40 ) ]

        Escort ->
            Deck 0.78 -14 13.6 13.2 23 6.4 -11 39 18.2 9 [ ( 0.1, 10.8, -64 ), ( 2.4, 8.9, -53 ), ( 4.9, 7.5, -40 ) ]

        Fishing ->
            Deck 0.38 -20 16.5 12.8 23 7 -17 32 17.8 -6 [ ( 0.1, 12.7, -58 ), ( 7.2, 10, -48 ), ( 11.5, 8.2, -36 ) ]


paint : Class -> Paint
paint vessel =
    let
        ( steel, cream ) =
            if vessel == Escort then
                ( 0x0078878A, 0x0089979A )

            else
                ( 0x00747D75, 0x00CFC8A7 )
    in
    Paint steel cream 0x00243C46 0x00343B3A 0x00906E4E 0x00AD7442


design : Class -> E.Value
design vessel =
    let
        deck : Deck
        deck =
            layout vessel

        materials : Paint
        materials =
            paint vessel

        ( w, y, z ) =
            ( deck.beam, deck.bridgeY, deck.bridgeZ )

        parts : List Part
        parts =
            [ house "deckhouse" (w + 1.6) deck.mainLength deck.mainFloor (y - deck.mainFloor) z materials.steel
            , house "wheelhouse" w 14 y 3 (z - 2) materials.cream
            , house "bridge glazing" (w + 0.15) 14.1 (y + 2.95) 2.1 (z - 2) materials.glass
            , house "bridge roof" (w + 1.3) 15.3 (y + 5) 0.8 (z - 2) materials.cream
            ]
                ++ List.map (\x -> box "window mullion" ( 0.25, 2.2, 0.3 ) ( x * w, y + 4, z - 9.05 ) materials.cream) [ -0.22, 0, 0.22 ]
                ++ List.concatMap
                    (\side ->
                        List.map (\offset -> box "window mullion" ( 0.25, 2.2, 0.28 ) ( side * w * 0.5, y + 4, z + offset ) materials.cream) [ 0, 3.5 ]
                    )
                    [ -1, 1 ]
                ++ rigging vessel deck materials
                ++ List.concatMap (forecastle vessel deck materials) [ -1, 1 ]
                ++ fittings vessel deck materials

        point : Point -> E.Value
        point ( x, up, ahead ) =
            E.list E.float [ x, up, ahead ]
    in
    E.object
        [ ( "scale", E.float deck.scale )
        , ( "signalAt", point ( 2, deck.mastY - 5, deck.mastZ + 1 ) )
        , ( "flagAt", point ( 0, deck.mastY - 1, deck.mastZ + 1 ) )
        , ( "bridgeAt", point ( w / 2, y + 4, z ) )
        , ( "parts", E.list ModelPlan.encode parts )
        ]


box : String -> Point -> Point -> Int -> Part
box name size position color =
    part name (Box size) color position


house : String -> Float -> Float -> Float -> Float -> Float -> Int -> Part
house name width length y height z color =
    let
        outline : List ( Float, Float )
        outline =
            List.map (\( x, v ) -> ( x * width / 2, -v * length / 2 ))
                [ ( -0.72, -1 ), ( 0.72, -1 ), ( 1, -0.61 ), ( 1, 1 ), ( -1, 1 ), ( -1, -0.61 ) ]
    in
    part name (Plate outline height) color ( 0, y, z )


spar : String -> Point -> Point -> Float -> Int -> Part
spar name ( x, y, z ) ( toX, toY, toZ ) radius color =
    let
        dx : Float
        dx =
            toX - x

        dy : Float
        dy =
            toY - y

        dz : Float
        dz =
            toZ - z

        length : Float
        length =
            M.hypot3 dx dy dz
    in
    part name (Column (radius * 0.76) radius length 7) color ( x + dx / 2, y + dy / 2, z + dz / 2 )
        |> rotated ( atan2 dz dy, 0, negate (asin (dx / length)) )


rigging : Class -> Deck -> Paint -> List Part
rigging vessel deck materials =
    let
        ( funnel, cap, painted ) =
            if vessel == Escort then
                ( 3.3, 2.65, materials.steel )

            else
                ( 2.4, 1.95, materials.ocher )
    in
    [ spar "signal mast" ( 0, deck.mastBase, deck.mastZ ) ( 0, deck.mastY, deck.mastZ + 1 ) 0.56 materials.steel
    , spar "yardarm" ( -6, deck.mastY - 4, deck.mastZ + 1 ) ( 6, deck.mastY - 4, deck.mastZ + 1 ) 0.24 materials.steel
    , spar "funnel" ( 0, 8, deck.funnelZ ) ( 0, deck.bridgeY + 12, deck.funnelZ + 2 ) funnel painted
    , spar "funnel cap" ( 0, deck.bridgeY + 10, deck.funnelZ + 1.8 ) ( 0, deck.bridgeY + 13, deck.funnelZ + 2.1 ) cap materials.charcoal
    ]


forecastle : Class -> Deck -> Paint -> Float -> List Part
forecastle vessel deck materials side =
    let
        ( x, z, h ) =
            case vessel of
                Merchant ->
                    ( 4, -44, 9.7 )

                Escort ->
                    ( 2.5, -44, 8.5 )

                Fishing ->
                    ( 4, -39, 9 )

        makeRail : Maybe Point -> List Point -> List Part
        makeRail previous remaining =
            case remaining of
                ( east, height, ahead ) :: rest ->
                    let
                        top : Point
                        top =
                            ( side * east, height + 1.1, ahead )
                    in
                    spar "rail stanchion" ( side * east, height + 1.1 - 1.35, ahead ) top 0.12 materials.cream
                        :: ((Maybe.map (\old -> [ spar "forecastle handrail" old top 0.13 materials.cream ]) previous |> Maybe.withDefault [])
                                ++ makeRail (Just top) rest
                           )

                [] ->
                    []
    in
    makeRail Nothing deck.rail
        ++ [ spar "mooring bollard" ( side * x, h - 0.7, z ) ( side * x, h + 0.8, z ) 0.46 materials.charcoal ]


fittings : Class -> Deck -> Paint -> List Part
fittings vessel deck materials =
    case vessel of
        Merchant ->
            List.concatMap
                (\z ->
                    [ box "hatch coaming" ( 14.4, 1.7, 15.6 ) ( 0, 9.3, z ) materials.charcoal
                    , box "cargo hatch" ( 14, 1.15, 15.1 ) ( 0, 10.65, z ) materials.timber
                    ]
                        ++ List.map (\seam -> box "hatch batten" ( 14.1, 0.17, 0.24 ) ( 0, 11.28, z + seam ) materials.steel) [ -3.8, 0, 3.8 ]
                )
                [ -41, -21, 1 ]
                ++ List.concatMap
                    (\side ->
                        let
                            tip : Point
                            tip =
                                ( side * 5.3, 20, deck.mastZ + side * 18 )
                        in
                        [ spar "cargo derrick" ( side * 0.65, 13, deck.mastZ ) tip 0.48 materials.ocher
                        , spar "topping lift" ( 0, deck.mastY - 2, deck.mastZ + 1 ) tip 0.13 materials.charcoal
                        ]
                    )
                    [ -1, 1 ]

        Escort ->
            [ house "after deckhouse" 12 21 6.5 5.2 24 materials.steel
            , house "forward turret" 6.1 7.4 8.1 3.6 -40 materials.steel
            , spar "barrel" ( 0, 10.5, -42 ) ( 0, 11.8, -51 ) 0.39 materials.charcoal
            , box "radar array" ( 7.4, 2, 0.55 ) ( 0, deck.mastY + 0.9, deck.mastZ + 1 ) materials.charcoal
            ]

        Fishing ->
            List.concatMap
                (\side ->
                    [ spar "trawl gantry leg" ( side * 10.3, 7.4, 30 ) ( side * 7, 21, 35 ) 0.78 materials.ocher
                    , spar "gantry brace" ( side * 10, 7.7, 41 ) ( side * 7, 20, 35 ) 0.5 materials.ocher
                    ]
                )
                [ -1, 1 ]
                ++ [ spar "trawl gantry beam" ( -7.3, 21, 35 ) ( 7.3, 21, 35 ) 0.83 materials.ocher
                   , spar "net drum" ( -4, 10, 14 ) ( 4, 10, 14 ) 2.6 materials.steel
                   , box "fish hold" ( 11, 1.3, 9 ) ( 0, 7.9, 1 ) materials.timber
                   ]
