module Sim.WakeField exposing (Crossing, Pulse, at, capacity, decoder, encode, height, heightAt, lifetime, spread, trailDecoder)

{-| A crossing releases two traveling crests. Its waterline exposure and
lateral speed set the initial velocity head. Keep their origins in world
space so turning, stopping or diving cannot drag old waves along.

The simulation owns the displacement. The renderer receives these same
coefficients for its vertices, with analytic derivatives for shading.

-}

import Json.Decode as D
import Json.Encode as E
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SaveCodec exposing (optional)


type alias Crossing =
    { x : Float, y : Float, heading : Float, time : Float, width : Float, strength : Float }


decoder : D.Decoder Crossing
decoder =
    D.map6 Crossing (D.field "x" D.float) (D.field "y" D.float) (D.field "heading" D.float) (D.field "time" D.float) (D.field "width" D.float) (D.field "strength" D.float)


trailDecoder : D.Decoder (List Crossing)
trailDecoder =
    D.map (Maybe.withDefault []) (optional "wake" (D.list decoder))


lifetime : Float
lifetime =
    26


capacity : Int
capacity =
    -- One crossing per second, including both endpoints.
    ceiling lifetime + 1


type alias Pulse =
    { x : Float, y : Float, radius : Float, amplitude : Float, east : Float, north : Float, across : Float, along : Float }


spread : Crossing -> Float -> Float
spread crossing age =
    let
        distance : Float
        distance =
            crossing.width * age
    in
    F.nonNegative (negate (M.expm1 (negate distance)))
        |> Maybe.map (\growth -> distance + 3.8 * crossing.strength * F.value (F.squareRoot growth))
        |> Maybe.withDefault 0


pulse : Float -> Crossing -> Maybe Pulse
pulse now source =
    let
        age : Float
        age =
            now - source.time
    in
    if age <= 0 || lifetime <= age || source.width <= 0 || source.strength <= 0 then
        Nothing

    else
        let
            radius : Float
            radius =
                spread source age

            head : Maybe Float
            head =
                F.ratio (source.strength * source.width * source.width) 19.62 |> Maybe.map (M.min 0.55)

            envelope : Maybe Float
            envelope =
                Maybe.map2 Tuple.pair (F.ratio age lifetime) (F.nonNegative (1 + 0.06 * radius))
                    |> Maybe.andThen
                        (\( elapsed, growth ) ->
                            let
                                rise : Float
                                rise =
                                    M.min 1 age
                            in
                            F.ratio (rise * rise * (3 - 2 * rise) * squared (1 - elapsed)) (F.value (F.squareRoot growth))
                        )

            makePulse : Float -> Float -> Float -> Float -> Pulse
            makePulse peak weight across along =
                let
                    angle : Float
                    angle =
                        rad source.heading
                in
                Pulse source.x source.y radius (peak * weight) (cos angle) (negate (sin angle)) across along
        in
        Maybe.map4 makePulse
            head
            envelope
            (F.ratio 1 (1.6 + 0.85 * source.width + 0.1 * age))
            (F.ratio 1 (4 + 2 * source.width))


squared : Float -> Float
squared n =
    n * n


at : Float -> List Crossing -> List Pulse
at time trail =
    List.reverse trail |> List.take capacity |> List.filterMap (pulse time)


{-| Each crest displaces its own volume into two shoulders. On [-1,1]
this is the derivative of u(1-u²)³, so the integral vanishes. Value and
slope vanish at the edges too.
-}
profile : Float -> Float
profile u =
    let
        square : Float
        square =
            u * u
    in
    if square >= 1 then
        0

    else
        squared (1 - square) * (1 - 7 * square)


height : List Pulse -> Float -> Float -> Float
height pulses x y =
    let
        add : Pulse -> Float -> Float
        add p sum =
            let
                dx : Float
                dx =
                    x - p.x

                dy : Float
                dy =
                    y - p.y

                forward : Float
                forward =
                    dy * p.east - dx * p.north

                v : Float
                v =
                    forward * p.along
            in
            if M.abs v >= 1 then
                sum

            else
                let
                    u : Float
                    u =
                        dx * p.east + dy * p.north

                    -- Aim both arms along the deep-water Kelvin wedge
                    -- (tan 19.47 degrees), joining successive bow crossings.
                    radius : Float
                    radius =
                        p.radius - 0.3535533905932738 * forward
                in
                sum + p.amplitude * squared (1 - v * v) * (profile ((u - radius) * p.across) + profile ((u + radius) * p.across))
    in
    M.clamp -1 1 (List.foldl add 0 pulses)


{-| Distant traffic samples the sea many times a tick. Cull sources outside
the support before computing their angles and propagation.
-}
heightAt : List Crossing -> Float -> Float -> Float -> Float
heightAt wake time x y =
    let
        nearby : Crossing -> Bool
        nearby s =
            let
                bound : Float
                bound =
                    s.width * (lifetime + 4) + 18
            in
            M.abs (s.x - x) <= bound && M.abs (s.y - y) <= bound
    in
    height (at time (List.filter nearby wake)) x y


encode : List Pulse -> E.Value
encode pulses =
    E.object
        [ ( "sources", E.list E.float (List.concatMap (\p -> [ p.x, p.y, p.radius, p.amplitude ]) pulses) )
        , ( "axes", E.list E.float (List.concatMap (\p -> [ p.east, p.north, p.across, p.along ]) pulses) )
        ]
