module Sim.HullGeometry exposing (Body, Contact, hullContact, is, keelLimit, orZero, pushOffShoal, weight)

{-| The shapes hulls collide as: rounded hulls and a separate sail, where two
meet deepest, how readily each gives way, the seabed under a keel, and the
nudge off a shoal. Part of the TypeScript's hull-contacts.ts.
-}

import Sim.Carrier exposing (carrierSize)
import Sim.Coast as Coast exposing (Coastline)
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.SurfaceMotion exposing (Offset, Point, boatPoint)
import Sim.Vessel as Vessel


{-| Anything with a hull: kinds are the TypeScript's strings, `Nothing` for
the player's boat, so each rule reads as the original does.
-}
type alias Body =
    { x : Float
    , y : Float
    , depth : Maybe Float
    , heading : Float
    , pitch : Maybe Float
    , roll : Maybe Float
    , speed : Float
    , verticalSpeed : Maybe Float
    , kind : Maybe String
    , id : Maybe String
    , name : Maybe String
    , hull : Maybe Float
    , military : Maybe Bool
    , fixedWreck : Bool
    , directHits : Maybe Float
    }


type alias Contact =
    { point : Point, nx : Float, ny : Float, nd : Float, overlap : Float, lateralGap : Float }


type alias Part =
    { a : Point, b : Point, r : Float }


pointOn : Body -> Offset -> Point
pointOn body =
    boatPoint { x = body.x, y = body.y, heading = body.heading, depth = Maybe.withDefault 0 body.depth, pitch = orZero body.pitch, roll = orZero body.roll }


along : Float -> Offset
along forward =
    { side = 0, forward = forward, down = 0 }


is : String -> Body -> Bool
is kind body =
    body.kind == Just kind


civilianHull : Body -> Maybe Vessel.CivilianSize
civilianHull body =
    case Maybe.andThen Vessel.fromName body.kind of
        Just (Vessel.Surface (Vessel.Civilian kind)) ->
            Just (Vessel.civilianSize kind)

        _ ->
            Nothing


{-| Rounded hulls and a separate sail, in the visible boat's coordinates.
-}
hullParts : Body -> List Part
hullParts body =
    let
        pose : Body
        pose =
            { body | depth = Just (Maybe.withDefault 3 body.depth) }

        part : Offset -> Offset -> Float -> Part
        part a b r =
            { a = pointOn pose a, b = pointOn pose b, r = r }
    in
    if is "carrier" body then
        let
            end : Float
            end =
                carrierSize.halfLength - carrierSize.halfBeam
        in
        [ part (along (negate end)) (along end) carrierSize.halfBeam ]

    else
        let
            sub : Bool
            sub =
                is "sub" body || is "wreck" body || body.kind == Nothing
        in
        if sub then
            [ part (along -27.5) (along 27.5) 5, part { side = 0, forward = 5, down = -4 } { side = 0, forward = 5, down = -11 } 2.1 ]

        else
            case civilianHull body of
                Just hull ->
                    let
                        end : Float
                        end =
                            hull.halfLength - hull.halfBeam
                    in
                    [ part (along (negate end)) (along end) hull.halfBeam ]

                Nothing ->
                    let
                        size : Float
                        size =
                            if is "fishing" body || is "surface" body then
                                0.38

                            else if is "escort" body then
                                0.78

                            else
                                1
                    in
                    [ part (along (-52 * size)) (along (52 * size)) (12 * size) ]


type alias V3 =
    { x : Float, y : Float, z : Float }


vector : Point -> Point -> V3
vector a b =
    { x = a.x - b.x, y = a.y - b.y, z = a.depth - b.depth }


dot : V3 -> V3 -> Float
dot a b =
    a.x * b.x + a.y * b.y + a.z * b.z


quotient : F.NonZero -> Float -> Maybe Float
quotient denominator numerator =
    case F.divide numerator denominator of
        F.Within value ->
            Just (F.value value)

        _ ->
            Nothing


ratio : Float -> Float -> Maybe Float
ratio numerator denominator =
    F.divisor denominator |> Maybe.andThen (\checked -> quotient checked numerator)


{-| The closest segment parameters, clamped to the two hull parts. Parallel
parts use the first endpoint to seed the projection.
-}
closestParameters : V3 -> V3 -> V3 -> Maybe ( Float, Float )
closestParameters u v w =
    let
        uu : Float
        uu =
            dot u u

        vv : Float
        vv =
            dot v v

        uv : Float
        uv =
            dot u v

        uw : Float
        uw =
            dot u w

        vw : Float
        vw =
            dot v w

        det : Float
        det =
            uu * vv - uv * uv

        start : Maybe Float
        start =
            if det > 1.0e-8 then
                ratio (uv * vw - vv * uw) det |> Maybe.map (M.clamp 0 1)

            else
                Just 0
    in
    start
        |> Maybe.andThen (\t0 -> ratio (uv * t0 + vw) vv)
        |> Maybe.map (M.clamp 0 1)
        |> Maybe.andThen
            (\k ->
                ratio (uv * k - uw) uu
                    |> Maybe.map (\t -> ( M.clamp 0 1 t, k ))
            )


unitDirection : Float -> V3 -> Maybe V3
unitDirection distance delta =
    if M.isZero distance then
        Just { x = 0, y = 0, z = 0 }

    else
        F.divisor distance
            |> Maybe.andThen
                (\checked ->
                    Maybe.map3 V3
                        (quotient checked delta.x)
                        (quotient checked delta.y)
                        (quotient checked delta.z)
                )


