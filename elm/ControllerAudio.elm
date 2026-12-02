module ControllerAudio exposing (decoder)

{-| Control tones and continuous sound levels. Audio nodes and their clocks
belong to the browser adapter.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "tone" ->
                        D.map3 tone (D.field "type" D.string) (D.field "time" D.float) (D.field "quiet" D.bool)

                    "impulse" ->
                        D.map impulse (D.field "type" D.string)

                    "ownFrequency" ->
                        D.map (ownFrequency >> E.float) (D.field "speed" D.float)

                    "ambient" ->
                        D.map2 ambient
                            (D.field "weather" weather)
                            (D.field "power" power)

                    "activity" ->
                        D.map8 activity
                            (D.field "on" D.bool)
                            (D.field "paused" D.bool)
                            (D.field "modal" D.bool)
                            (D.field "underWay" D.bool)
                            (D.field "time" D.float)
                            (D.field "tailUntil" D.float)
                            (D.field "interior" D.bool)
                            (D.field "blackout" D.bool)

                    "alarm" ->
                        D.map5 (\blackout critical pressure repairs threats -> E.bool (not blackout && (critical || pressure > 0 || repairs || threats > 0)))
                            (D.field "blackout" D.bool)
                            (D.field "critical" D.bool)
                            (D.field "pressure" D.float)
                            (D.field "repairs" D.bool)
                            (D.field "threats" D.int)

                    _ ->
                        D.fail ("Unknown controller sound " ++ kind)
            )


tone : String -> Float -> Bool -> E.Value
tone kind time quiet =
    if kind == "caution" then
        let
            volume : Float
            volume =
                if quiet then
                    0.025

                else
                    0.1
        in
        envelope E.null
            [ point "set" 480 time, point "set" 350 (time + 0.16) ]
            [ point "set" 0.001 time, point "linear" volume (time + 0.02), point "exponential" 0.001 (time + 0.41) ]
            (E.float time)
            (time + 0.42)

    else
        let
            voice : { wave : String, start : Float, finish : Float, volume : Float, decay : Float }
            voice =
                case kind of
                    "ping" ->
                        { wave = "sine", start = 1240, finish = 970, volume = 0.15, decay = 2 }

                    "photo" ->
                        { wave = "sine", start = 620, finish = 200, volume = 0.15, decay = 1 }

                    "damage" ->
                        { wave = "sawtooth", start = 55, finish = 22, volume = 0.23, decay = 1 }

                    "fire" ->
                        { wave = "sine", start = 95, finish = 200, volume = 0.15, decay = 1 }

                    _ ->
                        { wave = "sine", start = 440, finish = 200, volume = 0.15, decay = 1 }
        in
        envelope (E.string voice.wave)
            [ point "set" voice.start time, point "exponential" voice.finish (time + 1) ]
            [ point "set" voice.volume time, point "exponential" 0.001 (time + voice.decay) ]
            E.null
            (time + 2.1)


point : String -> Float -> Float -> E.Value
point operation value time =
    E.object [ ( "kind", E.string operation ), ( "value", E.float value ), ( "time", E.float time ) ]


envelope : E.Value -> List E.Value -> List E.Value -> E.Value -> Float -> E.Value
envelope wave pitch gain start stop =
    E.object
        [ ( "wave", wave )
        , ( "pitch", E.list identity pitch )
        , ( "gain", E.list identity gain )
        , ( "start", start )
        , ( "stop", E.float stop )
        ]


impulse : String -> E.Value
impulse kind =
    let
        ( length, loss ) =
            case kind of
                "launch" ->
                    ( 0.55, False )

                "splashdown" ->
                    ( 0.8, False )

                "creak" ->
                    ( 2.8, False )

                "implosion" ->
                    ( 8, True )

                "collapse" ->
                    ( 8, True )

                "thunder" ->
                    ( 4.8, False )

                "gunfire" ->
                    ( 0.24, False )

                "seeker" ->
                    ( 0.7, False )

                "sweep" ->
                    ( 0.7, False )

                _ ->
                    ( 3, False )
    in
    E.object [ ( "duration", E.float length ), ( "loss", E.bool loss ) ]


ownFrequency : Float -> Float
ownFrequency speed =
    31 + M.abs speed * 2


activity : Bool -> Bool -> Bool -> Bool -> Float -> Float -> Bool -> Bool -> E.Value
activity soundOn paused modal underWay time tailUntil interior blackout =
    let
        audible : Bool
        audible =
            soundOn && not paused && not modal

        running : Bool
        running =
            audible && underWay

        trailing : Bool
        trailing =
            soundOn && not paused && not underWay && time < tailUntil
    in
    E.object
        [ ( "running", E.bool running )
        , ( "inside", E.bool (running && interior && not blackout) )
        , ( "master", E.float (when (running || trailing) 0.55) )
        ]


type alias Weather =
    { wind : Float, waves : Float, rain : Float, seaCutoff : Float, sea : Float, rainMix : Float }


weather : D.Decoder Weather
weather =
    D.map6 Weather
        (D.field "wind" D.float)
        (D.field "waves" D.float)
        (D.field "rain" D.float)
        (D.field "seaCutoff" D.float)
        (D.field "sea" D.float)
        (D.field "rainMix" D.float)


type alias Power =
    { running : Bool, blackout : Bool, engine : String, speed : Float, drive : Float, generator : Float }


power : D.Decoder Power
power =
    D.map6 Power
        (D.field "running" D.bool)
        (D.field "blackout" D.bool)
        (D.field "engine" D.string)
        (D.field "speed" D.float)
        (D.field "drive" D.float)
        (D.field "generator" D.float)


ambient : Weather -> Power -> E.Value
ambient environment plant =
    E.object
        [ ( "seaCutoff", E.float ((120 + environment.wind * 6) * environment.seaCutoff) )
        , ( "sea", E.float (when plant.running ((0.03 + environment.waves * 0.035) * environment.sea)) )
        , ( "rain", E.float (when (plant.running && not plant.blackout) (environment.rain * environment.rainMix)) )
        , ( "motorFrequency", E.float (ownFrequency plant.speed) )
        , ( "motor", E.float (motor plant) )
        ]


motor : Power -> Float
motor plant =
    if plant.running && not plant.blackout && (plant.drive > 0 || plant.generator > 0) then
        if plant.engine == "diesel" then
            0.1 * plant.generator

        else
            0.03 * plant.drive

    else
        0


when : Bool -> Float -> Float
when enabled value =
    if enabled then
        value

    else
        0
