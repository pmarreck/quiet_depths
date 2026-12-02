module PhotoCapture exposing (decoder)

{-| Frozen photo subjects, camera layout, and deterministic film exposure.
The browser owns its renderer, Canvas and encoded image bytes.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.SaveCodec exposing (andMap)
import Sim.SaveFields as Fields
import Sim.Text as Text


type alias Area =
    { x : Float, y : Float, size : Float }


type alias Subject =
    { id : String, x : Float, y : Float, heading : Float, speed : Float, hull : Float, kind : Maybe D.Value }


type alias Packet =
    { area : Area
    , capturedAt : Float
    , night : Bool
    , ships : List D.Value
    , coverage : Float
    , quality : Float
    , weather : D.Value
    , id : String
    }


type alias Frame =
    { width : Int, height : Int, area : Area, coverage : Float, id : String, ships : List ( Float, Float ) }


type alias Read a =
    Int -> a -> Int


type alias Write a =
    Int -> Float -> Float -> Float -> a -> a


type alias Copy a =
    Int -> Int -> Int -> a -> a


largestSide : Int
largestSide =
    640


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "size" ->
                        D.oneOf
                            [ D.map3 size
                                (D.field "width" Fields.finite)
                                (D.field "height" Fields.finite)
                                (D.field "limit" Fields.finite)
                            , D.succeed E.null
                            ]

                    "sizeConfig" ->
                        D.succeed
                            (E.object
                                [ ( "maximumCharacters", E.int 300000 )
                                , ( "sizes", E.list E.int [ largestSide, 512, 384 ] )
                                , ( "qualities", E.list E.float [ 0.82, 0.7, 0.56 ] )
                                ]
                            )

                    "satellite" ->
                        D.field "packet" D.value
                            |> D.map (D.decodeValue packetDecoder >> Result.map plan >> Result.withDefault E.null)

                    "camera" ->
                        D.map camera (D.field "area" areaDecoder)

                    "fallbackLens" ->
                        D.map3 fallbackLens
                            (D.field "health" D.float)
                            (D.field "width" D.int)
                            (D.field "height" D.int)

                    "lighting" ->
                        D.map3 lighting
                            (D.field "night" D.bool)
                            (D.maybe (D.field "daylight" Fields.finite))
                            (D.maybe (D.field "hour" Fields.finite))

                    "clouds" ->
                        D.map clouds (D.field "frame" frameDecoder)

                    "stamp" ->
                        D.map2 stamp (D.field "id" D.string) (D.field "time" D.float)

                    "stage" ->
                        D.map3 stage (D.field "width" D.int) (D.field "height" D.int) (D.field "stamp" D.string)

                    "rows" ->
                        D.map3 (\width height length -> E.int (Tuple.second (flipRows (\_ _ _ count -> count + 1) width height length 0)))
                            (D.field "width" D.float)
                            (D.field "height" D.float)
                            (D.field "length" D.int)

                    "exposure" ->
                        D.map3
                            (\seed gray length ->
                                E.int (expose M.imul (\_ _ -> 0) (\_ _ _ _ count -> count + 1) seed gray length 0)
                            )
                            (D.field "seed" D.float)
                            (D.field "gray" D.float)
                            (D.field "length" D.int)

                    _ ->
                        D.fail ("Unknown photo capture " ++ kind)
            )


size : Float -> Float -> Float -> E.Value
size width height limit =
    if width <= 0 || height <= 0 || limit < 1 then
        E.null

    else
        let
            scale : Float
            scale =
                M.min 1 (limit / M.max width height)
        in
        dimensions (max 1 (floor (width * scale))) (max 1 (floor (height * scale)))


dimensions : Int -> Int -> E.Value
dimensions width height =
    E.object [ ( "width", E.int width ), ( "height", E.int height ) ]


areaDecoder : D.Decoder Area
areaDecoder =
    D.map3 Area (D.field "x" Fields.finite) (D.field "y" Fields.finite) (D.field "size" Fields.finite)


packetDecoder : D.Decoder Packet
packetDecoder =
    D.succeed Packet
        |> andMap (D.field "area" areaDecoder)
        |> andMap (D.field "capturedAt" Fields.finite)
        |> andMap (D.field "night" D.bool)
        |> andMap (D.field "sceneShips" (D.list D.value))
        |> andMap (D.field "coverage" D.float)
        |> andMap (D.field "quality" D.float)
        |> andMap (D.field "weather" D.value)
        |> andMap (D.field "id" D.string)


