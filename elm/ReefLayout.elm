module ReefLayout exposing (decoder)

{-| Seeded scenery around the patrol or casualty location. The renderer
grounds each part against the same chart triangles used by the seabed.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import Sim.Coast as Coast
import Sim.Mechanics exposing (rad)
import Sim.SurfaceMotion exposing (hash01)


type alias Center =
    { x : Float, y : Float }


type alias Ground =
    { x : Float, north : Float, yaw : Float, lift : Float }


type alias Piece =
    { ground : Ground, scale : Point }


type alias Patch =
    { rock : Piece, color : Int, gravel : List Piece, sponge : Piece, kelp : Maybe Ground }


decoder : D.Decoder E.Value
decoder =
    D.map3 layout
        (D.field "anchor" center)
        (D.field "seed" D.float)
        (D.field "site" (D.nullable center))


center : D.Decoder Center
center =
    D.map2 Center (D.field "x" D.float) (D.field "y" D.float)


patch : Center -> Float -> Int -> Patch
patch anchor seed index =
    let
        i : Float
        i =
            toFloat index

        angle : Float
        angle =
            hash01 91 i * pi * 2

        radius : Float
        radius =
            12 + hash01 92 i * 210

        x : Float
        x =
            anchor.x + sin angle * radius

        north : Float
        north =
            anchor.y + cos angle * radius

        height : Float
        height =
            1 + hash01 94 i * 2

        common : Bool
        common =
            modBy 3 index /= 0

        gravel : Int -> Piece
        gravel j =
            let
                k : Float
                k =
                    3 * toFloat (index * 4 + j)

                size : Float
                size =
                    0.25 + hash01 seed k * 0.9
            in
            Piece
                (Ground (x + (hash01 seed (k + 1) - 0.5) * 18)
                    (north + (hash01 seed (k + 2) - 0.5) * 18)
                    (toFloat j * 2.4)
                    (size * 0.2)
                )
                ( size * 1.6, size * 0.65, size )

        spongeHeight : Float
        spongeHeight =
            0.45 + hash01 seed (i + 600)
    in
    Patch
        (Piece (Ground x north angle (height * 0.4)) ( 1 + hash01 93 i * 4, height, 1 + hash01 95 i * 4 ))
        (if common then
            0x00496561

         else
            0x007C7060
        )
        (List.map gravel [ 0, 1, 2, 3 ])
        (Piece (Ground (x + 2.3 * cos i) (north + 3.5) angle (spongeHeight * 0.48)) ( 1, spongeHeight, 1 ))
        (if common then
            Nothing

         else
            Just (Ground (x + 4) north 0 0)
        )


encodeGround : Ground -> E.Value
encodeGround ground =
    E.list E.float [ ground.x, ground.north, ground.yaw, ground.lift ]


encodePiece : Piece -> E.Value
encodePiece piece =
    E.object
        [ ( "ground", encodeGround piece.ground )
        , ( "scale", E.list E.float (coordinates piece.scale) )
        ]


encodePatch : Patch -> E.Value
encodePatch bed =
    E.object
        [ ( "rock", encodePiece bed.rock )
        , ( "color", E.int bed.color )
        , ( "gravel", E.list encodePiece bed.gravel )
        , ( "sponge", encodePiece bed.sponge )
        , ( "kelp", Maybe.map encodeGround bed.kelp |> Maybe.withDefault E.null )
        ]


arm : Float -> E.Value
arm index =
    let
        angle : Float
        angle =
            index * pi / 4

        x : Float
        x =
            sin angle

        z : Float
        z =
            cos angle
    in
    E.list (E.list E.float << coordinates) [ ( 0, 0.3, 0 ), ( x, 0.1, z ), ( x * 2, 0.15, z * 2 ) ]


layout : Center -> Float -> Maybe Center -> E.Value
layout anchor seed site =
    E.object
        [ ( "patches", E.list (encodePatch << patch anchor seed) (List.range 0 34) )
        , ( "outcrops"
          , E.list
                (\rock -> encodePiece (Piece (Ground rock.x rock.y -(rad rock.heading) 0) ( rock.width, rock.height, rock.length )))
                (site |> Maybe.map (\target -> Coast.shelfOutcrops target seed) |> Maybe.withDefault [])
          )
        , ( "kelpStems"
          , E.list
                (\j -> E.list E.float [ 7 + j, j * 0.5, (7 + j) / 2, (j - 2) * 0.15 ])
                [ 0, 1, 2, 3 ]
          )
        , ( "octopusGround"
          , E.list
                (\j -> encodeGround (Ground (anchor.x - 25 + j * 28) (anchor.y + 25) (hash01 seed j * pi * 2) -0.04))
                [ 0, 1, 2 ]
          )
        , ( "octopusArms", E.list (arm << toFloat) (List.range 0 7) )
        ]
