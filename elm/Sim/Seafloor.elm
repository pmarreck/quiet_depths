module Sim.Seafloor exposing (floorSegments, floorSurface, floorWidth)

{-| The seabed as the renderer meshes it: a grid of cells, each split along
its bottom-left to top-right diagonal, so the boat rests on the triangle the
player sees. x and north are simulation coordinates; slope Z increases toward
world-space south.
-}

import Sim.Coast as Coast exposing (Coastline)


floorWidth : Float
floorWidth =
    16000


floorSegments : Float
floorSegments =
    140


floorSurface : Maybe Coastline -> Float -> Float -> { height : Float, slopeX : Float, slopeZ : Float }
floorSurface chart x north =
    let
        cell : Float
        cell =
            floorWidth / floorSegments

        half : Float
        half =
            floorWidth / 2

        col : Float
        col =
            toFloat (floor ((x + half) / cell))

        row : Float
        row =
            toFloat (floor ((half - north) / cell))

        west : Float
        west =
            col * cell - half

        top : Float
        top =
            half - row * cell

        u : Float
        u =
            (x - west) / cell

        v : Float
        v =
            (top - north) / cell

        upperTriangle : Bool
        upperTriangle =
            u + v <= 1

        corner : ( Float, Float )
        corner =
            if upperTriangle then
                ( west, top )

            else
                ( west + cell, top - cell )

        ( cornerDepth, bottomLeftDepth, topRightDepth ) =
            Coast.chartDepths3 chart corner ( west, top - cell ) ( west + cell, top )

        height : Float
        height =
            negate cornerDepth

        b : Float
        b =
            negate bottomLeftDepth

        d : Float
        d =
            negate topRightDepth
    in
    if upperTriangle then
        { height = height + (d - height) * u + (b - height) * v, slopeX = (d - height) / cell, slopeZ = (b - height) / cell }

    else
        { height = height + (height - b) * (u - 1) + (height - d) * (v - 1), slopeX = (height - b) / cell, slopeZ = (height - d) / cell }
