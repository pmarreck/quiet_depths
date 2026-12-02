module SonarStrip exposing (decoder, layout)

{-| The Scribbler's compressed range scale and the acoustic return and shadow
of a scanned hull. The host holds the height plate and writable line bytes.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.SonarTransmitters as Transmitters exposing (Profile(..))


type alias Plate =
    { x : Float, z : Float, width : Int, height : Int, cell : Float, heightStep : Float }


type alias Echo =
    { plate : Plate, along : Float, across : Float, sn : Float, cs : Float }


type alias Request =
    { length : Int, altitude : Float, echo : Echo }


type alias Raster a =
    { length : Int
    , band : Int -> Bool -> Float
    , relief : Int -> Int
    , pixel : Int -> Float
    , write : Int -> Float -> a -> a
    }


type alias Shadow =
    { end : Float, previous : Float }


type alias Sample =
    { height : Float, x : Float, z : Float, fitting : Bool }


type alias Band =
    { center : Float, half : Float }


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "layouts" ->
                        D.succeed
                            (E.object
                                [ ( "survey", strip Survey )
                                , ( "detail", strip Detail )
                                ]
                            )

                    "print" ->
                        D.field "input" D.value
                            |> D.map
                                (\input ->
                                    E.int
                                        (printWreck
                                            M.hypot2
                                            (\_ _ -> 0)
                                            (\_ -> 0)
                                            (\_ -> 0)
                                            (\_ _ count -> count + 1)
                                            input
                                            0
                                        )
                                )

                    _ ->
                        D.fail ("Unknown sonar strip " ++ kind)
            )


layout : Profile -> { width : Int, height : Int, rows : Float, near : Float }
layout profile =
    case profile of
        Survey ->
            { width = 384, height = 112, rows = 1.75, near = 80 }

        Detail ->
            { width = 512, height = 160, rows = 3, near = 45 }


strip : Profile -> E.Value
strip profile =
    let
        { width, height, rows, near } =
            layout profile

        range : Float
        range =
            Transmitters.range profile

        edge : Float -> Float
        edge u =
            let
                t : Float
                t =
                    M.abs u

                outer : Float
                outer =
                    M.max 0 (2 * t - 1)
            in
            M.sign u * (2 * near * t + (range - 2 * near) * outer * outer)

        band : Int -> E.Value
        band index =
            let
                left : Float
                left =
                    edge (2 * toFloat index / toFloat width - 1)

                right : Float
                right =
                    edge (2 * toFloat (index + 1) / toFloat width - 1)
            in
            E.object [ ( "center", E.float ((left + right) / 2) ), ( "half", E.float ((right - left) / 2) ) ]
    in
    E.object
        [ ( "width", E.int width )
        , ( "height", E.int height )
        , ( "rows", E.float rows )
        , ( "near", E.float near )
        , ( "range", E.float range )
        , ( "bands", E.list band (List.range 0 (width - 1)) )
        ]


request : D.Decoder Request
request =
    D.map3 Request
        (D.field "length" D.int)
        (D.field "altitude" D.float)
        (D.field "echo"
            (D.map5 Echo
                (D.field "plate"
                    (D.map6 Plate
                        (D.field "x" D.float)
                        (D.field "z" D.float)
                        (D.field "width" D.int)
                        (D.field "height" D.int)
                        (D.field "cell" D.float)
                        (D.field "heightStep" D.float)
                    )
                )
                (D.field "along" D.float)
                (D.field "across" D.float)
                (D.field "sin" D.float)
                (D.field "cos" D.float)
            )
        )


printWreck :
    (Float -> Float -> Float)
    -> (Int -> Bool -> Float)
    -> (Int -> Int)
    -> (Int -> Float)
    -> (Int -> Float -> a -> a)
    -> D.Value
    -> a
    -> a
