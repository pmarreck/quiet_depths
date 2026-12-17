module Sim.SignalLamp exposing
    ( Bearing
    , Estimate
    , LampFix
    , Script
    , Span
    , Transmission
    , alliedFix
    , bit
    , compass
    , copyLamp
    , copyPercent
    , dotSeconds
    , lampLit
    , lampRange
    , liveTransmission
    , makeTransmission
    , matchingBearing
    , morseScript
    , reportRadius
    )

{-| Signal lamps: convoy telegrams and allied fixes flashed in Morse, copied
letter by letter while the lamp stays in view, and the coarse chart region a
telegram names. The checks a saved telegram, copy or fix must pass are in
`Sim.SignalLampSaves`.
-}

import Bitwise
import Dict exposing (Dict)
import Sim.Finite as F
import Sim.LampBearingGeometry as BearingGeometry
import Sim.Math as M
import Sim.SurfaceMotion exposing (hash01)


dotSeconds : Float
dotSeconds =
    0.22


type alias Span =
    { start : Float, end : Float }


type alias Script =
    { marks : List Span, letters : List Span, period : Float }


patterns : Dict Char String
patterns =
    Dict.fromList
        (List.map2 Tuple.pair
            (String.toList "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
            [ ".-"
            , "-..."
            , "-.-."
            , "-.."
            , "."
            , "..-."
            , "--."
            , "...."
            , ".."
            , ".---"
            , "-.-"
            , ".-.."
            , "--"
            , "-."
            , "---"
            , ".--."
            , "--.-"
            , ".-."
            , "..."
            , "-"
            , "..-"
            , "...-"
            , ".--"
            , "-..-"
            , "-.--"
            , "--.."
            , "-----"
            , ".----"
            , "..---"
            , "...--"
            , "....-"
            , "....."
            , "-...."
            , "--..."
            , "---.."
            , "----."
            ]
        )


type alias Cursor =
    { cursor : Float, marks : List Span, letters : List Span }


{-| ITU-R M.1677, in dot units, including the seven-unit gap before a repeat.
Only words of capital letters and digits separated by single spaces can be
sent; anything else has no script.
-}
morseScript : String -> Maybe Script
morseScript text =
    let
        sendable : Bool
        sendable =
            String.split " " text |> List.all (\word -> not (String.isEmpty word) && String.all (\c -> Dict.member c patterns) word)

        element : Char -> ( Float, List Span ) -> ( Float, List Span )
        element symbol ( at, marks ) =
            let
                end : Float
                end =
                    at
                        + (if symbol == '.' then
                            1

                           else
                            3
                          )
            in
            ( end + 1, { start = at, end = end } :: marks )

        letter : Char -> Cursor -> Cursor
        letter c acc =
            case Dict.get c patterns of
                Just pattern ->
                    let
                        ( cursor, marks ) =
                            String.foldl element ( acc.cursor, acc.marks ) pattern
                    in
                    { cursor = cursor + 2, marks = marks, letters = { start = acc.cursor, end = cursor - 1 } :: acc.letters }

                Nothing ->
                    { acc | cursor = acc.cursor + 4 }
    in
    if sendable then
        let
            done : Cursor
            done =
                String.foldl letter (Cursor 0 [] []) text
        in
        Just { marks = List.reverse done.marks, letters = List.reverse done.letters, period = done.cursor + 4 }

    else
        Nothing


type alias Estimate =
    { text : String, x : Float, y : Float, time : Float, radius : Float, sender : String, number : Float }


{-| A message being flashed: how long it has run, since when it has been
watched unbroken, and which letters have been copied, one bit each.
-}
type alias Transmission e =
    { estimate : e, elapsed : Float, since : Maybe Float, copied : Int, delivered : Bool, completedAt : Maybe Float }


compass : List String
compass =
    [ "N", "NE", "E", "SE", "S", "SW", "W", "NW" ]


{-| The story supplies an imprecise sighting. The pin is the sector in the
telegram, anchored to its sender at issue.
-}
makeTransmission : { a | x : Float, y : Float, id : String } -> { b | x : Float, y : Float } -> Float -> Float -> Float -> Transmission Estimate
makeTransmission sender hunter seed number time =
    let
        h : Float -> Float
        h n =
            hash01 seed (12000 + number * 6 + n)

        dx : Float
        dx =
            hunter.x - sender.x + (h 1 - 0.5) * 1200

        dy : Float
        dy =
            hunter.y - sender.y + (h 2 - 0.5) * 1200

        sector : Int
        sector =
            modBy 8 (round (Maybe.withDefault 0 (F.ratio (atan2 dx dy * 4) pi)) + 8)

        km : Float
        km =
            F.ratio (M.hypot2 dx dy) 1000 |> Maybe.map (round >> toFloat >> M.max 1) |> Maybe.withDefault 1

        angle : Float
        angle =
            toFloat sector * pi * 0.25
    in
    { estimate =
        { text = "SUB " ++ (List.drop sector compass |> List.head |> Maybe.withDefault "") ++ " " ++ String.fromFloat km ++ " KM"
        , x = sender.x + sin angle * 1000 * km
        , y = sender.y + cos angle * 1000 * km
        , radius = 800 + km * 300
        , time = time
        , sender = sender.id
        , number = number
        }
    , elapsed = 0
    , since = Nothing
    , copied = 0
    , delivered = False
    , completedAt = Nothing
    }


lampLit : { m | estimate : { e | text : String }, elapsed : Float } -> Bool
lampLit m =
    case morseScript m.estimate.text of
        Just script ->
            case F.ratio m.elapsed dotSeconds of
                Just dots ->
                    let
                        phase : Float
                        phase =
                            M.remainder dots script.period
                    in
                    List.any (\mark -> mark.start <= phase && phase < mark.end) script.marks

                Nothing ->
                    False

        Nothing ->
            False


{-| One letter's place in a copy mask.
-}
bit : Int -> Int
bit i =
    Bitwise.shiftLeftBy i 1


{-| Only two partial repeats can straddle a continuous watch. Any full
repeat between them supplies every letter. Never count up through a long
gap, which could even stop advancing above the safe integer range.
-}
copyRepeats : Script -> Float -> Float -> Float -> Int -> Int
copyRepeats script start end since copied =
    let
        interval : Maybe ( ( Float, Float ), ( Float, Float ) )
        interval =
            F.ratio2 start end dotSeconds
                |> Maybe.andThen (\( from, to ) -> F.ratio2 from to script.period |> Maybe.map (Tuple.pair ( from, to )))
    in
    case interval of
        Just ( ( from, to ), ( first, last ) ) ->
            let
                copy : Int -> Int -> Int
                copy repeat initial =
                    let
                        base : Float
                        base =
                            toFloat repeat * script.period

                        letterAt : Int -> Span -> Int -> Int
                        letterAt i letter bits =
                            if from < base + letter.end && base + letter.end <= to + 1.0e-9 && since - 1.0e-9 <= (base + letter.start) * dotSeconds then
                                Bitwise.or bits (bit i)

                            else
                                bits
                    in
                    List.foldl (\letter ( i, bits ) -> ( i + 1, letterAt i letter bits )) ( 0, initial ) script.letters |> Tuple.second
            in
            if floor first == floor last then
                copy (floor first) copied

            else if floor last - floor first > 1 then
                bit (List.length script.letters) - 1

            else
                copy (floor last) (copy (floor first) copied)

        Nothing ->
            copied


{-| Advances the lamp. A letter counts once its last element is seen, and
only if the watch began before it started; a break in view restarts the watch.
Says whether the message was delivered by this step.
-}
copyLamp : Float -> Bool -> Transmission { e | text : String } -> ( Bool, Transmission { e | text : String } )
copyLamp seconds inView m =
    let
        moved : { completedAt : Maybe Float, copied : Int, delivered : Bool, elapsed : Float, estimate : { e | text : String }, since : Maybe Float }
        moved =
            { m | elapsed = m.elapsed + seconds }
    in
    if seconds < 0 || not (F.savable moved.elapsed) then
        ( False, m )

    else if not inView then
        ( False, { moved | since = Nothing } )

    else
        let
            since : Float
            since =
                Maybe.withDefault m.elapsed m.since

            watched : { completedAt : Maybe Float, copied : Int, delivered : Bool, elapsed : Float, estimate : { e | text : String }, since : Maybe Float }
            watched =
                { moved | since = Just since }
        in
        case ( m.delivered, morseScript m.estimate.text ) of
            ( False, Just script ) ->
                let
                    copied : Int
                    copied =
                        copyRepeats script m.elapsed watched.elapsed since m.copied

                    delivered : Bool
                    delivered =
                        copied == bit (List.length script.letters) - 1
                in
                ( delivered
                , { watched
                    | copied = copied
                    , delivered = delivered
                    , completedAt =
                        if delivered then
                            Just watched.elapsed

                        else
                            watched.completedAt
                  }
                )

            _ ->
                ( False, watched )


copyPercent : Transmission { e | text : String } -> Int
copyPercent m =
    case morseScript m.estimate.text of
        Just script ->
            let
                letters : Int
                letters =
                    List.length script.letters

                copied : Int
                copied =
                    List.range 0 (letters - 1) |> List.filter (\i -> M.truthy (toFloat (Bitwise.and m.copied (bit i)))) |> List.length
            in
            F.ratio (100 * toFloat copied) (toFloat letters) |> Maybe.map floor |> Maybe.withDefault 0

        Nothing ->
            0


lampRange : { e | daylight : Float, twilight : Float, storm : Float, rain : Float, fog : Float } -> Float
lampRange e =
    (2300 + e.twilight * 1400 + (1 - e.daylight) * 3700) * (1 - 0.36 * e.storm) * (1 - 0.16 * e.rain) * (1 - 0.81 * e.fog)


{-| A telegram's region grows as its sighting ages.
-}
reportRadius : { p | radius : Float, time : Float } -> Float -> Float
reportRadius p time =
    p.radius + M.min 1500 (M.max 0 (time - p.time) * 1.5)


type alias Bearing =
    { id : String
    , passiveBearing : Maybe Float
    , passiveAt : Maybe Float
    , passiveX : Maybe Float
    , passiveY : Maybe Float
    , identified : Bool
    , kind : Maybe String
    , side : Maybe String
    }


{-| Associates a single fresh bearing with the coarse chart region. Never
tightens it into a measured fix.
-}
matchingBearing : Maybe { p | x : Float, y : Float, radius : Float, time : Float } -> { o | x : Float, y : Float } -> Float -> List Bearing -> Maybe String
matchingBearing pin observer time contacts =
    case pin of
        Nothing ->
            Nothing

        Just p ->
            let
                radius : Float
                radius =
                    reportRadius p time

                matches : Bearing -> Bool
                matches c =
                    case ( c.passiveAt, c.passiveBearing ) of
                        ( Just at, Just passiveBearing ) ->
                            not (c.side == Just "friendly" || c.identified && c.kind /= Just "sub" || time - at > 18)
                                && BearingGeometry.withinRegion radius
                                    (p.x - Maybe.withDefault observer.x c.passiveX)
                                    (p.y - Maybe.withDefault observer.y c.passiveY)
                                    passiveBearing

                        _ ->
                            False
            in
            case List.filter matches contacts of
                [ only ] ->
                    Just only.id

                _ ->
                    Nothing


type alias LampFix =
    { text : String, x : Float, y : Float, time : Float, radius : Float, sender : String, number : Float, target : String, depth : Float, course : Float, speed : Float }


{-| The chart coordinates the lamp actually spells out.
-}
alliedFix : { a | id : String } -> { b | id : String, x : Float, y : Float, depth : Float, heading : Float, speed : Float } -> Float -> Float -> LampFix
alliedFix sender target time number =
    let
        ( east, north ) =
            F.ratio2 target.x target.y 10
                |> Maybe.map (\( tx, ty ) -> ( toFloat (round tx), toFloat (round ty) ))
                |> Maybe.withDefault ( 0, 0 )

        depth : Float
        depth =
            toFloat (round target.depth)

        course : Float
        course =
            M.remainder (toFloat (round target.heading) + 360) 360

        speed : Float
        speed =
            toFloat (round target.speed)

        hemisphere : String -> String -> Float -> String
        hemisphere negative positive v =
            (if v < 0 then
                negative

             else
                positive
            )
                ++ String.fromFloat (M.abs v)
    in
    { sender = sender.id
    , target = target.id
    , x = 10 * east
    , y = 10 * north
    , radius = 10
    , time = time
    , number = number
    , text = String.join " " [ hemisphere "W" "E" east, hemisphere "S" "N" north, "D" ++ String.fromFloat depth, "C" ++ String.fromFloat course, "K" ++ String.fromFloat speed ]
    , depth = depth
    , course = course
    , speed = speed
    }


liveTransmission : LampFix -> Transmission LampFix
liveTransmission fix =
    { estimate = fix, elapsed = 0, since = Nothing, copied = 0, delivered = False, completedAt = Nothing }
