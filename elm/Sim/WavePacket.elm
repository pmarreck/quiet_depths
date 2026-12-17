module Sim.WavePacket exposing (amplitude, canReach, height, shader)

{-| A sparse, traveling group of unusually large waves. The envelope travels
west more slowly than the individual crests. Both sides of the carrier count,
so a vessel can fall into a deep trough as well as climb a high crest.
-}

import Sim.Finite as F
import Sim.Math as M
import Sim.Text as Text


maximumHeight : Float
maximumHeight =
    4.4


windThreshold : Float
windThreshold =
    1.8


amplitude : Float -> Float
amplitude scale =
    maximumHeight * (F.ratio (scale - windThreshold) 1.4 |> Maybe.map (M.clamp 0 1) |> Maybe.withDefault 0)


type alias Parameters =
    { speed : Float, spacing : Float, length : Float, offset : Float, spacingAcross : Float, width : Float, offsetAcross : Float, waveNumber : Float, frequency : Float }


parameters : Parameters
parameters =
    { speed = 4.4, spacing = 2480, length = 104, offset = 700, spacingAcross = 1840, width = 154, offsetAcross = 420, waveNumber = 0.125, frequency = 0.55 }


centered : Float -> Float -> Float
centered spacing position =
    F.ratio position spacing |> Maybe.map (\cycles -> position - spacing * toFloat (floor (cycles + 0.5))) |> Maybe.withDefault position


taper : Float -> Float -> Float
taper radius distance =
    let
        t : Float
        t =
            F.ratio (M.abs distance) radius |> Maybe.map (\fraction -> M.max 0 (1 - fraction)) |> Maybe.withDefault 0
    in
    t * t * (3 - 2 * t)


canReach : Float -> Float -> Float -> Float -> Float -> Bool
canReach x north phase scale reach =
    let
        p : Parameters
        p =
            parameters
    in
    windThreshold
        < scale
        && M.abs (centered p.spacing (x + phase * p.speed - p.offset))
        < p.length
        + reach
        && M.abs (centered p.spacingAcross (north - p.offsetAcross))
        < p.width
        + reach


height : Float -> Float -> Float -> Float -> Float
height x north phase scale =
    if scale <= windThreshold then
        0

    else
        let
            p : Parameters
            p =
                parameters

            along : Float
            along =
                centered p.spacing (x + phase * p.speed - p.offset)

            across : Float
            across =
                centered p.spacingAcross (north - p.offsetAcross)
        in
        if p.length <= M.abs along || p.width <= M.abs across then
            0

        else
            amplitude scale
                * taper p.length along
                * taper p.width across
                * sin (along * p.waveNumber + phase * p.frequency)


{-| Height and the two horizontal derivatives, from the same constants as
the CPU field. The envelope and its slopes go to zero before any wrap seam.
-}
shader : String
shader =
    let
        n : Float -> String
        n =
            Text.toFixed 3

        p : Parameters
        p =
            parameters
    in
    "vec2 packetTaper(float p,float radius){float t=max(0.,1.-abs(p)/radius);return vec2(t*t*(3.-2.*t),-sign(p)*6.*t*(1.-t)/radius);}"
        ++ "vec3 wavePacket(vec2 pos,float clock){if(waveScale<="
        ++ n windThreshold
        ++ ")return vec3(0.);"
        ++ "vec2 spacing=vec2("
        ++ n p.spacing
        ++ ","
        ++ n p.spacingAcross
        ++ ");vec2 p=pos+vec2(clock*"
        ++ n p.speed
        ++ "-"
        ++ n p.offset
        ++ ",-"
        ++ n p.offsetAcross
        ++ ");p-=spacing*floor(p/spacing+.5);"
        ++ "vec2 radii=vec2("
        ++ n p.length
        ++ ","
        ++ n p.width
        ++ ");if(any(greaterThanEqual(abs(p),radii)))return vec3(0.);"
        ++ "vec2 a=packetTaper(p.x,radii.x),b=packetTaper(p.y,radii.y);"
        ++ "float k="
        ++ n p.waveNumber
        ++ ",phase=p.x*k+clock*"
        ++ n p.frequency
        ++ ",h=sin(phase);return "
        ++ n maximumHeight
        ++ "*clamp((waveScale-"
        ++ n windThreshold
        ++ ")/1.4,0.,1.)*vec3(a.x*b.x*h,b.x*(a.y*h+a.x*k*cos(phase)),a.x*b.y*h);}"
