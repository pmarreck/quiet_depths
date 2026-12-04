module ChartTiles exposing (decoder)

{-| Terrain samples, contour pixels and placements for the cached chart
tiles. The native Canvas owns its image buffers.
-}

import Array
import Bitwise
import Json.Decode as D
import Json.Encode as E
import RenderTerrain exposing (chartDecoder)
import Sim.Coast as Coast exposing (Coastline)
import Sim.Math as M


tileSize : Int
tileSize =
    192


spacing : Int
spacing =
    6


stride : Int
stride =
    tileSize // spacing + 1


type alias Paint buffer =
    Int -> Float -> Float -> Float -> buffer -> buffer


fillPixels : (Int -> Float) -> (Int -> Float -> Float -> Float -> buffer -> buffer) -> buffer -> buffer
fillPixels get write buffer =
    fillCells get write 0 0 buffer


fillCells : (Int -> Float) -> Paint buffer -> Int -> Int -> buffer -> buffer
fillCells get write x y buffer =
    if y == stride - 1 then
        buffer

    else if x == stride - 1 then
        fillCells get write 0 (y + 1) buffer

    else
        let
            index : Int
            index =
                y * stride + x

            top : Float
            top =
                get index

            bottom : Float
            bottom =
                get (index + stride)

            cell : Cell
            cell =
                { top = top
                , bottom = bottom
                , upperDelta = get (index + 1) - top
                , lowerDelta = get (index + stride + 1) - bottom
                }
        in
        fillCells get
            write
            (x + 1)
            y
            (fillColumns write cell ((y * tileSize + x) * spacing) 0 buffer)


type alias Cell =
    { top : Float, bottom : Float, upperDelta : Float, lowerDelta : Float }


fillColumns : Paint buffer -> Cell -> Int -> Int -> buffer -> buffer
fillColumns write cell start x buffer =
    if x == spacing then
        buffer

    else
        let
            u : Float
            u =
                (toFloat x + 0.5) / toFloat spacing

            top : Float
            top =
                cell.top + cell.upperDelta * u

            bottom : Float
            bottom =
                cell.bottom + cell.lowerDelta * u

            column : Column
            column =
                { top = top, delta = bottom - top, upperDelta = cell.upperDelta, lowerDelta = cell.lowerDelta }
        in
        fillColumns write cell start (x + 1) (fillColumn write column (start + x) 0 buffer)


type alias Column =
    { top : Float, delta : Float, upperDelta : Float, lowerDelta : Float }


fillColumn : Paint buffer -> Column -> Int -> Int -> buffer -> buffer
fillColumn write column start y buffer =
    if y == spacing then
        buffer

    else
        let
            v : Float
            v =
                (toFloat y + 0.5) / toFloat spacing

            depth : Float
            depth =
                column.top + column.delta * v

            slope : Float
            slope =
                (abs (column.upperDelta * (1 - v) + column.lowerDelta * v) + abs column.delta) / toFloat spacing

            lift : Float
            lift =
                contourLift depth slope

            ( red, green, blue ) =
                ink depth
        in
        fillColumn write
            column
            start
            (y + 1)
            (write (start + y * tileSize) (red + lift) (green + lift) (blue + lift) buffer)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "constants" ->
                        D.succeed (E.object [ ( "tileSize", E.int tileSize ), ( "cacheLimit", E.int 96 ) ])

                    "layout" ->
                        D.map6 layout
                            (D.field "width" D.float)
                            (D.field "height" D.float)
                            (D.field "cx" D.float)
                            (D.field "cy" D.float)
                            (D.field "scale" D.float)
                            (D.field "logScale" D.float)

                    "sample" ->
                        D.map4 (\chart x y scale -> E.list E.float (sampleGrid chart x y scale))
                            chartDecoder
                            (D.field "column" D.int)
                            (D.field "row" D.int)
                            (D.field "scale" D.float)

                    "pixel" ->
                        D.map3 (\grid x y -> E.int (pixel (\i -> Array.get i grid |> Maybe.withDefault (0 / 0)) x y))
                            (D.field "grid" (D.array D.float))
                            (D.field "x" D.int)
                            (D.field "y" D.int)

                    "pixels" ->
                        D.map
                            (\grid ->
                                fillPixels (\index -> Array.get index grid |> Maybe.withDefault (0 / 0))
                                    (\index red green blue -> Array.set index (packedPixel red green blue))
                                    (Array.repeat (tileSize * tileSize) 0)
                                    |> E.array E.int
                            )
                            (D.field "grid" (D.array D.float))

                    _ ->
                        D.fail ("Unknown chart tile operation " ++ kind)
            )


