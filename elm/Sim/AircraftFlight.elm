module Sim.AircraftFlight exposing (updateAircraft, verticalSpeed)

{-| Flying a sortie: aircraft take off, approach the last report, search
around it, and attack a boat they can see, strafing it on the surface; each
drops one depth bomb over the report and turns away, and the search is
called off once the report is older than the hunters would search. A shot
down aircraft falls into the sea; at the end of a sortie they fly home.
-}

import PatrolMission exposing (Mission(..))
import Sim.Acoustics as Acoustics
import Sim.AirSupport exposing (AirReport, AirSupport, Aircraft, Skies, Sortie(..), fromReport, toReport)
import Sim.AircraftPhase exposing (Phase(..))
import Sim.CombatGeometry as CombatGeometry
import Sim.Environment exposing (Environment)
import Sim.Finite as F
import Sim.HunterReports as Reports exposing (Track)
import Sim.Math as M
import Sim.Mechanics as Mechanics exposing (LogKind(..))
import Sim.Ordnance exposing (BlastKind(..), GunOwner(..))
import Sim.Periscope as Periscope
import Sim.Systems as Systems


{-| One tick of every aircraft under the current sky and sea conditions.
-}
updateAircraft : Environment -> Float -> Skies s p d -> Skies s p d
updateAircraft visibility dt start =
    let
        step : Aircraft -> ( List Aircraft, Skies s p d ) -> ( List Aircraft, Skies s p d )
        step plane ( done, state ) =
            let
                ( flown, after ) =
                    fly visibility dt plane state
            in
            ( flown :: done, after )

        ( planes, moved ) =
            List.foldl step ( [], start ) start.aircraft

        s : Skies s p d
        s =
            { moved | aircraft = List.filter (\p -> p.phase /= Gone) planes |> List.reverse }

        support : AirSupport
        support =
            s.airSupport
    in
    if support.status /= Airborne then
        s

    else if not (List.any (\p -> 0 < p.hull) s.aircraft) then
        { s | airSupport = { support | status = Spent } }

    else if support.convoySearch /= Nothing then
        if List.any (\p -> 0 < p.hull && p.phase /= Return) s.aircraft then
            s

        else
            { s | airSupport = { support | status = Spent } }
                |> Mechanics.log "Intercepted radio traffic. Convoy scouts are returning to Greybank for fuel." Info

    else
        let
            lastReport : Float
            lastReport =
                M.max (Maybe.withDefault 0 support.launchAt) (Maybe.map .time support.lastKnown |> Maybe.withDefault 0)
        in
        if Reports.searchDuration s < s.time - lastReport then
            { s
                | airSupport = { support | status = Spent }
                , aircraft =
                    List.map
                        (\p ->
                            if 0 < p.hull then
                                { p | phase = Return }

                            else
                                p
                        )
                        s.aircraft
            }
                |> Mechanics.log "Intercepted radio traffic. Air search called off." Info

        else
            s


fly : Environment -> Float -> Aircraft -> Skies s p d -> ( Aircraft, Skies s p d )
fly visibility dt start s =
    let
        p : Aircraft
        p =
            { start | previous = Just { x = start.x, y = start.y, altitude = start.altitude }, attack = M.max 0 (Mechanics.orZero start.attack - dt) }
    in
    if p.hull <= 0 then
        let
            altitude : Float
            altitude =
                p.altitude - dt * 45
        in
        ( { p
            | altitude = altitude
            , bank = Mechanics.orZero p.bank + dt * 1.3
            , phase =
                if altitude < -10 then
                    Gone

                else
                    Down
          }
        , s
        )

    else if p.phase == Return || scoutNeedsFuel p s then
        let
            home : { x : Float, y : Float }
            home =
                s.airSupport.base

            remaining : Float
            remaining =
                Mechanics.distance p home

            travel : Float
            travel =
                M.max 0 p.speed * dt
        in
        if remaining <= M.max 10 travel then
            ( { p | phase = Gone }, s )

        else
            let
                advance : Float -> Float
                advance delta =
                    F.ratio (delta * travel) remaining |> Maybe.withDefault 0
            in
            ( { p | phase = Return, heading = Mechanics.bearing p home, bank = 0, x = p.x + advance (home.x - p.x), y = p.y + advance (home.y - p.y) }, s )

    else
        let
            ( pursued, after ) =
                case ( s.airSupport.convoySearch, s.airSupport.lastKnown ) of
                    ( Just center, _ ) ->
                        if (p.phase /= Takeoff || M.notLess s.time p.takeoffUntil) && canSee visibility p s then
                            pursue True dt p (fromReport (Reports.playerReport s)) s

                        else
                            ( scout dt s.time center p, s )

                    ( Nothing, Just report ) ->
                        pursue (canSee visibility p s) dt p report s

                    ( Nothing, Nothing ) ->
                        ( p, s )

            ( x, y ) =
                Mechanics.project pursued.x pursued.y pursued.heading pursued.speed dt
        in
        ( { pursued | x = x, y = y }, after )


