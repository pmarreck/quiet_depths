module AlarmSound exposing (decoder)

{-| The game alarm's horn, with an upper partial and a single rise and fade.
The browser schedules the horn on its audio clock.
-}

import Json.Decode as D
import Json.Encode as E


decoder : D.Decoder E.Value
decoder =
    D.map2 horn (D.field "time" D.float) (D.field "quiet" D.bool)


horn : Float -> Bool -> E.Value
horn time quiet =
    E.object
        [ ( "peak"
          , E.float
                (if quiet then
                    0.08

                 else
                    0.34
                )
          )
        , ( "rise", E.float (time + 0.085) )
        , ( "hold", E.float (time + 1.15) )
        , ( "release", E.float (time + 1.37) )
        , ( "sweep", E.float (time + 1.2) )
        , ( "stop", E.float (time + 1.38) )
        , ( "filter", E.float 1700 )
        , ( "resonance", E.float 0.7 )
        , ( "floor", E.float 0.0001 )
        , ( "voices", E.list identity [ voice 315 640 "sawtooth", voice 473 958 "triangle" ] )
        ]


voice : Float -> Float -> String -> E.Value
voice start end wave =
    E.object [ ( "start", E.float start ), ( "end", E.float end ), ( "wave", E.string wave ) ]
