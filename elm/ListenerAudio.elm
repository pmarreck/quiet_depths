module ListenerAudio exposing (decoder)

{-| Speaker presentation of the game's acoustic observations. The listener
geometry comes from the same module as the patrol.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Acoustics as Acoustics
import Sim.Math as M
import Sim.Sound as Sound


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "constants" ->
                        D.succeed (E.list E.float [ Acoustics.airSoundSpeed, Acoustics.waterSoundSpeed ])

                    "airWaterPath" ->
                        D.map3 (\r h d -> E.float (Acoustics.airWaterPath r h d))
                            (D.field "horizontal" D.float)
                            (D.field "height" D.float)
                            (D.field "depth" D.float)

                    "propagation" ->
                        D.map2 (\s l -> E.float (Acoustics.propagationTime s l)) (D.field "source" source) (D.field "listener" listener)

                    "pan" ->
                        D.map2 (\s l -> E.float (Acoustics.spatialPan s l)) (D.field "source" point) (D.field "listener" listener)

                    "perceived" ->
                        D.map2 (\s l -> Acoustics.perceivedSound s l |> perceived) (D.field "source" source) (D.field "listener" listener)

                    "engine" ->
                        D.map2 engine (D.field "source" engineSource) (D.field "listener" listener)

                    "aircraft" ->
                        D.map2 aircraft (D.field "source" aircraftSource) (D.field "listener" listener)

                    _ ->
                        D.fail ("Unknown listener audio " ++ kind)
            )


listener : D.Decoder Acoustics.Listener
listener =
    D.map4 Acoustics.Listener
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.maybe (D.field "depth" D.float))
        (D.maybe (D.field "heading" D.float))


type alias Point =
    { x : Float, y : Float }


point : D.Decoder Point
point =
    D.map2 Point (D.field "x" D.float) (D.field "y" D.float)


source : D.Decoder (Acoustics.Source {})
source =
    D.map6
        (\kind x y depth altitude power ->
            { kind = Maybe.withDefault Acoustics.Settling kind, x = x, y = y, depth = depth, altitude = altitude, power = power }
        )
        (D.maybe (D.field "type" Sound.kind))
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.maybe (D.field "depth" D.float))
        (D.maybe (D.field "altitude" D.float))
        (D.maybe (D.field "power" D.float))


perceived : Acoustics.Perceived -> E.Value
perceived p =
    E.object
        [ ( "distance", E.float p.distance )
        , ( "delay", E.float p.delay )
        , ( "pan", E.float p.pan )
        , ( "gain", E.float p.gain )
        , ( "cutoff", E.float p.cutoff )
        ]


type alias Engine =
    { x : Float, y : Float, depth : Float, speed : Float, kind : String, hull : Float }


engineSource : D.Decoder Engine
engineSource =
    D.map6 Engine
        (D.field "x" D.float)
        (D.field "y" D.float)
        (optionalNumber "depth")
        (optionalNumber "speed")
        (D.field "kind" D.string)
        (D.field "hull" D.float)


type alias Aircraft =
    { x : Float, y : Float, altitude : Float, speed : Float, hull : Float }


aircraftSource : D.Decoder Aircraft
aircraftSource =
    D.map5 Aircraft
        (D.field "x" D.float)
        (D.field "y" D.float)
        (optionalNumber "altitude")
        (optionalNumber "speed")
        (D.field "hull" D.float)


optionalNumber : String -> D.Decoder Float
optionalNumber key =
    D.maybe (D.field key D.float) |> D.map numberOrZero


numberOrZero : Maybe Float -> Float
numberOrZero number =
    let
        value : Float
        value =
            Maybe.withDefault 0 number
    in
    if M.truthy value then
        value

    else
        0


engine : Engine -> Acoustics.Listener -> E.Value
engine ship l =
    let
        depth : Float
        depth =
            numberOrZero l.depth

        distance : Float
        distance =
            M.hypot3 (ship.x - l.x) (ship.y - l.y) (ship.depth - depth)

        speed : Float
        speed =
            M.abs ship.speed

        under : Bool
        under =
            depth > 1

        ( base, frequency ) =
            case ship.kind of
                "merchant" ->
                    ( 0.28, 34 )

                "escort" ->
                    ( 0.34, 47 )

                "fishing" ->
                    ( 0.19, 68 )

                "tanker" ->
                    ( 0.33, 29 )

                "sailboat" ->
                    ( 0, 34 )

                "motorboat" ->
                    ( 0.15, 85 )

                "speedboat" ->
                    ( 0.22, 110 )

                "sub" ->
                    ( 0.12, 25 )

                _ ->
                    ( 0.12, 34 )

        ( scale, limit, falloff ) =
            if under then
                ( 480, 10000, 1.25 )

            else
                ( 220, 4500, 1.6 )

        gain : Float
        gain =
            if ship.hull < 0 || M.isZero ship.hull || distance > limit then
                0

            else
                base * (0.2 + speed / 9) / (1 + (distance / scale) ^ falloff)
    in
    voice distance
        (M.min 0.36 gain)
        (Acoustics.spatialPan ship l)
        (M.max 110 (1800 / (1 + distance / 1000 + depth / 180)))
        (frequency + speed * 2.2)
        (1.4 + speed * 0.28)


aircraft : Aircraft -> Acoustics.Listener -> E.Value
aircraft plane l =
    let
        depth : Float
        depth =
            M.max 0 (numberOrZero l.depth)

        under : Bool
        under =
            depth > 1

        distance : Float
        distance =
            M.hypot3 (plane.x - l.x) (plane.y - l.y) (plane.altitude + depth)

        gain : Float
        gain =
            if plane.hull < 0 || M.isZero plane.hull || distance > 6000 then
                0

            else
                0.28
                    / (1 + (distance / 500) ^ 1.5)
                    * (if under then
                        0.35 * M.exp (-depth / 90)

                       else
                        1
                      )
    in
    voice distance
        gain
        (Acoustics.spatialPan plane l)
        (if under then
            M.max 90 (700 / (1 + depth / 25))

         else
            2200
        )
        (68 + plane.speed * 0.35)
        12


voice : Float -> Float -> Float -> Float -> Float -> Float -> E.Value
voice distance gain pan cutoff frequency bladeRate =
    E.object
        [ ( "distance", E.float distance )
        , ( "gain", E.float gain )
        , ( "pan", E.float pan )
        , ( "cutoff", E.float cutoff )
        , ( "frequency", E.float frequency )
        , ( "bladeRate", E.float bladeRate )
        ]
