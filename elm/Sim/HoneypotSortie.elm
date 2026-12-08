module Sim.HoneypotSortie exposing (advance, arriving)

{-| The relief squadron has a fixed two-store load, makes repeated passes,
and returns to Greybank to reload. Its effects are arcade mission effects
resolved by the patrol clock and seed.
-}

import Sim.Acoustics as Acoustics
import Sim.Greybank as Greybank
import Sim.HoneypotState exposing (Operation, Shot, Wing)
import Sim.Math as M
import Sim.Mechanics as Mechanics exposing (LogKind(..))
import Sim.Ordnance exposing (Aloft)
import Sim.SurfaceMotion exposing (hash01)
import Sim.Systems as Systems
import Sim.World exposing (World)


type alias Target =
    { id : String, point : Aloft }


arriving : World -> List Wing
arriving s =
    let
        plane : String -> Bool -> Float -> Float -> Float -> Wing
        plane id fighter x y altitude =
            let
                position : Aloft
                position =
                    { x = s.x + x, y = s.y + y, altitude = altitude }
            in
            Wing id position (Mechanics.bearing position s) fighter 2 (s.time + 2) 0
    in
    [ plane "relief-fighter-1" True -970 -1360 350
    , plane "relief-fighter-2" True -650 -1740 420
    , plane "relief-bomber-1" False -900 1250 410
    , plane "relief-bomber-2" False -510 1670 470
    ]


advance : Float -> Operation -> World -> ( Operation, World )
advance dt op s =
    let
        ( due, pending ) =
            List.partition (\shot -> shot.impact <= s.time) op.shots

        resolved : World
        resolved =
            List.foldl impact s due

        approach : Wing -> ( List Wing, List Shot, World ) -> ( List Wing, List Shot, World )
        approach wing ( moved, activeShots, patrol ) =
            let
                ( flown, fired, following ) =
                    fly dt wing activeShots patrol
            in
            ( flown :: moved, fired, following )

        ( wings, shots, after ) =
            List.foldl approach ( [], pending, resolved ) op.wings
    in
    ( { op | wings = List.reverse wings, shots = List.map (trackShot after) shots }, after )


trackShot : World -> Shot -> Shot
trackShot s shot =
    if shot.hit then
        case List.filter (\target -> target.id == shot.target) (targets shot.fighter s) |> List.head of
            Just target ->
                { shot | aim = target.point }

            Nothing ->
                shot

    else
        shot


targets : Bool -> World -> List Target
targets fighter s =
    if fighter then
        List.filterMap
            (\p ->
                if 0 < p.hull then
                    Just (Target p.id { x = p.x, y = p.y, altitude = p.altitude })

                else
                    Nothing
            )
            s.aircraft

    else
        List.filterMap
            (\v ->
                if 0 < v.hull then
                    Just (Target v.id { x = v.x, y = v.y, altitude = 1 })

                else
                    Nothing
            )
            s.ships


move : Float -> Aloft -> Wing -> Wing
move dt goal wing =
    let
        course : Float
        course =
            Mechanics.bearing wing.position goal

        travel : Float
        travel =
            M.min (Mechanics.distance wing.position goal)
                (dt
                    * (if wing.fighter then
                        148

                       else
                        110
                      )
                )

        ( x, y ) =
            Mechanics.project wing.position.x wing.position.y course travel 1
    in
    { wing
        | position = { x = x, y = y, altitude = wing.position.altitude + M.clamp (-38 * dt) (30 * dt) (goal.altitude - wing.position.altitude) }
        , heading = course
    }


home : Aloft
home =
    { x = Greybank.airbase.x, y = Greybank.airbase.y, altitude = 120 }


