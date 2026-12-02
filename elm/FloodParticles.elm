module FloodParticles exposing (decoder)

{-| The trail of bubbles stays in world coordinates after it is released.
The browser supplies a water-surface sampler and the native buffer writer.
-}

import Bitwise
import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E
import Set
import Sim.Math as M
import Sim.SurfaceMotion exposing (hash01)
import Sim.Text exposing (codePointUnits)


type alias Point =
    { x : Float, y : Float, z : Float }


type alias Leak =
    { point : Point, id : String, rate : Float }


type alias Bubble =
    { point : Point, born : Float, phase : Float, rise : Float, life : Float, width : Float }


type alias Emitter =
    { point : Point, next : Float, sequence : Int, seed : Float }


type alias State =
    { particles : List Bubble, count : Int, emitters : Dict String Emitter, clock : Maybe Float }


type alias Emissions =
    { count : Int, new : List Bubble, emitters : Dict String Emitter }


capacity : Int
capacity =
    768


empty : State
empty =
    State [] 0 Dict.empty Nothing


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "capacity" ->
                        D.succeed (E.int capacity)

                    "count" ->
                        D.map2
                            (\time feeds ->
                                let
                                    ( _, count, _ ) =
                                        advance (\_ _ -> 0) (\_ _ _ _ _ value -> value) time feeds empty ()
                                in
                                E.int count
                            )
                            (D.field "time" D.float)
                            (D.field "leaks" D.value)

                    _ ->
                        D.fail ("Unknown flood particles " ++ kind)
            )


leak : D.Decoder Leak
leak =
    D.map3 Leak
        (D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "z" D.float))
        (D.field "id" D.string)
        (D.field "rate" D.float)


advance : (Float -> Float -> Float) -> (Int -> Float -> Float -> Float -> Float -> a -> a) -> Float -> D.Value -> State -> a -> ( State, Int, a )
advance surface write now leaks prior buffer =
    case D.decodeValue (D.list leak) leaks of
        Ok feeds ->
            let
                before : Float
                before =
                    Maybe.withDefault now prior.clock

                starting : State
                starting =
                    if now < before || 5 < now - before then
                        empty

                    else
                        prior

                flowing : List Leak
                flowing =
                    List.filter (\feed -> 0 < feed.rate) feeds

                active : Set.Set String
                active =
                    Set.fromList (List.map .id flowing)

                emitters : Dict String Emitter
                emitters =
                    Dict.filter (\id _ -> Set.member id active) starting.emitters

                fresh : Emissions
                fresh =
                    List.foldl (emit now before) (Emissions starting.count [] emitters) flowing

                ( particles, count, written ) =
                    draw surface write now (starting.particles ++ List.reverse fresh.new) 0 [] buffer
            in
            ( State particles count fresh.emitters (Just now), count, written )

        Err _ ->
            ( prior, -1, buffer )


emit : Float -> Float -> Leak -> Emissions -> Emissions
emit now before source emitted =
    let
        stream : Emitter
        stream =
            case Dict.get source.id emitted.emitters of
                Just found ->
                    found

                Nothing ->
                    Emitter source.point now 0 (seed source.id)

        ( after, count, particles ) =
            spawn now before source stream emitted.count emitted.new

        next : Float
        next =
            if after.next < now then
                now

            else
                after.next
    in
    Emissions count particles (Dict.insert source.id { after | next = next, point = source.point } emitted.emitters)


seed : String -> Float
seed id =
    codePointUnits id
        |> List.foldl (\character value -> Bitwise.shiftRightZfBy 0 (Bitwise.xor (value * 31) character)) 17
        |> toFloat


spawn : Float -> Float -> Leak -> Emitter -> Int -> List Bubble -> ( Emitter, Int, List Bubble )
spawn now before source stream count particles =
    if (stream.next < now || stream.next == now) && count < capacity then
        let
            time : Float
            time =
                stream.next

            fraction : Float
            fraction =
                if before < now then
                    M.clamp 0 1 ((time - before) / (now - before))

                else
                    1

            random : Float -> Float
            random index =
                hash01 stream.seed (toFloat stream.sequence * 7 + index)

            across : Float -> Float -> Float
            across a b =
                a + (b - a) * fraction

            point : Point
            point =
                Point
                    (across stream.point.x source.point.x + (random 1 - 0.5) * 0.18)
                    (across stream.point.y source.point.y)
                    (across stream.point.z source.point.z + (random 2 - 0.5) * 0.18)

            bubble : Bubble
            bubble =
                Bubble point time (random 3 * 2 * pi) (1.1 + random 4 * 0.9) (12 + random 5 * 10) (0.16 + random 6 * 0.27)

            next : Float
            next =
                time + (0.16 + random 0 * 0.08) / (1 + M.min 12 source.rate * 0.07)
        in
        spawn now before source { stream | next = next, sequence = stream.sequence + 1 } (count + 1) (bubble :: particles)

    else
        ( stream, count, particles )


draw : (Float -> Float -> Float) -> (Int -> Float -> Float -> Float -> Float -> a -> a) -> Float -> List Bubble -> Int -> List Bubble -> a -> ( List Bubble, Int, a )
draw surface write now particles count kept buffer =
    case particles of
        [] ->
            ( List.reverse kept, count, buffer )

        bubble :: rest ->
            let
                age : Float
                age =
                    now - bubble.born
            in
            if bubble.life < age || bubble.life == age then
                draw surface write now rest count kept buffer

            else
                let
                    wobble : Float
                    wobble =
                        0.09 + M.min 0.5 (age * 0.035)

                    x : Float
                    x =
                        bubble.point.x + age * 0.065 + wobble * (sin (bubble.phase + age * 2.4) - sin bubble.phase)

                    y : Float
                    y =
                        bubble.point.y + bubble.rise * age

                    z : Float
                    z =
                        bubble.point.z + wobble * (cos (bubble.phase + age * 2) - cos bubble.phase)

                    water : Float
                    water =
                        surface x z
                in
                if water < y || water == y then
                    draw surface write now rest count kept buffer

                else
                    let
                        width : Float
                        width =
                            bubble.width * (1 + M.min 0.6 (age * 0.09)) * M.min 1 ((bubble.life - age) / 2)
                    in
                    draw surface write now rest (count + 1) (bubble :: kept) (write count x y z width buffer)
