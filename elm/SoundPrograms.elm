module SoundPrograms exposing (impulse)

{-| Ordered Web Audio automation for the game's synthesized effects.
The browser applies these events to live AudioParams.
-}

import Json.Decode as D
import Json.Encode as E


type Channel
    = Noise
    | Pitch
    | Bass


type Event
    = Set Channel Float Float
    | Linear Channel Float Float
    | Exponential Channel Float Float
    | Wave String


impulse : D.Decoder E.Value
impulse =
    D.map3 (\kind time duration -> E.list encode (program kind time (time + duration)))
        (D.field "type" D.string)
        (D.field "time" D.float)
        (D.field "duration" D.float)


program : String -> Float -> Float -> List Event
program kind time end =
    if kind == "launch" || kind == "splashdown" then
        launch (kind == "splashdown") time end

    else if kind == "blast" || kind == "detonation" then
        detonation time end

    else
        other kind time end


launch : Bool -> Float -> Float -> List Event
launch splash time end =
    let
        sound : Float -> Float -> Float
        sound water launchValue =
            if splash then
                water

            else
                launchValue
    in
    [ Set Noise 0.0001 time
    , Linear Noise (sound 0.72 0.35) (time + sound 0.015 0.08)
    , Exponential Noise 0.0001 end
    , Wave "sine"
    , Set Pitch (sound 155 240) time
    , Exponential Pitch (sound 85 75) end
    , Set Bass (sound 0.065 0.14) time
    , Exponential Bass 0.0001 end
    ]


detonation : Float -> Float -> List Event
detonation time end =
    [ Set Noise 0.0001 time
    , Linear Noise 1.45 (time + 0.006)
    , Exponential Noise 0.85 (time + 0.09)
    , Exponential Noise 0.4 (time + 0.32)
    , Exponential Noise 0.0001 end
    , Wave "triangle"
    , Set Pitch 155 time
    , Exponential Pitch 82 (time + 0.1)
    , Exponential Pitch 46 (time + 0.34)
    , Exponential Pitch 27 end
    , Set Bass 0.0001 time
    , Linear Bass 0.92 (time + 0.012)
    , Exponential Bass 0.61 (time + 0.18)
    , Exponential Bass 0.24 (time + 0.55)
    , Exponential Bass 0.0001 end
    ]


other : String -> Float -> Float -> List Event
other kind time end =
    let
        creak : Bool
        creak =
            kind == "creak"

        seeker : Bool
        seeker =
            kind == "seeker" || kind == "sweep"

        thunder : Bool
        thunder =
            kind == "thunder"

        peak : Float
        peak =
            if thunder then
                1.2

            else
                0.95

        noise : Float
        noise =
            if creak then
                0.08

            else if seeker then
                0.015

            else
                peak

        pitch : Float
        pitch =
            if creak then
                112

            else if seeker then
                1480

            else if thunder then
                42

            else if kind == "gunfire" then
                130

            else
                85

        endPitch : Float
        endPitch =
            if creak then
                54

            else if seeker then
                1180

            else
                20
    in
    [ Set Noise 0.0001 time
    , Linear Noise
        noise
        (time
            + (if thunder then
                0.08

               else
                0.008
              )
        )
    , Exponential Noise 0.0001 end
    ]
        ++ (if kind == "implosion" || kind == "collapse" then
                [ Set Noise 0.28 (time + 1.5), Linear Noise 0.65 (time + 2), Exponential Noise 0.001 end ]

            else
                []
           )
        ++ [ Wave
                (if creak then
                    "triangle"

                 else
                    "sine"
                )
           , Set Pitch pitch time
           , Exponential Pitch endPitch end
           , Set Bass
                (peak
                    * (if seeker then
                        0.45

                       else
                        0.35
                      )
                )
                time
           , Exponential Bass 0.0001 end
           ]
        ++ (if creak then
                [ Linear Pitch 164 (time + 0.75)
                , Exponential Pitch 69 (time + 2)
                , Set Bass 0.001 time
                , Linear Bass 0.3 (time + 0.8)
                , Exponential Bass 0.001 end
                ]

            else
                []
           )


encode : Event -> E.Value
encode event =
    case event of
        Set target value time ->
            step "set" target value time

        Linear target value time ->
            step "linear" target value time

        Exponential target value time ->
            step "exponential" target value time

        Wave name ->
            E.object [ ( "kind", E.string "wave" ), ( "wave", E.string name ) ]


step : String -> Channel -> Float -> Float -> E.Value
step kind channel value time =
    let
        target : String
        target =
            case channel of
                Noise ->
                    "noise"

                Pitch ->
                    "pitch"

                Bass ->
                    "bass"
    in
    E.object [ ( "kind", E.string kind ), ( "target", E.string target ), ( "value", E.float value ), ( "time", E.float time ) ]
