module Sim.TorpedoWatch exposing (Echo, Track, gameEcho, observe, threats)

{-| Sonar observations of torpedoes, kept apart from the vessel contacts so a
return never becomes a selectable ship or weapon target. Two active fixes give
a course; an inbound run then gets an estimated arrival.
-}

import Sim.Finite as F
import Sim.Math as M


type alias Echo =
    { id : Int, time : Float, x : Float, y : Float, depth : Float, speed : Float, inboundRun : Bool }


type alias Track =
    { id : Int
    , time : Float
    , x : Float
    , y : Float
    , depth : Float
    , speed : Float
    , inboundRun : Bool
    , arrival : Maybe Float
    , fixes : Int
    , activeAt : Float
    , activeX : Float
    , activeY : Float
    , course : Maybe Int
    }


{-| JavaScript's `value || 0`.
-}
orZero : Float -> Float
orZero value =
    if M.isZero value || isNaN value then
        0

    else
        value


{-| The arcade warning uses an enemy torpedo's scripted destination; one left
behind by the boat, or a diverted run, cancels the prediction.
-}
gameEcho :
    { a | x : Float, y : Float, depth : Float }
    -> { b | id : Int, x : Float, y : Float, depth : Float, enemy : Bool, aim : Maybe { x : Float, y : Float }, orderedDepth : Float, diverted : Bool }
    -> Float
    -> Float
    -> Echo
gameEcho boat shot time speed =
    let
        nearBoat : Bool
        nearBoat =
            shot.enemy
                && not shot.diverted
                && (case shot.aim of
                        Just aim ->
                            M.hypot2 (aim.x - boat.x) (aim.y - boat.y) < 110 && M.abs (shot.orderedDepth - boat.depth) < 45

                        Nothing ->
                            False
                   )
    in
    { id = shot.id
    , time = time
    , x = orZero (toFloat (round shot.x))
    , y = orZero (toFloat (round shot.y))
    , depth = toFloat (round shot.depth)
    , speed = F.ratio speed 0.514444 |> Maybe.map (round >> toFloat) |> Maybe.withDefault 0
    , inboundRun = nearBoat
    }


{-| Only report a deadline if both the travel time and its sum with the
fix time can be stored. An unusable deadline does not invalidate the bearing.
-}
arrivalAt : Float -> Float -> Maybe Float
arrivalAt now travel =
    let
        deadline : Float
        deadline =
            now + toFloat (ceiling travel)
    in
    if F.savable deadline then
        Just deadline

    else
        Nothing


{-| Records an echo. An unknown torpedo starts a track only from an active
fix. A later active fix completes the course; the arrival estimate comes from
how much the range closed between the displayed fixes, and an arcade run can
still miss after the game reports a likely approach.
-}
observe : { a | x : Float, y : Float } -> Echo -> Bool -> List Track -> List Track
observe boat echo active tracks =
    case List.filter (\t -> t.id == echo.id) tracks |> List.head of
        Nothing ->
            if active then
                tracks
                    ++ [ { id = echo.id
                         , time = echo.time
                         , x = echo.x
                         , y = echo.y
                         , depth = echo.depth
                         , speed = echo.speed
                         , inboundRun = echo.inboundRun
                         , arrival = Nothing
                         , fixes = 1
                         , activeAt = echo.time
                         , activeX = echo.x
                         , activeY = echo.y
                         , course = Nothing
                         }
                       ]

            else
                tracks

        Just track ->
            if echo.time < track.time then
                tracks

            else
                let
                    secondFix : Bool
                    secondFix =
                        active && track.fixes == 1 && track.activeAt < echo.time

                    ( previousX, previousY, previousAt ) =
                        if secondFix then
                            ( track.activeX, track.activeY, track.activeAt )

                        else
                            ( track.x, track.y, track.time )

                    dx : Float
                    dx =
                        echo.x - previousX

                    dy : Float
                    dy =
                        echo.y - previousY

                    fixed : Track
                    fixed =
                        if active && track.activeAt < echo.time then
                            { track | fixes = 2, activeAt = echo.time, activeX = echo.x, activeY = echo.y }

                        else
                            track

                    course : Maybe Int
                    course =
                        if fixed.fixes == 2 && (M.truthy dx || M.truthy dy) then
                            F.ratio (atan2 dx dy * 180) pi
                                |> Maybe.map (\degrees -> remainderBy 360 (round degrees + 360))

                        else
                            fixed.course

                    arrival : Maybe Float
                    arrival =
                        if not echo.inboundRun || course == Nothing then
                            Nothing

                        else
                            let
                                elapsed : Float
                                elapsed =
                                    echo.time - previousAt
                            in
                            if elapsed > 0 then
                                let
                                    range : Float
                                    range =
                                        M.hypot2 (echo.x - boat.x) (echo.y - boat.y)

                                    decrease : Float
                                    decrease =
                                        M.hypot2 (previousX - boat.x) (previousY - boat.y) - range
                                in
                                if decrease > 1 then
                                    F.ratio (range * elapsed) decrease
                                        |> Maybe.andThen (arrivalAt echo.time)

                                else
                                    Nothing

                            else
                                fixed.arrival

                    updated : Track
                    updated =
                        { fixed | id = echo.id, time = echo.time, x = echo.x, y = echo.y, depth = echo.depth, speed = echo.speed, inboundRun = echo.inboundRun, course = course, arrival = arrival }
                in
                List.map
                    (\t ->
                        if t.id == echo.id then
                            updated

                        else
                            t
                    )
                    tracks


{-| Torpedoes heard within the last eight seconds that are still expected to
arrive.
-}
threats : Float -> List Track -> List Track
threats now =
    List.filter
        (\t ->
            case t.arrival of
                Just arrival ->
                    now <= arrival && now - t.time <= 8

                Nothing ->
                    False
        )
