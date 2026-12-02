module SonarPaper exposing (decoder)

{-| The write head, saved paper, and scroll position of the two recorders.
Only reading and copying pixels needs the host's typed buffers.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.SaveFields as Fields
import Sim.SonarTransmitters as Transmitters exposing (Instrument(..), Profile(..))
import SonarStrip


type alias Layout =
    { width : Int, height : Int, rows : Float }


type alias Head =
    { x : Int, y : Int, fraction : Float, completed : Float }


type alias Paper =
    { instrument : Instrument, profile : Profile, head : Head, anchor : Maybe Float }


type alias Archive =
    { pixels : D.Value, times : D.Value }


type alias Snapshot =
    { paper : Paper, pixels : D.Value, line : Maybe D.Value, archive : D.Value }


type alias Check =
    Int -> D.Value -> Bool


type alias Feed =
    { dt : Float, time : Float, speed : Float, quality : Float }


type alias Copy =
    { x : Int, y : Int, end : Int, finished : Bool, stamp : Maybe { time : Float, offset : Int } }


chunkSize : Int
chunkSize =
    128


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "metadata" ->
                        D.succeed
                            (E.object
                                [ ( "chunkSize", E.int chunkSize )
                                , ( "profiles"
                                  , E.object
                                        [ ( "survey", encodeLayout Survey (layout Painter Survey) )
                                        , ( "detail", encodeLayout Detail (layout Painter Detail) )
                                        ]
                                  )
                                ]
                            )

                    "advance" ->
                        D.map3 advance
                            (D.field "mode" instrumentDecoder)
                            (D.field "profile" profileDecoder)
                            (D.field "input" (D.map2 Tuple.pair headDecoder feedDecoder))

                    "scroll" ->
                        D.map2 scroll (D.field "paper" paperDecoder) (D.field "rows" D.float)

                    "topLine" ->
                        D.map (E.float << topLine) (D.field "paper" paperDecoder)

                    "restore" ->
                        D.map
                            (E.bool
                                << validate
                                    (\length value -> validArray (D.list D.int) length (List.all (\byte -> 0 <= byte && byte <= 255)) value)
                                    (\length value -> validArray (D.list Fields.finite) length (always True) value)
                            )
                            (D.field "snapshot" D.value)

                    _ ->
                        D.fail ("Unknown sonar paper " ++ kind)
            )


layout : Instrument -> Profile -> Layout
layout mode profile =
    case mode of
        Scribbler ->
            let
                { width, height, rows } =
                    SonarStrip.layout profile
            in
            Layout width height rows

        Painter ->
            case profile of
                Survey ->
                    Layout 80 44 5

                Detail ->
                    Layout 132 64 12


encodeLayout : Profile -> Layout -> E.Value
encodeLayout profile shape =
    E.object
        [ ( "range", E.float (Transmitters.range profile) )
        , ( "width", E.int shape.width )
        , ( "height", E.int shape.height )
        , ( "rows", E.float shape.rows )
        ]


instrumentDecoder : D.Decoder Instrument
instrumentDecoder =
    D.string
        |> D.andThen
            (\name ->
                case name of
                    "scribbler" ->
                        D.succeed Scribbler

                    "painter" ->
                        D.succeed Painter

                    _ ->
                        D.fail "Unknown sonar instrument"
            )


profileDecoder : D.Decoder Profile
profileDecoder =
    D.string
        |> D.andThen
            (\name ->
                case name of
                    "survey" ->
                        D.succeed Survey

                    "detail" ->
                        D.succeed Detail

                    _ ->
                        D.fail "Unknown sonar profile"
            )


headDecoder : D.Decoder Head
headDecoder =
    D.map4 Head
        (D.field "x" D.int)
        (D.field "y" D.int)
        (D.field "fraction" D.float)
        (D.field "completedLines" D.float)


paperDecoder : D.Decoder Paper
paperDecoder =
    D.map4 Paper
        (D.field "mode" instrumentDecoder)
        (D.field "profile" profileDecoder)
        headDecoder
        (D.field "anchor" (D.nullable D.float))


feedDecoder : D.Decoder Feed
feedDecoder =
    D.map4 Feed
        (D.field "dt" D.float)
        (D.field "time" D.float)
        (D.maybe (D.field "speed" D.float) |> D.map (Maybe.withDefault 4))
        (D.field "quality" D.float)


snapshotDecoder : D.Decoder Snapshot
snapshotDecoder =
    D.map4 Snapshot
        paperDecoder
        (D.field "pixels" D.value)
        (D.field "line" (D.nullable D.value))
        (D.field "archive" D.value)


advance : Instrument -> Profile -> ( Head, Feed ) -> E.Value
advance mode profile ( head, input ) =
    let
        speed : Float
        speed =
            M.abs input.speed
    in
    if mode == Scribbler && M.isZero speed then
        encodeBatch head []

    else
        let
            shape : Layout
            shape =
                layout mode profile

            feed : Float
            feed =
                if mode == Scribbler then
                    M.min 1 speed * (0.35 + 0.65 * speed / 4)

                else
                    1

            positions : Float
            positions =
                head.fraction + input.dt * shape.rows * feed * toFloat shape.width * input.quality

            count : Int
            count =
                floor positions

            ( next, copies ) =
                append mode shape input count count { head | fraction = positions - toFloat count } []
        in
        encodeBatch next copies


