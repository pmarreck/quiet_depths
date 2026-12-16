module Sim.EnvironmentReadings exposing (decoder, encode, encodeHoliday)

{-| Weather readings shared by the worker and the qualification harness.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Environment as Env
import Sim.PatrolCalendar as Calendar
import Sim.SaveCodec exposing (andMap)
import Sim.WakeField as Field


encodeHoliday : Maybe Calendar.Holiday -> E.Value
encodeHoliday holiday =
    Maybe.map (holidayName >> E.string) holiday |> Maybe.withDefault E.null


holidayName : Calendar.Holiday -> String
holidayName holiday =
    case holiday of
        Calendar.NewYear ->
            "new-year"

        Calendar.Christmas ->
            "christmas"


direction : Env.Direction -> E.Value
direction d =
    E.object [ ( "x", E.float d.x ), ( "y", E.float d.y ), ( "z", E.float d.z ) ]


named : (a -> String) -> List a -> D.Decoder a
named name choices =
    D.string
        |> D.andThen
            (\s ->
                case List.filter (\choice -> name choice == s) choices |> List.head of
                    Just choice ->
                        D.succeed choice

                    Nothing ->
                        D.fail ("Unknown environment reading " ++ s)
            )


holidayDecoder : D.Decoder Calendar.Holiday
holidayDecoder =
    named holidayName [ Calendar.NewYear, Calendar.Christmas ]


directionDecoder : D.Decoder Env.Direction
directionDecoder =
    D.map3 Env.Direction (D.field "x" D.float) (D.field "y" D.float) (D.field "z" D.float)


decoder : D.Decoder Env.Environment
decoder =
    D.succeed Env.Environment
        |> andMap (D.field "cloud" D.float)
        |> andMap (D.field "rain" D.float)
        |> andMap (D.field "storm" D.float)
        |> andMap (D.field "waveScale" D.float)
        |> andMap (D.field "waveSpeed" D.float)
        |> andMap (D.field "wind" D.float)
        |> andMap (D.field "visibility" D.float)
        |> andMap Field.trailDecoder
        |> andMap (D.maybe (D.field "sampledAt" D.float))
        |> andMap (D.maybe (D.field "wavePhase" D.float))
        |> andMap (D.field "weather" D.string)
        |> andMap (D.field "weatherId" (named Env.weatherIdName Env.weatherIds))
        |> andMap (D.field "hour" D.float)
        |> andMap (D.field "sunAltitude" D.float)
        |> andMap (D.field "daylight" D.float)
        |> andMap (D.field "twilight" D.float)
        |> andMap (D.field "phase" (named Env.phaseName [ Env.Night, Env.Daytime, Env.Dawn, Env.Dusk ]))
        |> andMap (D.field "fog" D.float)
        |> andMap (D.field "date" D.string)
        |> andMap (D.field "holiday" (D.nullable holidayDecoder))
        |> andMap (D.field "day" D.int)
        |> andMap (D.field "cycle" D.float)
        |> andMap (D.field "illumination" D.float)
        |> andMap (D.field "moonDirection" directionDecoder)
        |> andMap (D.field "clearLight" D.float)
        |> andMap (D.field "moonLight" D.float)
        |> andMap (D.field "sunDirection" directionDecoder)
        |> andMap (D.field "opticalRange" D.float)
        |> andMap (D.field "subVisualRange" D.float)
        |> andMap (D.field "lightRange" D.float)
        |> andMap (D.field "navigationLights" D.bool)
        |> andMap (D.field "seaState" D.int)
        |> andMap (D.field "flash" D.float)


encode : Env.Environment -> E.Value
encode e =
    E.object
        ([ ( "cloud", E.float e.cloud )
         , ( "rain", E.float e.rain )
         , ( "storm", E.float e.storm )
         , ( "waveScale", E.float e.waveScale )
         , ( "waveSpeed", E.float e.waveSpeed )
         , ( "wind", E.float e.wind )
         , ( "visibility", E.float e.visibility )
         , ( "weather", E.string e.weather )
         , ( "weatherId", E.string (Env.weatherIdName e.weatherId) )
         , ( "hour", E.float e.hour )
         , ( "sunAltitude", E.float e.sunAltitude )
         , ( "daylight", E.float e.daylight )
         , ( "twilight", E.float e.twilight )
         , ( "phase", E.string (Env.phaseName e.phase) )
         , ( "fog", E.float e.fog )
         , ( "date", E.string e.date )
         , ( "holiday", encodeHoliday e.holiday )
         , ( "day", E.int e.day )
         , ( "cycle", E.float e.cycle )
         , ( "illumination", E.float e.illumination )
         , ( "moonDirection", direction e.moonDirection )
         , ( "clearLight", E.float e.clearLight )
         , ( "moonLight", E.float e.moonLight )
         , ( "sunDirection", direction e.sunDirection )
         , ( "opticalRange", E.float e.opticalRange )
         , ( "subVisualRange", E.float e.subVisualRange )
         , ( "lightRange", E.float e.lightRange )
         , ( "navigationLights", E.bool e.navigationLights )
         , ( "seaState", E.int e.seaState )
         , ( "flash", E.float e.flash )
         ]
            ++ List.filterMap identity [ Maybe.map (\t -> ( "sampledAt", E.float t )) e.sampledAt, Maybe.map (\w -> ( "wavePhase", E.float w )) e.wavePhase ]
        )
