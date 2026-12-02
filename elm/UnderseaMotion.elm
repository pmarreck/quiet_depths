module UnderseaMotion exposing (beatPhases, frameCount)

{-| Patrol-time motion of the fish schools, reef sharks, and humpback.
The renderer holds the preceding fish poses in a native buffer and applies
these positions to its meshes.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.SurfaceMotion exposing (hash01)


type alias Point =
    { x : Float, y : Float, z : Float }


type alias Body =
    { x : Float, y : Float, depth : Float, heading : Float, pitch : Float }


type alias Anchor =
    { x : Float, y : Float }


type alias Frame =
    { time : Float, boat : Body, anchor : Anchor, previousTime : Maybe Float }


type alias Track =
    { position : Point, yaw : Float, pitch : Float }


type alias FishWriter a =
    Int -> Float -> Float -> Float -> Float -> Float -> Float -> Float -> a -> a


type alias SwimmerWriter a =
    Int -> Float -> Float -> Float -> Float -> Float -> Float -> a -> a


fishCount : Int
fishCount =
    160


beatPhases : E.Value
beatPhases =
    E.list (\i -> E.float (hash01 104 (toFloat i) * pi * 2)) (List.range 0 (fishCount - 1))


frameCount : D.Decoder E.Value
frameCount =
    D.map2
        (\bottom input ->
            advance M.hypot2
                M.hypot3
                (\_ _ _ -> 0)
                (\_ _ _ _ _ _ _ _ count -> count + 1)
                (\_ _ _ _ _ _ _ count -> count + 1)
                input
                bottom
                0
                |> Maybe.map E.int
                |> Maybe.withDefault E.null
        )
        (D.field "bottom" D.float)
        (D.field "frame" D.value)


readFrame : D.Decoder Frame
readFrame =
    D.map4 Frame
        (D.at [ "boat", "time" ] D.float)
        (D.field "boat"
            (D.map5 Body
                (D.field "x" D.float)
                (D.field "y" D.float)
                (D.field "depth" D.float)
                (D.field "heading" D.float)
                (D.maybe (D.field "pitch" D.float) |> D.map (Maybe.withDefault 0))
            )
        )
        (D.field "anchor" (D.map2 Anchor (D.field "x" D.float) (D.field "y" D.float)))
        (D.field "previousTime" (D.nullable D.float))


avoidBoat : Body -> Float -> Point -> Point
avoidBoat boat size position =
    if M.abs (position.x - boat.x) > 70 || M.abs (position.z + boat.y) > 70 then
        position

    else
        let
            clearance : Float
            clearance =
                25 + size
        in
        case Mechanics.capsuleContact { x = position.x, y = -position.z, depth = -position.y } boat 28 16 (clearance - 16) of
            Just hit ->
                let
                    push : Float
                    push =
                        hit.penetration * hit.penetration / clearance
                in
                Point (position.x + hit.nx * push) (position.y - hit.nd * push) (position.z - hit.ny * push)

            Nothing ->
                position


fishTrack : (Float -> Float -> Float) -> (Float -> Float -> Float -> Float) -> Point -> Track -> Track
fishTrack hypot hypot3 next previous =
    let
        dx : Float
        dx =
            next.x - previous.position.x

        dy : Float
        dy =
            next.y - previous.position.y

        dz : Float
        dz =
            next.z - previous.position.z
    in
    if hypot3 dx dy dz > 0.00001 then
        Track next (atan2 -dx -dz) (atan2 dy (hypot dx dz))

    else
        { previous | position = next }


fish : (Float -> Float -> Float) -> (Float -> Float -> Float -> Float) -> (Int -> Int -> a -> Float) -> FishWriter a -> Float -> Frame -> Int -> a -> a
fish hypot hypot3 read write focusDepth frame index buffer =
    let
        i : Float
        i =
            toFloat index

        school : Float
        school =
            toFloat (index // 20)

        angle : Float
        angle =
            frame.time * 0.08 + school * 1.8

        radius : Float
        radius =
            24 + school * 13

        x : Float
        x =
            frame.anchor.x + sin angle * radius

        y : Float
        y =
            frame.anchor.y + cos angle * radius

        position : Point
        position =
            Point (x + (hash01 42 i - 0.5) * 18 + sin (frame.time + i) * 0.4)
                (-focusDepth + school * 4 + (hash01 43 i - 0.5) * 5)
                (-y + (hash01 44 i - 0.5) * 17)
                |> avoidBoat frame.boat 1

        track : Track
        track =
            case frame.previousTime of
                Nothing ->
                    Track position (-angle - pi / 2) 0

                Just previousTime ->
                    let
                        old : Track
                        old =
                            Track (Point (read index 0 buffer) (read index 1 buffer) (read index 2 buffer)) (read index 3 buffer) (read index 4 buffer)
                    in
                    if frame.time > previousTime then
                        fishTrack hypot hypot3 position old

                    else
                        old
    in
    write index
        position.x
        position.y
        position.z
        track.pitch
        track.yaw
        (sin (frame.time * 3 + toFloat (modBy 20 index)) * 0.08)
        (1 + hash01 45 i)
        -- The matrix follows the current position even when the clock is paused.
        buffer


swimmer : (Float -> Float -> Float) -> SwimmerWriter a -> Float -> Frame -> Int -> a -> a
swimmer hypot write bottom frame index buffer =
    let
        whale : Bool
        whale =
            index == 3

        i : Float
        i =
            toFloat index

        rate : Float
        rate =
            if whale then
                0.008

            else
                0.025

        radius : Float
        radius =
            if whale then
                145

            else
                50 + i * 24

        depth : Float
        depth =
            -(M.min (50 + i * 9) (bottom - 20))

        place : Float -> Point
        place time =
            let
                angle : Float
                angle =
                    time * rate + i * 2
            in
            Point (frame.anchor.x + sin angle * radius)
                depth
                (-frame.anchor.y - cos angle * radius)
                |> avoidBoat frame.boat
                    (if whale then
                        8

                     else
                        3
                    )

        here : Point
        here =
            place frame.time

        ahead : Point
        ahead =
            place (frame.time + 0.15)

        dx : Float
        dx =
            ahead.x - here.x

        dy : Float
        dy =
            ahead.y - here.y

        dz : Float
        dz =
            ahead.z - here.z

        stroke : Float
        stroke =
            if whale then
                let
                    previous : Point
                    previous =
                        place (frame.time - 5)

                    beforeX : Float
                    beforeX =
                        here.x - previous.x

                    beforeZ : Float
                    beforeZ =
                        here.z - previous.z
                in
                atan2 (beforeX * dz - beforeZ * dx) (beforeX * dx + beforeZ * dz)

            else
                sin (frame.time * 2.2 + i) * 0.33
    in
    write index here.x here.y here.z (atan2 dy (hypot dx dz)) (atan2 -dx -dz) stroke buffer


advance : (Float -> Float -> Float) -> (Float -> Float -> Float -> Float) -> (Int -> Int -> a -> Float) -> FishWriter a -> SwimmerWriter a -> D.Value -> Float -> a -> Maybe a
advance hypot hypot3 read writeFish writeSwimmer input bottom buffer =
    D.decodeValue readFrame input
        |> Result.toMaybe
        |> Maybe.map
            (\frame ->
                List.foldl
                    (fish hypot hypot3 read writeFish (M.min 80 (bottom - 15)) frame)
                    buffer
                    (List.range 0 (fishCount - 1))
                    |> (\schools -> List.foldl (swimmer hypot writeSwimmer bottom frame) schools [ 0, 1, 2, 3 ])
            )
