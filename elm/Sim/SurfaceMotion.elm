module Sim.SurfaceMotion exposing (Offset, Point, Pose, Sea, Wave, boatLocal, boatPoint, centerlineCuts, hash01, heightBound, hullSupport, periscopeDepth, seaDecoder, surfaceHeight, surfaceHeights, surfaceMotion, waveComponents, wavePhaseAt)

{-| The sea surface, how a hull near it rides the waves, conversions between
the boat's own axes and the world, and the seeded hash the whole patrol draws
its chances from.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Finite as F
import Sim.HullDesign exposing (design)
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.WakeField as Field
import Sim.WavePacket as Packet


periscopeDepth : Float
periscopeDepth =
    15


type alias Wave =
    { kx : Float, ky : Float, omega : Float, amplitude : Float }


waveComponents : List Wave
waveComponents =
    [ { kx = 0.023, ky = 0, omega = 0.85, amplitude = 1.1 }
    , { kx = 0, ky = 0.038, omega = 1.1, amplitude = 0.65 }
    , { kx = 0.065, ky = 0.065, omega = -1.3, amplitude = 0.24 }
    , { kx = 0.14, ky = 0.06, omega = 1.8, amplitude = 0.3 }
    , { kx = 0, ky = 0.31, omega = -2.3, amplitude = 0.11 }
    ]


{-| A sample with no valid support length contributes no motion.
-}
displacement : Float -> Float -> Float
displacement total span =
    F.ratio total span |> Maybe.withDefault 0


pitchArm : Float
pitchArm =
    23


lagSeconds : Float
lagSeconds =
    1.25


hullWaveGeometry : ( List Wave, E.Value )
hullWaveGeometry =
    ( waveComponents
    , E.object
        [ ( "waves", Tuple.second waveHeightGeometry )
        , ( "pitchArm", E.float pitchArm )
        , ( "hullRadius", E.float design.hullRadius )
        , ( "lagSeconds", E.float lagSeconds )
        ]
    )


waveHeightGeometry : ( List Wave, E.Value )
waveHeightGeometry =
    ( waveComponents
    , E.list (\wave -> E.list E.float [ wave.kx, wave.ky, wave.omega, wave.amplitude ]) waveComponents
    )


{-| `wavePhase` accumulates during play; `sampledAt` is when it was taken.
-}
type alias Sea a =
    { a | waveScale : Float, waveSpeed : Float, wavePhase : Maybe Float, sampledAt : Maybe Float, wake : List Field.Crossing }


seaDecoder : D.Decoder (Sea {})
seaDecoder =
    D.map5 (\scale speed phase at wake -> { waveScale = scale, waveSpeed = speed, wavePhase = phase, sampledAt = at, wake = wake })
        (D.field "waveScale" D.float)
        (D.field "waveSpeed" D.float)
        (D.maybe (D.field "wavePhase" D.float))
        (D.maybe (D.field "sampledAt" D.float))
        Field.trailDecoder


type alias Point =
    { x : Float, y : Float, depth : Float }


type alias Pose =
    { x : Float, y : Float, heading : Float, depth : Float, pitch : Float, roll : Float }


{-| Offsets along the boat's own axes: starboard, forward and down.
-}
type alias Offset =
    { side : Float, forward : Float, down : Float }


{-| A saved or photographed frame can be sampled again without retiming every
preceding wave when the weather front changes.
-}
wavePhaseAt : Float -> Sea a -> Float
wavePhaseAt time sea =
    case sea.wavePhase of
        Nothing ->
            time * sea.waveSpeed

        Just phase ->
            phase + (time - Maybe.withDefault time sea.sampledAt) * sea.waveSpeed


surfaceHeight : Float -> Float -> Float -> Sea a -> Float
surfaceHeight x y time sea =
    withWake time sea ( x, y ) (completeHeight waveHeightGeometry x y (wavePhaseAt time sea) sea.waveScale)


{-| Neighboring samples share the wave clock and the decoded wake. The
renderer evaluates the regular waves in a register frame, then applies
the same traveling packets and wake corrections as a single sounding.
-}
surfaceHeights : Float -> Sea a -> List ( Float, Float ) -> List Float
surfaceHeights time sea points =
    let
        phase : Float
        phase =
            wavePhaseAt time sea

        finish : ( Float, Float ) -> Float -> Float
        finish ( x, y ) base =
            withWake time sea ( x, y ) (withPacket x y phase sea.waveScale base)
    in
    List.map2 finish points (waveHeightsAtPhase waveHeightGeometry phase sea.waveScale points)


waveHeightsAtPhase : ( List Wave, E.Value ) -> Float -> Float -> List ( Float, Float ) -> List Float
waveHeightsAtPhase geometry phase scale points =
    List.map (\( x, y ) -> waveHeightAtPhase geometry x y phase scale) points


withWake : Float -> Sea a -> ( Float, Float ) -> Float -> Float
withWake time sea ( x, y ) base =
    case sea.wake of
        [] ->
            base

        trail ->
            base + Field.heightAt trail time x y


heightBound : Float -> Float
heightBound scale =
    scale * List.foldl (\wave sum -> sum + M.abs wave.amplitude) 0 waveComponents + Packet.amplitude scale


completeHeight : ( List Wave, E.Value ) -> Float -> Float -> Float -> Float -> Float
completeHeight geometry x y phase scale =
    withPacket x y phase scale (waveHeightAtPhase geometry x y phase scale)


withPacket : Float -> Float -> Float -> Float -> Float -> Float
withPacket x y phase scale base =
    let
        packet : Float
        packet =
            Packet.height x y phase scale
    in
    if M.isZero packet then
        base

    else
        base + packet


waveHeightAtPhase : ( List Wave, E.Value ) -> Float -> Float -> Float -> Float -> Float
waveHeightAtPhase ( waves, _ ) x y phase scale =
    scale * List.foldl (\w sum -> sum + w.amplitude * sin (x * w.kx + y * w.ky + phase * w.omega)) 0 waves


{-| Projects each centerline column's upper and lower points. Each sample
contains east, north, and clearance above the waves, in meters.
-}
centerlineCuts : Pose -> Sea a -> Float -> List ( Float, Float, Float ) -> List ( ( Float, Float, Float ), ( Float, Float, Float ) )
centerlineCuts hull sea time columns =
    let
        cuts : List ( ( Float, Float, Float ), ( Float, Float, Float ) )
        cuts =
            sampleCenterline waveHeightGeometry
                ( hull.x, hull.y, hull.depth )
                ( hull.heading, orZero hull.pitch, orZero hull.roll )
                ( wavePhaseAt time sea, sea.waveScale )
                columns
    in
    case Field.at time sea.wake of
        [] ->
            cuts

        field ->
            let
                adjust : ( Float, Float, Float ) -> ( Float, Float, Float )
                adjust ( x, y, clearance ) =
                    ( x, y, clearance - Field.height field x y )
            in
            List.map (Tuple.mapBoth adjust adjust) cuts


sampleCenterline : ( List Wave, E.Value ) -> ( Float, Float, Float ) -> ( Float, Float, Float ) -> ( Float, Float ) -> List ( Float, Float, Float ) -> List ( ( Float, Float, Float ), ( Float, Float, Float ) )
sampleCenterline geometry ( x, y, depth ) ( heading, pitch, roll ) ( phase, scale ) columns =
    let
        sample : Float -> Float -> ( Float, Float, Float )
        sample forward down =
            let
                point : Point
                point =
                    boatPoint { x = x, y = y, depth = depth, heading = heading, pitch = pitch, roll = roll }
                        { side = 0, forward = forward, down = down }

                clearance : Float
                clearance =
                    negate point.depth - waveHeightAtPhase geometry point.x point.y phase scale

                packet : Float
                packet =
                    Packet.height point.x point.y phase scale
            in
            ( point.x
            , point.y
            , if M.isZero packet then
                clearance

              else
                clearance - packet
            )
    in
    List.map (\( forward, upper, lower ) -> ( sample forward upper, sample forward lower )) columns


{-| JavaScript's `value || 0`.
-}
orZero : Float -> Float
orZero value =
    if M.truthy value then
        value

    else
        0


{-| How a hull near the surface heaves, pitches and rolls. Each wave is felt
through a 1.25-second first-order lag, so long swells carry the hull and
short crests mostly pass beneath it. Below periscope depth the sea has no
effect.
-}
surfaceMotion : { a | x : Float, y : Float, heading : Float, depth : Float, pitch : Float } -> Sea b -> Float -> Pose
surfaceMotion boat sea time =
    let
        exposure : Float
        exposure =
            F.ratio (M.max 0 boat.depth) periscopeDepth |> Maybe.map (\fraction -> M.max 0 (1 - fraction)) |> Maybe.withDefault 0

        response : Float
        response =
            exposure * exposure
    in
    if not (M.truthy response) then
        { x = boat.x, y = boat.y, heading = boat.heading, depth = boat.depth, pitch = boat.pitch, roll = 0 }

    else
        let
            hullRadius : Float
            hullRadius =
                design.hullRadius

            angle : Float
            angle =
                Mechanics.rad boat.heading

            ( heave, pitchSlope, rollSlope ) =
                hullWaveSums hullWaveGeometry boat.x boat.y angle (wavePhaseAt time sea) sea.waveSpeed sea.waveScale

            phaseAfterLag : Float
            phaseAfterLag =
                wavePhaseAt time sea - 0.82 * sea.waveSpeed

            ( groupHeave, groupPitch, groupRoll ) =
                if Packet.canReach boat.x boat.y phaseAfterLag sea.waveScale pitchArm then
                    hullSupport (\x y -> Packet.height x y phaseAfterLag sea.waveScale) boat pitchArm hullRadius

                else
                    ( 0, 0, 0 )

            ( wakeHeave, wakePitch, wakeRoll ) =
                wakeSupport (Field.at time sea.wake) boat angle hullRadius

            ( depth, pitch, roll ) =
                waveDisplacedPose boat.depth
                    boat.pitch
                    response
                    hullRadius
                    (heave + 0.48 * groupHeave + wakeHeave)
                    (pitchSlope + 0.48 * groupPitch + wakePitch)
                    (rollSlope + 0.48 * groupRoll + wakeRoll)
        in
        { x = boat.x
        , y = boat.y
        , heading = boat.heading
        , depth = depth
        , pitch = pitch
        , roll = roll
        }


{-| Sample both shoulders at the bow, amidships and aft. The outgoing bow waves
straddle the keel, so a sample only at the nose would miss their lift.
Average the six water columns, with reduced response to short waves.
-}
wakeSupport : List Field.Pulse -> { a | x : Float, y : Float } -> Float -> Float -> ( Float, Float, Float )
wakeSupport pulses boat angle beam =
    case pulses of
        [] ->
            ( 0, 0, 0 )

        _ ->
            let
                sample : Float -> Float -> Float
                sample along side =
                    Field.height pulses
                        (boat.x + along * sin angle + side * cos angle)
                        (boat.y + along * cos angle - side * sin angle)

                pair : Float -> ( Float, Float )
                pair along =
                    let
                        right : Float
                        right =
                            sample along beam

                        left : Float
                        left =
                            sample along -beam
                    in
                    ( right + left, right - left )

                ( fore, foreRoll ) =
                    pair pitchArm

                ( middle, middleRoll ) =
                    pair 0

                ( aft, aftRoll ) =
                    pair -pitchArm
            in
            ( displacement (fore + middle + aft) 12
            , displacement (fore - aft) (8 * pitchArm)
            , displacement (foreRoll + middleRoll + aftRoll) (12 * beam)
            )


{-| Five support points, at the center and the ends of the longitudinal and
transverse levers. The returned slopes use the bow and starboard axes.
-}
hullSupport : (Float -> Float -> Float) -> { a | x : Float, y : Float, heading : Float } -> Float -> Float -> ( Float, Float, Float )
hullSupport sample hull arm beam =
    let
        angle : Float
        angle =
            Mechanics.rad hull.heading

        east : Float
        east =
            sin angle

        north : Float
        north =
            cos angle

        fore : Float
        fore =
            sample (hull.x + east * arm) (hull.y + north * arm)

        aft : Float
        aft =
            sample (hull.x - east * arm) (hull.y - north * arm)

        starboard : Float
        starboard =
            sample (hull.x + north * beam) (hull.y - east * beam)

        portSide : Float
        portSide =
            sample (hull.x - north * beam) (hull.y + east * beam)
    in
    ( displacement (2 * sample hull.x hull.y + fore + aft + starboard + portSide) 6
    , displacement (fore - aft) (2 * arm)
    , displacement (starboard - portSide) (2 * beam)
    )


hullWaveSums : ( List Wave, E.Value ) -> Float -> Float -> Float -> Float -> Float -> Float -> ( Float, Float, Float )
hullWaveSums ( waves, _ ) x y angle phase speed waveScale =
    let
        east : Float
        east =
            sin angle

        north : Float
        north =
            cos angle

        hullRadius : Float
        hullRadius =
            design.hullRadius
    in
    List.foldl
        (\w ( h, p, r ) ->
            let
                at : Float
                at =
                    x * w.kx + y * w.ky + phase * w.omega

                front : Float
                front =
                    (w.kx * east + w.ky * north) * pitchArm

                side : Float
                side =
                    (w.kx * north - w.ky * east) * hullRadius

                lag : Float
                lag =
                    lagSeconds * w.omega * speed

                scale : Float
                scale =
                    displacement (w.amplitude * waveScale) (1 + lag * lag)

                s : Float
                s =
                    sin at

                c : Float
                c =
                    cos at

                height : Float
                height =
                    scale * (s - lag * c)

                slope : Float
                slope =
                    scale * (c + lag * s)
            in
            ( h + height * (1 + cos front) * 0.5
            , p + displacement (slope * sin front) pitchArm
            , r + displacement (slope * sin side) hullRadius
            )
        )
        ( 0, 0, 0 )
        waves


waveDisplacedPose : Float -> Float -> Float -> Float -> Float -> Float -> Float -> ( Float, Float, Float )
waveDisplacedPose depth pitch response hullRadius heave pitchSlope rollSlope =
    ( depth + response * (hullRadius * 0.5 - heave)
    , pitch + response * atan pitchSlope
    , response * 0.45 * atan rollSlope
    )


{-| Heading in degrees, pitch and roll in radians. Each axis returns sine
followed by cosine in the same order as the compiled Worth program.
-}
hullAxes : Float -> Float -> Float -> ( ( Float, Float ), ( Float, Float ), ( Float, Float ) )
hullAxes heading pitch roll =
    let
        angle : Float
        angle =
            Mechanics.rad heading
    in
    ( ( sin angle, cos angle ), ( sin pitch, cos pitch ), ( sin roll, cos roll ) )


{-| A point on the boat in world coordinates. Roll, pitch and heading apply
in the same order as the renderer's YXZ hull transform.
-}
boatPoint : { a | x : Float, y : Float, heading : Float, depth : Float, pitch : Float, roll : Float } -> Offset -> Point
boatPoint boat offset =
    let
        ( ( sn, cs ), ( sp, cp ), ( sr, cr ) ) =
            hullAxes boat.heading (orZero boat.pitch) (orZero boat.roll)

        right : Float
        right =
            offset.side * cr + offset.down * sr

        below : Float
        below =
            offset.down * cr - offset.side * sr

        ahead : Float
        ahead =
            offset.forward * cp + below * sp
    in
    { x = boat.x + right * cs + ahead * sn
    , y = boat.y - right * sn + ahead * cs
    , depth = boat.depth - offset.forward * sp + below * cp
    }


{-| A world point along the boat's own axes; the inverse of `boatPoint`.
-}
boatLocal : { a | x : Float, y : Float, heading : Float, depth : Float, pitch : Float, roll : Float } -> Point -> Offset
boatLocal boat at =
    let
        ( ( sn, cs ), ( sp, cp ), ( sr, cr ) ) =
            hullAxes boat.heading (orZero boat.pitch) (orZero boat.roll)

        dx : Float
        dx =
            at.x - boat.x

        dy : Float
        dy =
            at.y - boat.y

        dz : Float
        dz =
            at.depth - boat.depth

        ahead : Float
        ahead =
            dx * sn + dy * cs

        right : Float
        right =
            dx * cs - dy * sn

        below : Float
        below =
            ahead * sp + dz * cp
    in
    { side = right * cr - below * sr, forward = ahead * cp - dz * sp, down = below * cr + right * sr }


{-| A seeded value in [0, 1) for draw `n`, from 32-bit integer mixing. Seeds
and draws are wrapped to 32 bits as JavaScript's `| 0` and `Math.imul` do.
-}
hash01 : Float -> Float -> Float
hash01 seed n =
    let
        mix : Int -> Int -> Int -> Int
        mix x multiplier shift =
            M.imul (Bitwise.xor x (Bitwise.shiftRightZfBy shift x)) multiplier

        start : Int
        start =
            M.toInt32 (seed + toFloat (M.imul (M.toInt32 (n + 1)) 0x9E3779B9))

        mixed : Int
        mixed =
            mix (mix start 0x21F0AAAD 16) 0x735A2D97 15
    in
    Mechanics.randomUnit (Bitwise.shiftRightZfBy 0 (Bitwise.xor mixed (Bitwise.shiftRightZfBy 15 mixed)))
