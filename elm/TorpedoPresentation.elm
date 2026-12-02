module TorpedoPresentation exposing (decoder)

{-| Visual torpedo poses and their surface foam and underwater bubble trails.
The trail is sampled from the recorded course in both live play and replay.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.FleetVolleys as Fleet
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SaveParts as Saves
import Sim.SurfaceMotion as Motion
import SubmarineGeometry


type alias Point =
    { x : Float, y : Float, depth : Float, time : Float }


type alias Counts =
    { foam : Int, bubbles : Int }


encodeCounts : ( Int, Int ) -> E.Value
encodeCounts ( foam, bubbles ) =
    E.object [ ( "foam", E.int foam ), ( "bubbles", E.int bubbles ) ]


type alias Writer a =
    Bool -> Int -> Float -> Float -> Float -> a -> a


blades : Float
blades =
    3


launchDuration : Float
launchDuration =
    0.7


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "pose" ->
                        D.map6 pose
                            (D.field "age" D.float)
                            (D.field "pingAge" D.float)
                            (D.field "angle" D.float)
                            (D.field "elapsed" D.float)
                            (D.field "orbiting" D.bool)
                            (D.field "heading" D.float)

                    "fade" ->
                        D.map (E.float << M.max 0 << (\elapsed -> 1 - elapsed / 10)) (D.field "elapsed" D.float)

                    "volleys" ->
                        D.map2
                            (\time sources -> Fleet.activeVolleys sources |> List.filter .underwater |> E.list (fleetTorpedo time))
                            (D.field "time" D.float)
                            (D.field "state" (Fleet.shotsDecoder Saves.volley))

                    "counts" ->
                        D.map3 (\time path sea -> trace (\_ _ _ _ _ buffer -> buffer) time path sea () |> Maybe.map (Tuple.first >> encodeCounts) |> Maybe.withDefault E.null)
                            (D.field "time" D.float)
                            (D.field "path" D.value)
                            (D.field "sea" D.value)

                    "rings" ->
                        D.succeed
                            (E.list
                                (\j -> E.float (toFloat j * 2 * pi / blades))
                                [ 0, 1, 2 ]
                            )

                    _ ->
                        D.fail ("Unknown torpedo presentation " ++ kind)
            )


pose : Float -> Float -> Float -> Float -> Bool -> Float -> E.Value
pose age pingAge angle elapsed orbiting heading =
    let
        front : Float
        front =
            SubmarineGeometry.screwAngle angle 720 elapsed blades

        duration : Float
        duration =
            0.38

        pinging : Bool
        pinging =
            age >= 4 && pingAge >= 0 && pingAge < duration

        ring : E.Value
        ring =
            if pinging then
                expandRing (pingAge / duration) 1 22 0.105

            else if orbiting && age < launchDuration then
                expandRing (age / launchDuration) 1.6 1.5 0.085

            else
                E.null
    in
    E.object [ ( "front", E.float front ), ( "rear", E.float (pi / blades - front) ), ( "ring", ring ), ( "yaw", E.float -(rad heading) ) ]


expandRing : Float -> Float -> Float -> Float -> E.Value
expandRing phase start growth opacity =
    E.object
        [ ( "scale", E.float (start + growth * phase) )
        , ( "opacity", E.float (opacity * (1 - phase) ^ 1.35) )
        ]


fleetTorpedo : Float -> Fleet.Volley -> E.Value
fleetTorpedo time volley =
    let
        at : Fleet.ShotPose
        at =
            Fleet.fleetShotPose volley time

        history : Int -> List Fleet.ShotPose -> List Fleet.ShotPose
        history index prior =
            let
                seconds : Float
                seconds =
                    toFloat index / 3
            in
            if seconds < at.age then
                history (index + 1) (Fleet.fleetShotPose volley (volley.launched + seconds) :: prior)

            else
                List.reverse (at :: prior)
    in
    E.object
        [ ( "id", E.int at.id )
        , ( "x", E.float at.x )
        , ( "y", E.float at.y )
        , ( "depth", E.float at.depth )
        , ( "age", E.float at.age )
        , ( "pitch", E.float at.pitch )
        , ( "heading", E.float at.heading )
        , ( "pingAge", E.float 99 )
        , ( "path", E.list Fleet.encodeShotPose (history (max 0 (ceiling ((at.age - 10) * 3))) []) )
        ]


point : D.Decoder Point
point =
    D.map4 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float) (D.field "time" D.float)


trace : Writer a -> Float -> D.Value -> D.Value -> a -> Maybe ( ( Int, Int ), a )
trace write time path sea buffer =
    Result.map2
        (trail write time buffer)
        (D.decodeValue (D.list point) path)
        (D.decodeValue Motion.seaDecoder sea)
        |> Result.toMaybe
        |> Maybe.map (\( counts, data ) -> ( ( counts.foam, counts.bubbles ), data ))


trail : Writer a -> Float -> a -> List Point -> Motion.Sea sea -> ( Counts, a )
trail write time buffer path sea =
    let
        surface : Float -> Float -> Float
        surface x y =
            Motion.surfaceHeight x y time sea

        walk : List Point -> Maybe Point -> Counts -> a -> ( Counts, a )
        walk remaining prior counts data =
            case remaining of
                [] ->
                    ( counts, data )

                current :: rest ->
                    let
                        age : Float
                        age =
                            M.max 0 (time - current.time)
                    in
                    if age > 23 then
                        walk rest (Just current) counts data

                    else
                        let
                            level : Float
                            level =
                                surface current.x current.y

                            below : Float
                            below =
                                level + current.depth

                            ( foam, withFoam ) =
                                if below >= 0 && below <= 5 then
                                    ( counts.foam + 1, write False counts.foam current.x (level + 0.12) -current.y data )

                                else
                                    ( counts.foam, data )

                            ( bubbles, withBubbles ) =
                                if age > 12 then
                                    ( counts.bubbles, withFoam )

                                else
                                    List.foldl
                                        (bubble write surface current (Maybe.withDefault current prior) age)
                                        ( counts.bubbles, withFoam )
                                        [ 0, 1, 2 ]
                        in
                        walk rest (Just current) (Counts foam bubbles) withBubbles
    in
    walk path Nothing (Counts 0 0) buffer


bubble : Writer a -> (Float -> Float -> Float) -> Point -> Point -> Float -> Float -> ( Int, a ) -> ( Int, a )
bubble write surface current prior age i ( index, data ) =
    let
        fraction : Float
        fraction =
            i / 3

        x : Float
        x =
            current.x + (prior.x - current.x) * fraction

        y : Float
        y =
            current.y + (prior.y - current.y) * fraction

        bubbleAge : Float
        bubbleAge =
            age + (current.time - prior.time) * fraction

        depth : Float
        depth =
            current.depth + (prior.depth - current.depth) * fraction

        altitude : Float
        altitude =
            -depth + bubbleAge * (0.45 + i * 0.13)
    in
    if altitude >= surface x y then
        ( index, data )

    else
        let
            phase : Float
            phase =
                current.time * 8 + i * 2

            spread : Float
            spread =
                0.3 + bubbleAge * 0.2
        in
        ( index + 1, write True index (x + sin (phase + bubbleAge) * spread) altitude (-y + cos (phase + bubbleAge) * spread) data )
