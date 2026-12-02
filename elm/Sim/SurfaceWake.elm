module Sim.SurfaceWake exposing (Boat, WakeSample, boatDecoder, encodeSample, recordWake, sampleDecoder, surfaceCrossing, wakeLifetime)

{-| The boat's wake: where the hull, sail and masts break the surface as it
moves, recorded once a second as a trail the renderer draws foam along.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Finite as F
import Sim.HullDesign exposing (design)
import Sim.Math as M
import Sim.Periscope exposing (scopeExtension, scopeEyeHeight)
import Sim.SaveCodec exposing (andMap)
import Sim.SurfaceMotion as Motion exposing (Sea, boatPoint, surfaceHeight)


type alias WakeSample =
    { x : Float, y : Float, heading : Float, time : Float, width : Float, strength : Float }


sampleDecoder : D.Decoder WakeSample
sampleDecoder =
    D.map6 WakeSample (D.field "x" D.float) (D.field "y" D.float) (D.field "heading" D.float) (D.field "time" D.float) (D.field "width" D.float) (D.field "strength" D.float)


encodeSample : WakeSample -> E.Value
encodeSample w =
    E.object [ ( "x", E.float w.x ), ( "y", E.float w.y ), ( "heading", E.float w.heading ), ( "time", E.float w.time ), ( "width", E.float w.width ), ( "strength", E.float w.strength ) ]


{-| Seconds a crossing stays in the trail.
-}
wakeLifetime : Float
wakeLifetime =
    26


type alias Column =
    { forward : Float, top : Float, base : Float, beam : Float }


{-| The leading crossing found so far, and how much of the boat is out.
-}
type alias Crossing =
    { leading : Maybe { along : Float, x : Float, y : Float }, exposure : Float }


{-| One station cut through the hull: its upper and lower points and their
clearance above the water.
-}
type alias Cut =
    { upper : Motion.Point, lower : Motion.Point, high : Float, low : Float }


hullProfile : List Column
hullProfile =
    List.map (\st -> { forward = negate st.z, top = st.radius, base = negate st.radius, beam = st.radius }) design.stations


{-| Cross sections of the capsule the exterior model uses for the sail.
-}
sailProfile : List Column
sailProfile =
    List.map
        (\i ->
            let
                angle : Float
                angle =
                    toFloat i * pi * 0.125

                cap : Float
                cap =
                    design.sailRadius * sin angle

                center : Float
                center =
                    design.bridgeRoof - design.sailRadius - design.sailBarrel * 0.5
            in
            { forward = negate design.bridgeZ + design.sailRadius * design.sailStretch * cos angle
            , top = center + design.sailBarrel * 0.5 + cap
            , base = center - design.sailBarrel * 0.5 - cap
            , beam = design.sailRadius
            }
        )
        (List.range 0 8)


type alias Boat a c =
    { a
        | x : Float
        , y : Float
        , heading : Float
        , depth : Float
        , pitch : Float
        , speed : Float
        , scope : Bool
        , scopeTravel : Maybe Float
        , systems : { c | periscope : Float }
        , time : Float
    }


boatDecoder : D.Decoder (Boat {} {})
boatDecoder =
    D.succeed (\x y heading depth pitch speed scope scopeTravel periscope time -> { x = x, y = y, heading = heading, depth = depth, pitch = pitch, speed = speed, scope = scope, scopeTravel = scopeTravel, systems = { periscope = periscope }, time = time })
        |> andMap (D.field "x" D.float)
        |> andMap (D.field "y" D.float)
        |> andMap (D.field "heading" D.float)
        |> andMap (D.field "depth" D.float)
        |> andMap (D.field "pitch" D.float)
        |> andMap (D.field "speed" D.float)
        |> andMap (D.field "scope" D.bool)
        |> andMap (D.maybe (D.field "scopeTravel" D.float))
        |> andMap (D.maybe (D.at [ "systems", "periscope" ] D.float) |> D.map (Maybe.withDefault 100))
        |> andMap (D.field "time" D.float)


ratio : Float -> Float -> Maybe Float
ratio numerator denominator =
    case F.divisor denominator of
        Just checked ->
            case F.divide numerator checked of
                F.Within result ->
                    Just (F.value result)

                _ ->
                    Nothing

        Nothing ->
            Nothing


{-| Where the moving boat's leading edge meets the surface, how wide its wake
spreads and how strong it is, or nothing when it is too deep or too slow.
-}
surfaceCrossing : Boat a c -> Sea b -> Maybe WakeSample
surfaceCrossing s sea =
    let
        speed : Float
        speed =
            M.abs s.speed
    in
    if s.depth > 23 || speed < 0.1 then
        Nothing

    else
        ratio (s.heading * pi) 180
            |> Maybe.andThen (surfaceCrossingAt s sea speed)


surfaceCrossingAt : Boat a c -> Sea b -> Float -> Float -> Maybe WakeSample
surfaceCrossingAt s sea speed angle =
    let
        hull : Motion.Pose
        hull =
            Motion.surfaceMotion s sea s.time

        sign : Float
        sign =
            M.sign s.speed

        east : Float
        east =
            sign * sin angle

        north : Float
        north =
            sign * cos angle

        clearance : Motion.Point -> Float
        clearance p =
            negate p.depth - surfaceHeight p.x p.y s.time sea

        consider : Motion.Point -> Motion.Point -> Float -> Crossing -> Crossing
        consider a b f found =
            let
                px : Float
                px =
                    a.x + (b.x - a.x) * f

                py : Float
                py =
                    a.y + (b.y - a.y) * f

                along : Float
                along =
                    (px - s.x) * east + (py - s.y) * north
            in
            if not (isNaN along || isInfinite along) && Maybe.withDefault True (Maybe.map (\leading -> leading.along < along) found.leading) then
                { found | leading = Just { along = along, x = px, y = py } }

            else
                found

        intersection : Motion.Point -> Motion.Point -> Float -> Float -> Crossing -> Crossing
        intersection a b high low found =
            case ratio high (high - low) of
                Just fraction ->
                    consider a b fraction found

                Nothing ->
                    found

        section : Column -> Crossing -> ( Cut, Crossing )
        section col found =
            let
                upper : Motion.Point
                upper =
                    boatPoint hull { side = 0, forward = col.forward, down = negate col.top }

                lower : Motion.Point
                lower =
                    boatPoint hull { side = 0, forward = col.forward, down = negate col.base }

                high : Float
                high =
                    clearance upper

                low : Float
                low =
                    clearance lower
            in
            ( { upper = upper, lower = lower, high = high, low = low }
            , if high >= 0 && low <= 0 then
                let
                    met : Crossing
                    met =
                        if high == low then
                            consider upper lower 0 found

                        else
                            intersection upper lower high low found
                in
                { met | exposure = M.max met.exposure (M.min high col.beam) }

              else
                found
            )

        only : Column -> Crossing -> Crossing
        only col found =
            Tuple.second (section col found)

        -- The leading intersection usually falls between two model
        -- stations; a pitched-up bow can meet the water along its underside.
        profile : List Column -> Crossing -> Crossing
        profile columns found =
            case columns of
                [] ->
                    found

                first :: rest ->
                    List.foldl
                        (\col ( a, acc ) ->
                            let
                                ( b, cut ) =
                                    section col acc

                                withTop : Crossing
                                withTop =
                                    if (a.high > 0) /= (b.high > 0) then
                                        intersection a.upper b.upper a.high b.high cut

                                    else
                                        cut

                                withBottom : Crossing
                                withBottom =
                                    if (a.low > 0) /= (b.low > 0) then
                                        intersection a.lower b.lower a.low b.low withTop

                                    else
                                        withTop
                            in
                            ( b, withBottom )
                        )
                        (section first found)
                        rest
                        |> Tuple.second

        scope : Crossing -> Crossing
        scope found =
            if scopeExtension s > 0 && not (M.isZero s.systems.periscope) then
                only { forward = negate design.scopeZ, top = scopeEyeHeight s, base = scopeEyeHeight s - 6, beam = 0.16 } found

            else
                found

        crossing : Crossing
        crossing =
            { leading = Nothing, exposure = 0 }
                |> profile hullProfile
                |> profile sailProfile
                -- Upper rudder, when backing down; deck mount; bridge; fixed snorkel; aerial.
                |> only { forward = -29.6, top = 4.3, base = 0.8, beam = 0.13 }
                |> only { forward = 16.7, top = 5.95, base = 5.15, beam = 0.7 }
                |> only { forward = negate design.bridgeZ, top = design.bridgeRoof + 0.97, base = design.bridgeRoof, beam = 0.55 }
                |> only { forward = 2.6, top = 15, base = 11, beam = 0.09 }
                |> only { forward = 1.6, top = 13.5, base = 10.5, beam = 0.06 }
                |> scope
    in
    if not (M.truthy crossing.exposure) then
        Nothing

    else
        Maybe.map3
            (\point exposed speedFraction ->
                { x = point.x
                , y = point.y
                , time = s.time
                , heading =
                    M.remainder
                        (s.heading
                            + (if sign < 0 then
                                180

                               else
                                0
                              )
                        )
                        360
                , width = speed * 0.514444 * (0.22 + 0.2 * exposed)
                , strength = M.min 1 speedFraction * exposed
                }
            )
            crossing.leading
            (ratio crossing.exposure design.hullRadius
                |> Maybe.andThen F.nonNegative
                |> Maybe.map (F.squareRoot >> F.value)
            )
            (ratio speed 10)


{-| Drops crossings older than the lifetime and adds one a second while the
boat breaks the surface.
-}
recordWake : Boat a c -> Sea b -> List WakeSample -> List WakeSample
recordWake s sea wake =
    let
        trimmed : List WakeSample
        trimmed =
            case wake of
                first :: _ ->
                    if wakeLifetime < s.time - first.time then
                        List.filter (\p -> s.time - p.time <= wakeLifetime) wake

                    else
                        wake

                [] ->
                    wake

        recent : Bool
        recent =
            case List.reverse trimmed of
                last :: _ ->
                    s.time - last.time < 1

                [] ->
                    False
    in
    if recent then
        trimmed

    else
        case surfaceCrossing s sea of
            Just sample ->
                trimmed ++ [ sample ]

            Nothing ->
                trimmed