layout : Float -> Float -> Float -> Float -> Float -> Float -> E.Value
layout width height cx cy scale logScale =
    let
        sampled : Float
        sampled =
            2 ^ (toFloat (round (logScale * 2)) / 2)

        size : Float
        size =
            toFloat tileSize * scale / sampled

        position : Int -> Int -> E.Value
        position column row =
            E.object
                [ ( "column", E.int column )
                , ( "row", E.int row )
                , ( "left", E.float (cx + toFloat column * size) )
                , ( "top", E.float (cy + toFloat row * size) )
                ]

        placements : List E.Value
        placements =
            if 0 < size && not (List.any (\n -> isNaN n || isInfinite n) [ size, width, height, cx, cy ]) then
                let
                    columns : List Int
                    columns =
                        List.range (floor (-cx / size)) (ceiling ((width - cx) / size) - 1)
                in
                List.range (floor (-cy / size)) (ceiling ((height - cy) / size) - 1)
                    |> List.concatMap (\row -> List.map (\column -> position column row) columns)

            else
                []
    in
    E.object [ ( "scale", E.float sampled ), ( "extent", E.float (size + 0.25) ), ( "tiles", E.list identity placements ) ]


sampleGrid : Maybe Coastline -> Int -> Int -> Float -> List Float
sampleGrid chart x y scale =
    let
        coordinates : List Int
        coordinates =
            List.range 0 (stride - 1)

        sample : Int -> Int -> Float
        sample col row =
            Coast.chartDepth chart
                (toFloat (x * tileSize + col * spacing) / scale)
                (negate (toFloat (y * tileSize + row * spacing)) / scale)
    in
    List.concatMap (\row -> List.map (\col -> sample col row) coordinates) coordinates


pixel : (Int -> Float) -> Int -> Int -> Int
pixel get x y =
    let
        i : Int
        i =
            (y // spacing) * stride + x // spacing

        u : Float
        u =
            (toFloat (modBy spacing x) + 0.5) / toFloat spacing

        v : Float
        v =
            (toFloat (modBy spacing y) + 0.5) / toFloat spacing

        a : Float
        a =
            get i

        b : Float
        b =
            get (i + 1)

        c : Float
        c =
            get (i + stride)

        d : Float
        d =
            get (i + stride + 1)

        upperDelta : Float
        upperDelta =
            b - a

        lowerDelta : Float
        lowerDelta =
            d - c

        top : Float
        top =
            a + upperDelta * u

        low : Float
        low =
            c + lowerDelta * u

        depth : Float
        depth =
            top + (low - top) * v

        slope : Float
        slope =
            (abs (upperDelta * (1 - v) + lowerDelta * v) + abs (low - top)) / toFloat spacing

        lift : Float
        lift =
            contourLift depth slope

        ( r, g, blue ) =
            ink depth
    in
    packedPixel (r + lift) (g + lift) (blue + lift)


packedPixel : Float -> Float -> Float -> Int
packedPixel red green blue =
    Bitwise.or 0xFF000000
        (Bitwise.or
            (Bitwise.shiftLeftBy 16 (byte blue))
            (Bitwise.or (Bitwise.shiftLeftBy 8 (byte green)) (byte red))
        )


contourLift : Float -> Float -> Float
contourLift depth slope =
    if 0.001 < slope then
        let
            line : Float
            line =
                if depth < 0 || 255 < depth then
                    abs depth

                else
                    abs (depth - 40 * toFloat (round (depth / 40)))
        in
        M.max 0 (1 - line / (0.65 * slope))
            * (if abs depth < 4 then
                65

               else
                25
              )

    else
        0


landInk : ( Float, Float, Float )
landInk =
    ( 83, 103, 80 )


shallowInk : ( Float, Float, Float )
shallowInk =
    ( 56, 89, 87 )


shelfInk : ( Float, Float, Float )
shelfInk =
    ( 38, 72, 73 )


slopeInk : ( Float, Float, Float )
slopeInk =
    ( 27, 55, 59 )


deepInk : ( Float, Float, Float )
deepInk =
    ( 20, 42, 45 )


ink : Float -> ( Float, Float, Float )
ink depth =
    if depth < 0 then
        landInk

    else if depth < 60 then
        shallowInk

    else if depth < 120 then
        shelfInk

    else if depth < 180 then
        slopeInk

    else
        deepInk


{-| The contour adds at most 65 to any channel. Match the clamped canvas
buffer's ties-to-even rounding, including a nonfinite sample.
-}
byte : Float -> Int
byte value =
    if isNaN value then
        0

    else
        let
            rounded : Int
            rounded =
                round value
        in
        if toFloat rounded - value == 0.5 && modBy 2 rounded == 1 then
            rounded - 1

        else
            rounded