contactAt : Float -> Float -> Float -> Point -> V3 -> Maybe Contact
contactAt radius reach heading center delta =
    let
        distance : Float
        distance =
            M.hypot3 delta.x delta.y delta.z

        overlap : Float
        overlap =
            reach - distance
    in
    if overlap <= 0 then
        Nothing

    else
        Maybe.map2
            (\normal lateral ->
                let
                    direction : V3
                    direction =
                        if distance > 1.0e-4 then
                            normal

                        else
                            { x = cos (Mechanics.rad heading), y = negate (sin (Mechanics.rad heading)), z = 0 }
                in
                { point = { x = center.x - normal.x * radius, y = center.y - normal.y * radius, depth = center.depth - normal.z * radius }
                , nx = direction.x
                , ny = direction.y
                , nd = direction.z
                , overlap = overlap
                , lateralGap = F.value (F.squareRoot lateral) - M.hypot2 delta.x delta.y
                }
            )
            (unitDirection distance delta)
            (F.nonNegative (M.max 0 (reach * reach - delta.z * delta.z)))


closestContact : Part -> Part -> Float -> Maybe Contact
closestContact a b heading =
    let
        u : V3
        u =
            vector a.b a.a

        v : V3
        v =
            vector b.b b.a

        w : V3
        w =
            vector a.a b.a
    in
    closestParameters u v w
        |> Maybe.andThen
            (\( t, k ) ->
                contactAt a.r
                    (a.r + b.r)
                    heading
                    { x = a.a.x + t * u.x, y = a.a.y + t * u.y, depth = a.a.depth + t * u.z }
                    { x = w.x + t * u.x - k * v.x, y = w.y + t * u.y - k * v.y, z = w.z + t * u.z - k * v.z }
            )


{-| The deepest meeting of two hulls, if they touch.
-}
hullContact : Body -> Body -> Maybe Contact
hullContact a b =
    let
        reach : Float
        reach =
            if is "carrier" a || is "carrier" b then
                225

            else
                145

        deepest : Maybe Contact -> Maybe Contact -> Maybe Contact
        deepest hit found =
            case ( hit, found ) of
                ( Just h, Just f ) ->
                    if f.overlap < h.overlap then
                        hit

                    else
                        found

                ( Just _, Nothing ) ->
                    hit

                _ ->
                    found
    in
    if reach < Mechanics.distance a b || M.abs (Maybe.withDefault 3 a.depth - Maybe.withDefault 3 b.depth) > 32 then
        Nothing

    else
        List.foldl (\part found -> List.foldl (\second f -> deepest (closestContact part second a.heading) f) found (hullParts b)) Nothing (hullParts a)


{-| How readily a hull gives way; a fixed wreck or a submerged site does not.
-}
weight : Body -> Bool -> Float
weight body isSite =
    if body.fixedWreck || isSite && not (is "surface" body) then
        0

    else if is "carrier" body then
        0.15

    else if is "merchant" body || is "tanker" body then
        0.28

    else if is "escort" body then
        0.55

    else if List.any (\kind -> is kind body) [ "fishing", "surface", "sailboat", "motorboat", "speedboat" ] then
        1.6

    else
        1


{-| The seabed under a hull's bow, middle and stern, less its draft.
-}
keelLimit : Body -> Maybe Coastline -> Float
keelLimit body chart =
    let
        sub : Bool
        sub =
            body.kind == Nothing || is "sub" body

        scale : Float
        scale =
            if is "fishing" body then
                0.38

            else if is "escort" body then
                0.78

            else
                1

        civilian : Maybe Vessel.CivilianSize
        civilian =
            civilianHull body

        half : Float
        half =
            if is "carrier" body then
                carrierSize.halfLength

            else if sub then
                27.5

            else
                Maybe.withDefault (52 * scale) (Maybe.map .halfLength civilian)

        draft : Float
        draft =
            if sub then
                5

            else
                Maybe.withDefault (5 * scale) (Maybe.map .draft civilian)

        floorAt : Float -> Float
        floorAt forward =
            let
                pose : Point
                pose =
                    pointOn body (along forward)
            in
            Coast.chartDepth chart pose.x pose.y - draft + forward * sin (orZero body.pitch)
    in
    M.min (M.min (floorAt (negate half)) (floorAt 0)) (floorAt half)


orZero : Maybe Float -> Float
orZero n =
    case n of
        Just v ->
            if M.truthy v then
                v

            else
                0

        Nothing ->
            0


{-| Nudges a grounded hull down the seabed's slope, at most 30 m.
-}
pushOffShoal : { b | x : Float, y : Float } -> Float -> Maybe Coastline -> { b | x : Float, y : Float }
pushOffShoal body overlap chart =
    let
        bottom : Float -> Float -> Float
        bottom x y =
            Coast.chartDepth chart x y

        dx : Float
        dx =
            (bottom (body.x + 1) body.y - bottom (body.x - 1) body.y) * 0.5

        dy : Float
        dy =
            (bottom body.x (body.y + 1) - bottom body.x (body.y - 1)) * 0.5

        slope : Float
        slope =
            dx * dx + dy * dy
    in
    if slope < 1.0e-8 then
        body

    else
        let
            scale : Maybe Float
            scale =
                Maybe.map2 M.min
                    (ratio (overlap + 0.01) slope)
                    (F.nonNegative slope
                        |> Maybe.andThen (\checked -> ratio 30 (F.value (F.squareRoot checked)))
                    )
        in
        case scale of
            Just amount ->
                { body | x = body.x + dx * amount, y = body.y + dy * amount }

            Nothing ->
                body