{-| The aircraft turn home with enough flight time to reach Greybank
directly and still have a reserve. A sighting does not refill the tanks.
-}
scoutNeedsFuel : Aircraft -> Skies s p d -> Bool
scoutNeedsFuel p s =
    case ( s.airSupport.convoySearch, s.airSupport.launchAt ) of
        ( Just _, Just launched ) ->
            case F.ratio (Mechanics.distance p s.airSupport.base) p.speed of
                Just seconds ->
                    p.speed <= 0 || 8 * 60 <= s.time - launched + seconds + 24

                Nothing ->
                    True

        _ ->
            False


{-| Follow a tangent biased outward from the impact site. This widens each
turn at a steady rate and resumes around the incident after a lost sighting.
-}
scout : Float -> Float -> { x : Float, y : Float } -> Aircraft -> Aircraft
scout dt time center p =
    if p.phase == Takeoff && time < p.takeoffUntil then
        steer dt (aheadOf p p.heading) p

    else if (p.phase == Approach || p.phase == Takeoff) && 500 < Mechanics.distance p center then
        steer dt center { p | phase = Approach }

    else
        steer dt (aheadOf p (Mechanics.bearing p center + 106)) { p | phase = Search, egress = Nothing }


aheadOf : Aircraft -> Float -> { x : Float, y : Float }
aheadOf p heading =
    { x = p.x + sin (Mechanics.rad heading) * 1000, y = p.y + cos (Mechanics.rad heading) * 1000 }


{-| In flat, clear daylight the faintest trace of the hull disappears at
16 m. Each meter above that limit adds 65 m of horizontal spotting range.
Waves obscure the hull even under a clear sky. Sensitivity changes the
range, leaving the depth limit intact.
-}
shadowRange : Environment -> Float -> Float
shadowRange sky depth =
    let
        surface : Float
        surface =
            M.clamp 0 1 (1 - 0.55 * (sky.waveScale - 0.7))

        limit : Float
        limit =
            2 + 14 * sky.daylight * sky.visibility * surface
    in
    65 * M.max 0 (limit - depth)


canSee : Environment -> Aircraft -> Skies s p d -> Bool
canSee visibility p s =
    let
        distance : Float
        distance =
            Mechanics.distance p s

        sensitivity : Float
        sensitivity =
            Maybe.andThen .detection s.difficulty |> Maybe.withDefault 1
    in
    (s.depth <= 2 && distance < M.min 2600 visibility.subVisualRange * sensitivity)
        || (s.depth <= 15 && 0 < s.systems.periscope && distance < 400 * sensitivity * Periscope.scopeExtension s)
        || (2 < s.depth && s.depth < 16 && distance < shadowRange visibility s.depth * sensitivity)