subjectDecoder : D.Decoder Subject
subjectDecoder =
    D.map7 Subject
        (D.field "id" D.string)
        (D.field "x" Fields.finite)
        (D.field "y" Fields.finite)
        (D.field "heading" Fields.finite)
        (D.field "speed" Fields.finite)
        (D.field "hull" Fields.finite)
        (D.maybe (D.field "kind" D.value))


plan : Packet -> E.Value
plan packet =
    if packet.area.size /= 10000 then
        E.null

    else
        let
            half : Float
            half =
                packet.area.size / 2

            visible : Subject -> Bool
            visible subject =
                0
                    < subject.hull
                    && (Maybe.andThen (D.decodeValue D.string >> Result.toMaybe) subject.kind /= Just "sub")
                    && M.abs (subject.x - packet.area.x)
                    <= half
                    && M.abs (subject.y - packet.area.y)
                    <= half

            subjects : List Subject
            subjects =
                packet.ships
                    |> List.filterMap (D.decodeValue subjectDecoder >> Result.toMaybe)
                    |> List.filter visible
                    |> List.take 256
        in
        E.object
            [ ( "width", E.int largestSide )
            , ( "height", E.int largestSide )
            , ( "area", E.object [ ( "x", E.float packet.area.x ), ( "y", E.float packet.area.y ), ( "size", E.float packet.area.size ) ] )
            , ( "capturedAt", E.float packet.capturedAt )
            , ( "night", E.bool packet.night )
            , ( "ships", E.list (encodeSubject packet.night) subjects )
            , ( "coverage", E.float (M.clamp 0 1 packet.coverage) )
            , ( "quality", E.float (M.clamp 0 1 packet.quality) )
            , ( "weather", packet.weather )
            , ( "id", E.string (String.left 60 packet.id) )
            ]


encodeSubject : Bool -> Subject -> E.Value
encodeSubject night subject =
    E.object
        ([ ( "id", E.string subject.id )
         , ( "x", E.float subject.x )
         , ( "y", E.float subject.y )
         , ( "heading", E.float subject.heading )
         , ( "speed", E.float subject.speed )
         , ( "hull", E.float subject.hull )
         ]
            ++ (if night then
                    [ ( "kind", E.string "light" ) ]

                else
                    Maybe.map (\kind -> [ ( "kind", kind ) ]) subject.kind |> Maybe.withDefault []
               )
        )


camera : Area -> E.Value
camera area =
    let
        half : Float
        half =
            area.size / 2
    in
    E.object
        [ ( "limits", E.list E.float [ negate half, half, half, negate half, 1, 30000 ] )
        , ( "location", E.list E.float [ area.x, 15000, negate area.y ] )
        , ( "target", E.list E.float [ area.x, 0, negate area.y ] )
        ]


fallbackLens : Float -> Int -> Int -> E.Value
fallbackLens health width height =
    let
        scale : Float
        scale =
            1 / (1 + (100 - health) * 0.09)
    in
    dimensions (max 1 (round (toFloat width * scale))) (max 1 (round (toFloat height * scale)))


lighting : Bool -> Maybe Float -> Maybe Float -> E.Value
lighting night given clock =
    let
        daylight : Float
        daylight =
            Maybe.withDefault
                (if night then
                    0

                 else
                    1
                )
                given

        hour : Float
        hour =
            Maybe.withDefault
                (if night then
                    22

                 else
                    12
                )
                clock

        angle : Float
        angle =
            (hour - 6) * pi / 12
    in
    E.object
        [ ( "daylight", E.float daylight )
        , ( "twilight", E.float (1 - M.abs (daylight * 2 - 1)) )
        , ( "sunDirection", E.object [ ( "x", E.float (cos angle) ), ( "y", E.float (sin angle) ), ( "z", E.float -0.32 ) ] )
        ]


frameDecoder : D.Decoder Frame
frameDecoder =
    D.map6 Frame
        (D.field "width" D.int)
        (D.field "height" D.int)
        (D.field "area" areaDecoder)
        (D.field "coverage" D.float)
        (D.field "id" D.string)
        (D.field "ships" (D.list (D.map2 Tuple.pair (D.field "x" D.float) (D.field "y" D.float))))


clouds : Frame -> E.Value
clouds frame =
    if 0.99 < frame.coverage || frame.coverage == 0.99 then
        E.null

    else
        let
            opacity : Float
            opacity =
                0.2 + (1 - frame.coverage) * 0.7

            aperture : ( Float, Float ) -> E.Value
            aperture ( x, y ) =
                E.object
                    [ ( "x", E.float ((0.5 + (x - frame.area.x) / frame.area.size) * toFloat frame.width) )
                    , ( "y", E.float ((0.5 - (y - frame.area.y) / frame.area.size) * toFloat frame.height) )
                    , ( "radius", E.int 14 )
                    ]
        in
        E.object
            [ ( "haze", E.float (opacity * 0.35) )
            , ( "opacity", E.float opacity )
            , ( "clouds", E.list identity (cloudCells 30 (seedId frame.id + 41) (toFloat frame.width) (toFloat frame.height) []) )
            , ( "apertures", E.list aperture frame.ships )
            ]


