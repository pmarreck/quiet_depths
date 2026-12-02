module RenderMechanics exposing (decoder)

{-| Scalar geometry for the browser scene. The capsule uses the checked
contact result shared with the simulation.
-}

import Json.Decode as D
import Json.Encode as E
import RenderSurface exposing (pointDecoder)
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.SurfaceMotion exposing (Point)


bearing : Float -> Float -> Float -> Float -> Float
bearing ax ay bx by =
    Mechanics.bearing { x = ax, y = ay } { x = bx, y = by }


distance : Float -> Float -> Float -> Float -> Float
distance ax ay bx by =
    Mechanics.distance { x = ax, y = ay } { x = bx, y = by }


separation : Float -> Float -> Float -> Float -> Float -> Float -> Float
separation ax ay ad bx by bd =
    Mechanics.separation (Point ax ay ad) (Point bx by bd)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "rotate" ->
                        D.field "degrees" D.float |> D.map (Mechanics.rad >> E.float)

                    "clamp" ->
                        D.map3 (\low high value -> E.float (M.clamp low high value))
                            (D.field "low" D.float)
                            (D.field "high" D.float)
                            (D.field "value" D.float)

                    "delta" ->
                        D.map2 (\a b -> E.float (Mechanics.delta a b)) (D.field "a" D.float) (D.field "b" D.float)

                    "bearing" ->
                        between bearing

                    "distance" ->
                        between distance

                    "separation" ->
                        D.map6 (\ax ay ad bx by bd -> E.float (separation ax ay ad bx by bd))
                            (D.at [ "a", "x" ] D.float)
                            (D.at [ "a", "y" ] D.float)
                            (D.at [ "a", "depth" ] D.float)
                            (D.at [ "b", "x" ] D.float)
                            (D.at [ "b", "y" ] D.float)
                            (D.at [ "b", "depth" ] D.float)

                    "capsule" ->
                        D.map5 (\p body halfLength radius pointRadius -> Mechanics.capsuleContact p body halfLength radius pointRadius |> Maybe.map encodeContact |> Maybe.withDefault E.null)
                            (D.field "point" pointDecoder)
                            (D.field "body" capsuleDecoder)
                            (D.field "halfLength" D.float)
                            (D.field "radius" D.float)
                            (D.field "pointRadius" D.float)

                    _ ->
                        D.fail ("Unknown scene geometry " ++ kind)
            )


between : (Float -> Float -> Float -> Float -> Float) -> D.Decoder E.Value
between calculate =
    D.map4 (\ax ay bx by -> E.float (calculate ax ay bx by))
        (D.at [ "a", "x" ] D.float)
        (D.at [ "a", "y" ] D.float)
        (D.at [ "b", "x" ] D.float)
        (D.at [ "b", "y" ] D.float)


capsuleDecoder : D.Decoder { x : Float, y : Float, depth : Float, heading : Float, pitch : Float }
capsuleDecoder =
    D.map3 (\p heading pitch -> { x = p.x, y = p.y, depth = p.depth, heading = heading, pitch = pitch })
        pointDecoder
        (D.field "heading" D.float)
        (D.maybe (D.field "pitch" D.float) |> D.map (Maybe.withDefault 0))


encodeContact : Mechanics.CapsuleContact -> E.Value
encodeContact c =
    E.object
        [ ( "penetration", E.float c.penetration ), ( "nx", E.float c.nx ), ( "ny", E.float c.ny ), ( "nd", E.float c.nd ) ]
