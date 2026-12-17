module Sim.Seafloor exposing (floorSegments, floorSurface, floorWidth)

{-| The seabed as the renderer meshes it: a grid of cells, each split along
its bottom-left to top-right diagonal, so the boat rests on the triangle the
player sees. x and north are simulation coordinates; slope Z increases toward
world-space south.
-}

import Sim.Coast as Coast exposing (Coastline)
import Sim.Finite as F


floorWidth : Float
floorWidth =
    16000


floorSegments : Float
floorSegments =
    140


cell : Float
cell =
    F.ratio floorWidth floorSegments |> Maybe.withDefault floorWidth


cellSize : Maybe F.NonZero
cellSize =
    F.divisor cell


inCells : Float -> Float
inCells distance =
    cellSize |> Maybe.andThen (\size -> F.quotient size distance) |> Maybe.withDefault 0


floorSurface : Maybe Coastline -> Float -> Float -> { height : Float, slopeX : Float, slopeZ : Float }
floorSurface chart x north =
    let
        half : Float
        half =
            floorWidth * 0.5

        col : Float
        col =
            toFloat (floor (inCells (x + half)))

        row : Float
        row =
            toFloat (floor (inCells (half - north)))

        west : Float
        west =
            col * cell - half

        top : Float
        top =
            half - row * cell

        u : Float
        u =
            inCells (x - west)

        v : Float
        v =
            inCells (top - north)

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
        { height = height + (d - height) * u + (b - height) * v, slopeX = inCells (d - height), slopeZ = inCells (b - height) }

    else
        { height = height + (height - b) * (u - 1) + (height - d) * (v - 1), slopeX = inCells (height - b), slopeZ = inCells (height - d) }