cloudCells : Int -> Int -> Float -> Float -> List E.Value -> List E.Value
cloudCells count seed width height cells =
    if count == 0 then
        List.reverse cells

    else
        let
            x : Int
            x =
                next seed

            y : Int
            y =
                next x

            radius : Int
            radius =
                next y

            cell : E.Value
            cell =
                E.object
                    [ ( "x", E.float (random x * width) )
                    , ( "y", E.float (random y * height) )
                    , ( "radius", E.float (45 + random radius * 130) )
                    ]
        in
        cloudCells (count - 1) radius width height (cell :: cells)


next : Int -> Int
next seed =
    M.toInt32 (toFloat (M.imul seed 1664525 + 1013904223))


random : Int -> Float
random seed =
    toFloat (Bitwise.shiftRightZfBy 0 seed) / 4294967296


seedId : String -> Int
seedId id =
    List.foldl (\unit seed -> M.toInt32 (toFloat (M.imul seed 31 + unit))) 1972 (Text.codePointUnits id)


stamp : String -> Float -> E.Value
stamp id time =
    let
        elapsed : Float
        elapsed =
            toFloat (floor time)

        digits : Float -> String
        digits value =
            String.padLeft 2 '0' (String.fromFloat value)
    in
    E.object
        [ ( "text"
          , E.string
                ("1972 / "
                    ++ String.toUpper id
                    ++ " / T+"
                    ++ digits (toFloat (floor (elapsed / 60)))
                    ++ ":"
                    ++ digits (M.remainder elapsed 60)
                )
          )
        , ( "seed", E.int (seedId id) )
        ]


stage : Int -> Int -> String -> E.Value
stage width height label =
    E.object
        [ ( "frame", E.list E.int [ 1, 1, width - 2, height - 2 ] )
        , ( "label"
          , if String.isEmpty label then
                E.null

            else
                E.object
                    [ ( "background", E.list E.float [ 4, toFloat height - 20, M.min (toFloat width - 8) (toFloat (String.length label) * 6.2 + 12), 15 ] )
                    , ( "position", E.list E.int [ 9, height - 9 ] )
                    ]
          )
        ]


flipRows : Copy a -> Float -> Float -> Int -> a -> ( Bool, a )
flipRows copy width height length buffer =
    if Fields.integer width && Fields.integer height && 1 <= width && 1 <= height && width * height * 4 == toFloat length then
        ( True, reverseRows copy (floor (width * 4)) (floor height) 0 buffer )

    else
        ( False, buffer )


reverseRows : Copy a -> Int -> Int -> Int -> a -> a
reverseRows copy stride height row buffer =
    if row < height then
        reverseRows copy stride height (row + 1) (copy (row * stride) ((height - 1 - row) * stride) stride buffer)

    else
        buffer


expose : (Int -> Int -> Int) -> Read a -> Write a -> Float -> Float -> Int -> a -> a
expose multiply read write seed gray length buffer =
    exposePixels multiply read write gray (1 - gray) (ceiling (toFloat length / 4)) 0 (M.toInt32 seed) buffer


exposePixels : (Int -> Int -> Int) -> Read a -> Write a -> Float -> Float -> Int -> Int -> Int -> a -> a
exposePixels multiply read write gray color remaining index seed buffer =
    if remaining == 0 then
        buffer

    else
        let
            rgb : Int
            rgb =
                read index buffer

            red : Float
            red =
                toFloat (Bitwise.shiftRightZfBy 16 rgb)

            green : Float
            green =
                toFloat (Bitwise.and 255 (Bitwise.shiftRightZfBy 8 rgb))

            blue : Float
            blue =
                toFloat (Bitwise.and 255 rgb)

            luma : Float
            luma =
                0.2126 * red + 0.7152 * green + 0.0722 * blue

            nextSeed : Int
            nextSeed =
                M.toInt32 (toFloat (multiply seed 1664525 + 1013904223))

            grain : Float
            grain =
                (random nextSeed - 0.5) * 5

            mixed : Float
            mixed =
                luma * gray
        in
        -- The Canvas buffer clamps and rounds the three channels on write.
        exposePixels multiply
            read
            write
            gray
            color
            (remaining - 1)
            (index + 4)
            nextSeed
            (write index (red * color + mixed + grain) (green * color + mixed + grain) (blue * color + mixed + grain) buffer)
