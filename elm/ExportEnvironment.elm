port module ExportEnvironment exposing (main)

{-| The page's condition choices and archived-photo defaults come from the
same definitions as the simulation.
-}

import Json.Encode as E
import Sim.Environment as Environment
import Sim.PatrolCalendar as Calendar
import Sim.PowerPlant as Plant


port environmentCatalog : E.Value -> Cmd msg


weather : Environment.Weather -> E.Value
weather preset =
    E.object
        [ ( "name", E.string preset.name )
        , ( "cloud", E.float preset.cloud )
        , ( "rain", E.float preset.rain )
        , ( "storm", E.float preset.storm )
        , ( "waveScale", E.float preset.waveScale )
        , ( "waveSpeed", E.float preset.waveSpeed )
        , ( "wind", E.float preset.wind )
        , ( "visibility", E.float preset.visibility )
        ]


time : String -> ( String, E.Value )
time id =
    ( id
    , Environment.timeHours id
        |> Maybe.map (\preset -> E.object [ ( "name", E.string preset.name ), ( "hour", E.float preset.hour ) ])
        |> Maybe.withDefault E.null
    )


main : Program () () Never
main =
    Platform.worker
        { init =
            \() ->
                ( ()
                , environmentCatalog
                    (E.object
                        [ ( "weatherPresets", E.object (List.map (\id -> ( Environment.weatherIdName id, weather (Environment.weather id) )) Environment.weatherIds) )
                        , ( "timePresets", E.object (List.map time Environment.timeIds) )
                        , ( "daySeconds", E.float Calendar.daySeconds )
                        , ( "surfaceKnots", E.float Plant.surfaceKnots )
                        , ( "electricKnots", E.float Plant.electricKnots )
                        ]
                    )
                )
        , update = \msg _ -> never msg
        , subscriptions = \_ -> Sub.none
        }
