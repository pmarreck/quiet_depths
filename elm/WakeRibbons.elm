module WakeRibbons exposing (decoder)

{-| Turns the recorded water crossings and the live bow into two foam crests.
The scene supplies typed buffers for the vertex and index writers.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SurfaceMotion as Motion
import Sim.SurfaceWake as Wake exposing (WakeSample)
import Sim.WakeField as Field


type alias Request =
    { boat : Wake.Boat {} {}, sea : Motion.Sea {}, trail : List WakeSample }


type alias WriteVertex a =
    Int -> Float -> Float -> Float -> Float -> a -> a


type alias WriteIndices a =
    Int -> Int -> Int -> Int -> Int -> Int -> Int -> a -> a


type alias Writers a =
    { vertex : WriteVertex a, indices : WriteIndices a }


type alias Cursor a =
    { vertex : Int, index : Int, buffer : a }


type alias Crest =
    { spread : Float, thickness : Float, east : Float, north : Float, alpha : Float }


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "capacity" ->
                        -- Up to 28 saved crossings plus the bow, with up to four rows per crossing.
                        D.succeed (E.int (29 * 4))

                    "pulseCapacity" ->
                        D.succeed (E.int Field.capacity)

                    "pulses" ->
                        D.map2 (\time trail -> Field.encode (Field.at time trail)) (D.field "time" D.float) Field.trailDecoder

                    "count" ->
                        D.map2
                            (\boat sea ->
                                E.int
                                    (advance True
                                        (\_ _ _ _ _ value -> value)
                                        (\_ _ _ _ _ _ _ value -> value)
                                        boat
                                        sea
                                        ()
                                    )
                            )
                            (D.field "boat" D.value)
                            (D.field "sea" D.value)

                    _ ->
                        D.fail ("Unknown wake ribbons " ++ kind)
            )


advance : Bool -> WriteVertex a -> WriteIndices a -> D.Value -> D.Value -> a -> Int
advance projected writeVertex writeIndices boat sea buffer =
    let
        request : D.Decoder Request
        request =
            D.map3 Request
                (D.field "boat" Wake.boatDecoder)
                (D.field "sea" Motion.seaDecoder)
                (D.at [ "boat", "wake" ] (D.list Wake.sampleDecoder))
    in
    case D.decodeValue request (E.object [ ( "boat", boat ), ( "sea", sea ) ]) of
        Ok input ->
            let
                writers : Writers a
                writers =
                    Writers writeVertex writeIndices

                surface : Float -> Float -> Float
                surface x y =
                    -- The offscreen foam mask only projects the horizontal
                    -- coordinates. The water shader supplies its elevation.
                    if projected then
                        0

                    else
                        Motion.surfaceHeight x y input.boat.time input.sea
            in
            (drawTrail writers surface input Nothing input.trail (Cursor 0 0 buffer)).index

        Err _ ->
            -1


drawTrail : Writers a -> (Float -> Float -> Float) -> Request -> Maybe WakeSample -> List WakeSample -> Cursor a -> Cursor a
drawTrail writers surface input previous trail cursor =
    case trail of
        [] ->
            cursor

        crossing :: rest ->
            let
                now : Float
                now =
                    input.boat.time

                ( prior, next ) =
                    if Wake.wakeLifetime < now - crossing.time then
                        ( previous, cursor )

                    else
                        ( Just crossing, drawCrossing writers surface now previous crossing cursor )
            in
            case rest of
                [] ->
                    if crossing.time == now then
                        next

                    else
                        let
                            sea : Motion.Sea {}
                            sea =
                                input.sea
                        in
                        case Wake.surfaceCrossing input.boat { sea | wake = input.trail } of
                            Just tip ->
                                drawCrossing writers surface now prior tip next

                            Nothing ->
                                next

                _ ->
                    drawTrail writers surface input prior rest next


drawCrossing : Writers a -> (Float -> Float -> Float) -> Float -> Maybe WakeSample -> WakeSample -> Cursor a -> Cursor a
drawCrossing writers surface now previous crossing cursor =
    case previous of
        Nothing ->
            row writers surface now crossing False cursor

        Just before ->
            let
                turn : Float
                turn =
                    M.remainder (crossing.heading - before.heading + 540) 360 - 180

                connect : Bool
                connect =
                    crossing.time - before.time < 2 && M.abs turn < 90

                refined : Cursor a
                refined =
                    if connect && now - crossing.time < 3 then
                        cursor
                            |> row writers surface now (interpolate before crossing turn 0.25) True
                            |> row writers surface now (interpolate before crossing turn 0.5) True
                            |> row writers surface now (interpolate before crossing turn 0.75) True

                    else
                        cursor
            in
            row writers surface now crossing connect refined


interpolate : WakeSample -> WakeSample -> Float -> Float -> WakeSample
interpolate before after turn fraction =
    let
        mix : Float -> Float -> Float
        mix a b =
            a + (b - a) * fraction
    in
    Field.Crossing
        (mix before.x after.x)
        (mix before.y after.y)
        (before.heading + turn * fraction)
        (mix before.time after.time)
        (mix before.width after.width)
        (mix before.strength after.strength)


row : Writers a -> (Float -> Float -> Float) -> Float -> WakeSample -> Bool -> Cursor a -> Cursor a
row writers surface now crossing connect cursor =
    let
        age : Float
        age =
            M.max 0 (now - crossing.time)

        spread : Float
        spread =
            Field.spread crossing age

        angle : Float
        angle =
            rad crossing.heading

        crest : Crest
        crest =
            Crest
                spread
                (M.min spread ((0.23 + 1.4 * crossing.strength) * (1 + 0.075 * age)))
                (cos angle)
                (negate (sin angle))
                (sqrt crossing.strength * M.max 0 (1 - age / Wake.wakeLifetime) * 0.94)
    in
    cursor
        |> side writers surface crossing crest connect -1
        |> side writers surface crossing crest connect 1


side : Writers a -> (Float -> Float -> Float) -> WakeSample -> Crest -> Bool -> Float -> Cursor a -> Cursor a
side writers surface crossing crest connect direction cursor =
    let
        vertex : Int -> Float -> Float -> a -> a
        vertex index edge alpha buffer =
            let
                offset : Float
                offset =
                    direction * (crest.spread + edge * crest.thickness)

                x : Float
                x =
                    crossing.x + crest.east * offset

                y : Float
                y =
                    crossing.y + crest.north * offset
            in
            writers.vertex index x (surface x y + 0.105) (negate y) alpha buffer

        start : Int
        start =
            cursor.vertex

        written : a
        written =
            cursor.buffer
                |> vertex start -1 0
                |> vertex (start + 1) 0 crest.alpha
                |> vertex (start + 2) 1 0

        link : Int -> Int -> a -> a
        link index edge =
            writers.indices index (edge - 6) edge (edge - 5) (edge - 5) edge (edge + 1)
    in
    if connect then
        Cursor (start + 3)
            (cursor.index + 12)
            (written |> link cursor.index start |> link (cursor.index + 6) (start + 1))

    else
        Cursor (start + 3) cursor.index written