{-| An aircraft working a report: it refreshes the report when it can see the
boat, moves through its phases, turns at 22 degrees a second toward its
destination, climbs or dives toward its working height, and attacks.
-}
pursue : Bool -> Float -> Aircraft -> AirReport -> Skies s p d -> ( Aircraft, Skies s p d )
pursue visible dt p told s0 =
    let
        ( s, report ) =
            if visible then
                let
                    seen : AirReport
                    seen =
                        fromReport (Reports.playerReport s0)

                    support : AirSupport
                    support =
                        s0.airSupport
                in
                ( { s0 | airSupport = { support | lastKnown = Just seen } }, seen )

            else
                ( s0, told )

        target : Track
        target =
            Reports.projectedReport s.time 0 (toReport report)

        r : Float
        r =
            Mechanics.distance p target

        ahead : { x : Float, y : Float }
        ahead =
            aheadOf p p.heading

        phase : Phase
        phase =
            p.phase
                |> (\ph ->
                        if ph == Takeoff && M.notLess s.time p.takeoffUntil then
                            Approach

                        else
                            ph
                   )
                |> (\ph ->
                        if ph == Approach && r < 1300 then
                            Search

                        else
                            ph
                   )
                |> (\ph ->
                        if visible && r < 1800 && ph /= Egress && (s.mission /= BigKahuna || ph /= Takeoff) then
                            Attack

                        else
                            ph
                   )

        ( nextPhase, egress, destination ) =
            case phase of
                Takeoff ->
                    ( phase, p.egress, ahead )

                Search ->
                    if visible then
                        ( phase, p.egress, { x = target.x, y = target.y } )

                    else
                        let
                            a : Float
                            a =
                                s.time * 0.06
                        in
                        ( phase, p.egress, { x = target.x + sin a * 650, y = target.y + cos a * 650 } )

                Egress ->
                    let
                        left : Float
                        left =
                            Mechanics.orZero (Maybe.withDefault 0 p.egress) - dt
                    in
                    ( if left <= 0 then
                        Search

                      else
                        Egress
                    , Just left
                    , ahead
                    )

                _ ->
                    ( phase, p.egress, { x = target.x, y = target.y } )
    in
    ( steer dt destination { p | phase = nextPhase, egress = egress }, s ) |> attack visible r report


steer : Float -> { x : Float, y : Float } -> Aircraft -> Aircraft
steer dt destination p =
    let
        turn : Float
        turn =
            M.clamp (negate dt * 22) (dt * 22) (Mechanics.delta (Mechanics.bearing p destination) p.heading)
    in
    { p
        | heading = CombatGeometry.wrap (p.heading + turn)
        , bank =
            if M.isZero turn then
                0

            else
                M.clamp -0.5 0.5 (Maybe.withDefault 0 (F.ratio (negate turn) (M.max dt 0.001)) * 0.02)
        , altitude = p.altitude + climb dt p
    }


climb : Float -> Aircraft -> Float
climb dt p =
    let
        desired : Float
        desired =
            if p.phase == Attack then
                65

            else
                180
    in
    M.clamp (negate dt * 10) (dt * 5) (desired - p.altitude)


verticalSpeed : Aircraft -> Float
verticalSpeed p =
    if p.phase == Return then
        0

    else
        4 * climb 0.25 p


{-| The attack run: within 900 m and off its cooldown, an aircraft strafes a
boat it can see on the surface and drops its bomb inside 450 m; inside 180 m
of the report it drops the bomb if it still has it and turns away for ten
seconds. A boat out of sight still draws the bomb, aimed at the report.
-}
attack : Bool -> Float -> AirReport -> ( Aircraft, Skies s p d ) -> ( Aircraft, Skies s p d )
attack visible r report ( p0, s0 ) =
    let
        bombIf : Bool -> ( Aircraft, Skies s p d ) -> ( Aircraft, Skies s p d )
        bombIf condition ( plane, s ) =
            if condition && not plane.bombDropped then
                dropBomb plane report s

            else
                ( plane, s )

        ( p1, s1 ) =
            if p0.phase == Attack && r < 900 && p0.attack <= 0 then
                (if visible && s0.depth <= 2 && firingPass p0 report s0 then
                    strafe r report p0 s0

                 else
                    ( p0, s0 )
                )
                    |> bombIf (r < 450)

            else
                ( p0, s0 )

        ( p2, s2 ) =
            if (p1.phase == Attack || p1.phase == Search) && r < 180 then
                bombIf True ( p1, s1 ) |> Tuple.mapFirst (\plane -> { plane | phase = Egress, egress = Just 10 })

            else
                ( p1, s1 )
    in
    bombIf (not visible && r < 450) ( p2, s2 )