printWreck hypot band relief pixel write input buffer =
    case D.decodeValue request input of
        Err _ ->
            buffer

        Ok { length, altitude, echo } ->
            let
                plate : Plate
                plate =
                    echo.plate

                radius : Float
                radius =
                    hypot
                        (M.max (negate plate.x) (plate.x + toFloat plate.width * plate.cell))
                        (M.max (negate plate.z) (plate.z + toFloat plate.height * plate.cell))
            in
            if radius < M.abs echo.along then
                buffer

            else
                let
                    raster : Raster a
                    raster =
                        Raster length band relief pixel write

                    split : Int
                    split =
                        length // 2
                in
                buffer
                    |> walk raster altitude echo radius -1 (split - 1) (Shadow 0 0)
                    |> walk raster altitude echo radius 1 split (Shadow 0 0)


walk : Raster a -> Float -> Echo -> Float -> Int -> Int -> Shadow -> a -> a
walk raster altitude echo radius direction index shadow buffer =
    if index < 0 || raster.length <= index then
        buffer

    else
        let
            band : Band
            band =
                Band (raster.band index False) (raster.band index True)

            offset : Float
            offset =
                band.center - echo.across

            distance : Float
            distance =
                M.abs band.center
        in
        if radius + band.half < M.abs offset && shadow.end < distance then
            walk raster altitude echo radius direction (index + direction) shadow buffer

        else
            let
                samples : Int
                samples =
                    ceiling (M.clamp 1 12 (2 * band.half / echo.plate.cell))

                hit : Sample
                hit =
                    sampleBand raster.relief echo offset band.half samples 0 (Sample 0 0 0 False)

                ( next, written ) =
                    if M.truthy hit.height then
                        drawHit raster altitude echo direction index distance shadow hit buffer

                    else if distance < shadow.end then
                        ( Shadow shadow.end hit.height, raster.write index (raster.pixel index * 0.18) buffer )

                    else
                        ( Shadow shadow.end hit.height, buffer )
            in
            walk raster altitude echo radius direction (index + direction) next written


sampleBand : (Int -> Int) -> Echo -> Float -> Float -> Int -> Int -> Sample -> Sample
sampleBand pixel echo offset half total index best =
    if index < total then
        let
            dx : Float
            dx =
                offset + half * (toFloat (2 * index + 1) / toFloat total - 1)

            x : Float
            x =
                dx * echo.cs + echo.along * echo.sn

            z : Float
            z =
                echo.along * echo.cs - dx * echo.sn

            relief : Int
            relief =
                reliefAt pixel echo.plate x z

            height : Float
            height =
                toFloat (Bitwise.and 127 relief) * echo.plate.heightStep

            next : Sample
            next =
                if best.height < height then
                    Sample height x z (128 <= relief)

                else
                    best
        in
        sampleBand pixel echo offset half total (index + 1) next

    else
        best


reliefAt : (Int -> Int) -> Plate -> Float -> Float -> Int
reliefAt pixel plate x z =
    let
        column : Int
        column =
            floor ((x - plate.x) / plate.cell)

        row : Int
        row =
            floor ((z - plate.z) / plate.cell)
    in
    if (0 < column || column == 0) && column < plate.width && (0 < row || row == 0) && row < plate.height then
        pixel (row * plate.width + column)

    else
        0


drawHit : Raster a -> Float -> Echo -> Int -> Int -> Float -> Shadow -> Sample -> a -> ( Shadow, a )
drawHit raster altitude echo direction index distance shadow hit buffer =
    let
        side : Float
        side =
            toFloat direction

        near : Int
        near =
            reliefAt raster.relief echo.plate (hit.x - 1.25 * side * echo.cs) (hit.z + 1.25 * side * echo.sn)

        slope : Float
        slope =
            hit.height - toFloat (Bitwise.and 127 near) * echo.plate.heightStep

        light : Float
        light =
            136
                + 3.4
                * hit.height
                + 12
                * slope
                + 4
                * (hit.height - shadow.previous)
                + 5
                * sin (hit.x * 2.2 + hit.z * 1.3)
                + (if hit.fitting then
                    28

                   else
                    0
                  )
                - (if distance < shadow.end then
                    24

                   else
                    0
                  )

        end : Float
        end =
            M.max shadow.end (distance + M.min 140 (distance * hit.height / M.max 4 (altitude - hit.height)))
    in
    ( Shadow end hit.height, raster.write index (M.min 250 (M.max 80 light)) buffer )