fly : Float -> Wing -> List Shot -> World -> ( Wing, List Shot, World )
fly dt wing shots s =
    if wing.stores <= 0 then
        if Mechanics.distance wing.position home < 45 then
            ( { wing | stores = 2, nextPass = s.time + 12 }
            , shots
            , Mechanics.log "A relief aircraft has rearmed at Greybank and is turning back." Info s
            )

        else
            ( move dt home wing, shots, s )

    else
        let
            active : List Target
            active =
                targets wing.fighter s
                    |> List.filter (\target -> not (List.any (\shot -> shot.target == target.id) shots))
                    |> List.sortBy (\target -> Mechanics.distance wing.position target.point)
        in
        case List.head active of
            Just target ->
                engage dt wing target shots s

            Nothing ->
                ( move dt home wing, shots, s )


engage : Float -> Wing -> Target -> List Shot -> World -> ( Wing, List Shot, World )
engage dt wing target shots s =
    let
        point : Aloft
        point =
            target.point

        distance : Float
        distance =
            Mechanics.distance point wing.position

        reach : Float
        reach =
            if wing.fighter then
                620

            else
                245

        descending : Wing
        descending =
            move dt
                { point
                    | altitude =
                        point.altitude
                            + (if wing.fighter then
                                30

                               else
                                170
                              )
                }
                wing
    in
    if distance <= reach && wing.nextPass <= s.time then
        dispatch descending target shots s

    else if distance < 120 && s.time < wing.nextPass then
        let
            runout : Aloft
            runout =
                { x = wing.position.x + 620, y = wing.position.y + 440, altitude = 330 }
        in
        ( move dt runout wing, shots, s )

    else
        ( descending, shots, s )


dispatch : Wing -> Target -> List Shot -> World -> ( Wing, List Shot, World )
dispatch wing target shots s =
    let
        hit : Bool
        hit =
            0.26 <= hash01 s.patrol.seed (19030 + s.time + toFloat wing.passes * 51)

        aimed : Aloft
        aimed =
            target.point

        aim : Aloft
        aim =
            if hit then
                aimed

            else
                { aimed | x = aimed.x + 85, y = aimed.y - 61 }

        shot : Shot
        shot =
            Shot wing.fighter
                target.id
                wing.position
                aim
                s.time
                (s.time
                    + (if wing.fighter then
                        1.4

                       else
                        2.8
                      )
                )
                hit

        flown : Wing
        flown =
            { wing | stores = wing.stores - 1, nextPass = s.time + 9, passes = wing.passes + 1 }

        called : World
        called =
            Mechanics.log
                (if wing.fighter then
                    "Relief fighter: AIM-9L away."

                 else
                    "Relief bomber: bombs away."
                )
                Info
                s
    in
    ( flown
    , shot :: shots
    , if flown.stores <= 0 then
        Mechanics.log "Relief aircraft out of stores. Returning to Greybank to rearm." Info called

      else
        called
    )


impact : Shot -> World -> World
impact shot s =
    let
        point : Aloft
        point =
            shot.aim

        flash : Systems.Impact
        flash =
            { id = s.weaponSequence, x = point.x, y = point.y, altitude = point.altitude, time = s.time, kind = "relief-blast" }

        sounded : World
        sounded =
            { s | impacts = s.impacts ++ [ flash ], weaponSequence = s.weaponSequence + 1 }
                |> Systems.emitWith (\sound -> { sound | friendly = Just True })
                    { kind = Acoustics.Blast
                    , x = point.x
                    , y = point.y
                    , depth = Just 0
                    , altitude = Nothing
                    , power =
                        if shot.fighter then
                            1.5

                        else
                            4.2
                    }
    in
    if not shot.hit then
        Mechanics.log "Relief flight missed. They're coming around again." Info sounded

    else if shot.fighter then
        { sounded
            | aircraft =
                List.map
                    (\p ->
                        if p.id == shot.target then
                            { p | hull = 0 }

                        else
                            p
                    )
                    sounded.aircraft
        }

    else
        { sounded
            | ships =
                List.map
                    (\v ->
                        if v.id == shot.target && 0 < v.hull then
                            { v | hull = 0, playerDamaged = Nothing }

                        else
                            v
                    )
                    sounded.ships
        }