firingPass : Aircraft -> AirReport -> Skies s p d -> Bool
firingPass p report s =
    s.mission
        /= Honeypot
        || M.abs (Mechanics.delta (Mechanics.bearing p (Reports.projectedReport s.time 0 (toReport report))) p.heading)
        < 18


{-| A burst of tracer from the aircraft toward the boat's projected position,
scattered more with range, at 500 m/s.
-}
strafe : Float -> AirReport -> Aircraft -> Skies s p d -> ( Aircraft, Skies s p d )
strafe r report p s =
    let
        ( point, aimed ) =
            Reports.scatterAim (8 + r * 0.045) (Reports.projectedReport s.time (Maybe.withDefault 0 (F.ratio r 500)) (toReport report)) s

        to : { x : Float, y : Float, altitude : Float }
        to =
            { x = point.x, y = point.y, altitude = 2 }

        n : Float
        n =
            M.hypot3 (to.x - p.x) (to.y - p.y) (to.altitude - p.altitude)

        direction : Maybe ( Float, Float, Float )
        direction =
            F.divisor n
                |> Maybe.andThen
                    (\length ->
                        Maybe.map3 (\x y z -> ( x, y, z ))
                            (F.quotient length (to.x - p.x))
                            (F.quotient length (to.y - p.y))
                            (F.quotient length (to.altitude - p.altitude))
                    )

        round : Float -> Float -> Float -> Sim.Ordnance.Round
        round x y z =
            { id = aimed.weaponSequence
            , owner = AircraftGun
            , x = p.x
            , y = p.y
            , altitude = p.altitude
            , vx = x * 500
            , vy = y * 500
            , vz = z * 500
            , age = 0
            , tracer = True
            , previous = Nothing
            , ballistic = Nothing
            }
    in
    case direction of
        Nothing ->
            ( p, s )

        Just ( x, y, z ) ->
            ( { p
                | attack =
                    if s.mission == Honeypot then
                        8.5

                    else
                        0.45
              }
            , { aimed | gunRounds = aimed.gunRounds ++ [ round x y z ], weaponSequence = aimed.weaponSequence + 1 }
                |> Systems.emit { kind = Acoustics.Gunfire, x = p.x, y = p.y, depth = Nothing, altitude = Just p.altitude, power = 0.5 }
            )


{-| The aircraft's one depth bomb, fused for the reported depth (40 m when a
legacy report has none, between 15 and 90 m) and aimed where the report will
be when it goes off, scattered more the older the report. The carrier's
alarm names no position, so it draws no bomb.
-}
dropBomb : Aircraft -> AirReport -> Skies s p d -> ( Aircraft, Skies s p d )
dropBomb plane report s =
    if report.reason == Just "an explosion near the carrier" then
        ( plane, s )

    else
        let
            depth : Float
            depth =
                M.clamp 15 90 (Maybe.withDefault 40 report.depth)

            airTime : Float
            airTime =
                2 + Maybe.withDefault 0 (F.ratio plane.altitude 70)

            delay : Float
            delay =
                airTime + Maybe.withDefault 0 (F.ratio depth 6)

            aim : Track
            aim =
                Reports.projectedReport s.time delay (toReport report)

            ( point, aimed ) =
                Reports.scatterAim (45 + aim.age * 0.9) aim s

            blast : Sim.Ordnance.Blast
            blast =
                { id = aimed.soundSequence
                , x = point.x
                , y = point.y
                , depth = depth
                , delay = delay
                , totalDelay = delay
                , airTime = Just airTime
                , airHeight = Just plane.altitude
                , age = 0
                , exploded = False
                , kind = Bomb
                , splashed = Nothing
                , explodedAt = Nothing
                , convoyCharge = Nothing
                }
        in
        ( { plane | bombDropped = True }
        , { aimed | blasts = aimed.blasts ++ [ blast ], soundSequence = aimed.soundSequence + 1 }
            |> Systems.addDebrief "An aircraft dropped its charge over the last reported position."
        )
