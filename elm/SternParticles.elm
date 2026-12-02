module SternParticles exposing (decoder)

{-| The stern's visual spray is emitted on the patrol clock and remains
in world coordinates. The scene owns the water sample and output buffers.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.HullDesign exposing (design)
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SurfaceMotion exposing (hash01)


type alias Point =
    { x : Float, y : Float, depth : Float }


type alias Frame =
    { time : Float, hub : Point, rpm : Float, heading : Float, pitch : Float }


type alias Drop =
    { x : Float, y : Float, height : Float, vx : Float, vy : Float, up : Float, born : Float, life : Float, mist : Bool }


type alias State =
    { previous : Maybe Frame, lastTick : Int, drops : List Drop }


type alias Write a =
    Int -> Float -> Float -> Float -> Float -> Float -> a -> a


perSecond : Float
perSecond =
    16


perTick : Int
perTick =
    14


maxLife : Float
maxLife =
    1.5


empty : State
empty =
    State Nothing -1 []


capacity : Int
capacity =
    (ceiling (maxLife * perSecond) + 1) * perTick


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "capacity" ->
                        D.succeed (E.int capacity)

                    "count" ->
                        D.field "frame" D.value
                            |> D.map
                                (\input ->
                                    let
                                        ( _, count, _ ) =
                                            advance (\_ _ _ -> 0) (\_ _ _ _ _ _ value -> value) True input empty ()
                                    in
                                    E.int count
                                )

                    _ ->
                        D.fail ("Unknown stern particles " ++ kind)
            )


frame : D.Decoder Frame
frame =
    D.map5 Frame
        (D.field "time" D.float)
        (D.field "hub" (D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)))
        (D.field "rpm" D.float)
        (D.field "heading" D.float)
        (D.field "pitch" D.float)


advance : (Float -> Float -> Float -> Float) -> Write a -> Bool -> D.Value -> State -> a -> ( State, Int, a )
advance sea write changed value state buffer =
    case D.decodeValue frame value of
        Ok current ->
            let
                tick : Int
                tick =
                    floor (current.time * perSecond)

                previous : Frame
                previous =
                    Maybe.withDefault current state.previous

                reset : Bool
                reset =
                    changed || state.previous == Nothing || current.time < previous.time || maxLife < current.time - previous.time

                start : Int
                start =
                    if reset then
                        tick - 1

                    else
                        state.lastTick

                older : List Drop
                older =
                    if reset then
                        []

                    else if start < tick then
                        List.filter (\drop -> current.time - drop.born < drop.life) state.drops

                    else
                        state.drops

                drops : List Drop
                drops =
                    older
                        ++ List.reverse
                            (emit
                                sea
                                (if reset then
                                    current

                                 else
                                    previous
                                )
                                current
                                (start + 1)
                                tick
                                []
                            )

                ( visible, written ) =
                    draw write current.time drops 0 buffer
            in
            ( State (Just current) tick drops, visible, written )

        Err _ ->
            ( state, -1, buffer )


emit : (Float -> Float -> Float -> Float) -> Frame -> Frame -> Int -> Int -> List Drop -> List Drop
emit sea previous current batch tick drops =
    if batch < tick || batch == tick then
        let
            born : Float
            born =
                toFloat batch / perSecond

            fraction : Float
            fraction =
                if current.time == previous.time then
                    1

                else
                    M.max 0 ((born - previous.time) / (current.time - previous.time))

            move : Float -> Float -> Float
            move a b =
                a + (b - a) * fraction

            depth : Float
            depth =
                move previous.hub.depth current.hub.depth

            shaft : Float
            shaft =
                move previous.rpm current.rpm

            emitted : List Drop
            emitted =
                if M.isZero shaft || design.propellerRadius + 7 < depth then
                    drops

                else
                    spray sea current batch born shaft (Point (move previous.hub.x current.hub.x) (move previous.hub.y current.hub.y) depth) drops
        in
        emit sea previous current (batch + 1) tick emitted

    else
        drops


spray : (Float -> Float -> Float -> Float) -> Frame -> Int -> Float -> Float -> Point -> List Drop -> List Drop
spray sea current batch born shaft hub drops =
    let
        water : Float
        water =
            sea hub.x hub.y born

        reach : Float
        reach =
            design.propellerRadius * cos current.pitch

        exposure : Float
        exposure =
            (reach - hub.depth - water) / (2 * reach)
    in
    if 0 < exposure && exposure < 1 then
        let
            spin : Float
            spin =
                M.min 1 (M.abs shaft / 180)

            count : Int
            count =
                ceiling (toFloat perTick * spin * sqrt (4 * exposure * (1 - exposure)))

            heading : Float
            heading =
                rad current.heading

            sn : Float
            sn =
                sin heading

            cs : Float
            cs =
                cos heading

            add : Int -> List Drop -> List Drop
            add index prior =
                let
                    seed : Float
                    seed =
                        toFloat batch * toFloat perTick + toFloat index

                    side : Float
                    side =
                        2 * hash01 seed 1 - 1

                    across : Float
                    across =
                        side * (1.5 + spin * 5)

                    fore : Float
                    fore =
                        M.sign shaft * spin * (1 + hash01 seed 2 * 4)

                    up : Float
                    up =
                        (2 + spin * 7) * (0.45 + 0.55 * hash01 seed 3)
                in
                Drop
                    (hub.x + side * design.propellerRadius * cs)
                    (hub.y - side * design.propellerRadius * sn)
                    (water + 0.08)
                    (across * cs - fore * sn)
                    (-across * sn - fore * cs)
                    up
                    born
                    (M.min maxLife (up / 4.9))
                    (modBy 4 index == 0)
                    :: prior
        in
        List.foldl add drops (List.range 0 (count - 1))

    else
        drops


draw : Write a -> Float -> List Drop -> Int -> a -> ( Int, a )
draw write time drops count buffer =
    case drops of
        [] ->
            ( count, buffer )

        drop :: rest ->
            let
                age : Float
                age =
                    time - drop.born
            in
            if drop.life < age || drop.life == age then
                draw write time rest count buffer

            else
                let
                    fraction : Float
                    fraction =
                        age / drop.life

                    opacity : Float
                    opacity =
                        (1 - fraction * fraction)
                            * (if drop.mist then
                                0.24

                               else
                                0.82
                              )

                    width : Float
                    width =
                        if drop.mist then
                            2 + 2.5 * fraction

                        else
                            0.65 + 0.35 * (1 - fraction)
                in
                draw write
                    time
                    rest
                    (count + 1)
                    (write count
                        (drop.x + drop.vx * age)
                        (drop.height + drop.up * age - 4.9 * age * age)
                        (negate (drop.y + drop.vy * age))
                        opacity
                        width
                        buffer
                    )