append : Instrument -> Layout -> Feed -> Int -> Int -> Head -> List Copy -> ( Head, List Copy )
append mode shape feed total remaining head copies =
    if 0 < remaining then
        let
            copied : Int
            copied =
                min remaining (shape.width - head.x)

            end : Int
            end =
                head.x + copied
        in
        if end < shape.width then
            ( { head | x = end }, List.reverse (Copy head.x head.y end False Nothing :: copies) )

        else
            let
                nextRemaining : Int
                nextRemaining =
                    remaining - copied

                stamp : Maybe { time : Float, offset : Int }
                stamp =
                    if mode == Scribbler then
                        Just
                            { time = feed.time - feed.dt + feed.dt * toFloat (total - nextRemaining) / toFloat total
                            , offset = floor (M.remainder head.completed (toFloat chunkSize))
                            }

                    else
                        Nothing

                row : Int
                row =
                    if mode == Painter then
                        modBy shape.height (head.y + 1)

                    else
                        head.y

                next : Head
                next =
                    { head | x = 0, y = row, completed = head.completed + 1 }
            in
            append mode shape feed total nextRemaining next (Copy head.x head.y end True stamp :: copies)

    else
        ( head, List.reverse copies )


encodeBatch : Head -> List Copy -> E.Value
encodeBatch head copies =
    E.object
        [ ( "x", E.int head.x )
        , ( "y", E.int head.y )
        , ( "fraction", E.float head.fraction )
        , ( "completedLines", E.float head.completed )
        , ( "copies", E.list encodeCopy copies )
        ]


encodeCopy : Copy -> E.Value
encodeCopy copy =
    E.object
        [ ( "x", E.int copy.x )
        , ( "y", E.int copy.y )
        , ( "end", E.int copy.end )
        , ( "finished", E.bool copy.finished )
        , ( "stamp"
          , copy.stamp
                |> Maybe.map (\stamp -> E.object [ ( "time", E.float stamp.time ), ( "offset", E.int stamp.offset ) ])
                |> Maybe.withDefault E.null
          )
        ]


topLine : Paper -> Float
topLine paper =
    case paper.anchor of
        Just anchor ->
            toFloat (floor anchor)

        Nothing ->
            paper.head.completed


scroll : Paper -> Float -> E.Value
scroll paper rows =
    if paper.instrument /= Scribbler || M.isZero rows then
        encodeAnchor paper.anchor

    else
        let
            shape : Layout
            shape =
                layout paper.instrument paper.profile

            completed : Float
            completed =
                paper.head.completed

            next : Float
            next =
                M.min completed
                    (M.max (M.min (toFloat (shape.height - 1)) completed)
                        (Maybe.withDefault completed paper.anchor - rows)
                    )
        in
        if next == completed then
            E.null

        else
            E.float next


encodeAnchor : Maybe Float -> E.Value
encodeAnchor anchor =
    Maybe.map E.float anchor |> Maybe.withDefault E.null


validArray : D.Decoder (List a) -> Int -> (List a -> Bool) -> D.Value -> Bool
validArray grammar length valid input =
    case D.decodeValue grammar input of
        Ok values ->
            List.length values == length && valid values

        Err _ ->
            False


validate : Check -> Check -> D.Value -> Bool
validate bytes times input =
    case D.decodeValue snapshotDecoder input of
        Err _ ->
            False

        Ok { paper, pixels, line, archive } ->
            let
                shape : Layout
                shape =
                    layout paper.instrument paper.profile

                head : Head
                head =
                    paper.head

                scribbler : Bool
                scribbler =
                    paper.instrument == Scribbler
            in
            0
                <= head.x
                && head.x
                < shape.width
                && 0
                <= head.y
                && head.y
                < shape.height
                && Fields.safeInteger head.completed
                && 0
                <= head.completed
                && 0
                <= head.fraction
                && head.fraction
                < 1
                && bytes (shape.width * shape.height) pixels
                && (case line of
                        Just row ->
                            head.x /= 0 && bytes shape.width row

                        Nothing ->
                            head.x == 0
                   )
                && (case paper.anchor of
                        Just anchor ->
                            scribbler && toFloat (shape.height - 1) <= anchor && anchor < head.completed

                        Nothing ->
                            True
                   )
                && toFloat head.y
                == (if scribbler then
                        0

                    else
                        M.remainder head.completed (toFloat shape.height)
                   )
                && validateArchive bytes times scribbler shape.width head.completed archive


validateArchive : Check -> Check -> Bool -> Int -> Float -> D.Value -> Bool
validateArchive bytes times scribbler width completed input =
    let
        chunks : Int
        chunks =
            if scribbler then
                ceiling (completed / toFloat chunkSize)

            else
                0

        checkChunk : Int -> Archive -> Bool
        checkChunk index chunk =
            let
                rows : Int
                rows =
                    min chunkSize (floor (completed - toFloat (index * chunkSize)))
            in
            bytes (width * rows) chunk.pixels && times rows chunk.times
    in
    validArray
        (D.list (D.map2 Archive (D.field "pixels" D.value) (D.field "times" D.value)))
        chunks
        (List.indexedMap checkChunk >> List.all identity)
        input
