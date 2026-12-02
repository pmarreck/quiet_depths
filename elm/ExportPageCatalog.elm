port module ExportPageCatalog exposing (main)

{-| The page's presets and model dimensions come from the same definitions
as the simulation.
-}

import Json.Encode as E
import Sim.Carrier as Carrier
import Sim.Environment as Environment
import Sim.Equipment as Equipment
import Sim.EquipmentReadings as EquipmentReadings
import Sim.HullDesign as HullDesign
import Sim.MessWatch as MessWatch exposing (CrewPeriod(..))
import Sim.PatrolCalendar as Calendar
import Sim.PatrolOrders as Orders
import Sim.PowerPlant as Plant
import Sim.SonarTransmitters as Sonar exposing (Profile(..))
import Sim.VehicleStatus as Vehicle
import Sim.WorldDecoder as WorldDecoder


port pageCatalog : E.Value -> Cmd msg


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


messPools : E.Value
messPools =
    E.object
        (List.map
            (\period ->
                let
                    clips : Maybe String -> List String
                    clips =
                        MessWatch.messCandidates (Just period)
                in
                ( MessWatch.periodName period
                , E.object (( "", E.list E.string (clips Nothing) ) :: List.map (\last -> ( last, E.list E.string (clips (Just last)) )) (clips Nothing))
                )
            )
            [ Breakfast, Coffee, Meal ]
        )


profile : Profile -> E.Value
profile kind =
    E.object [ ( "range", E.float (Sonar.range kind) ), ( "exposure", E.float (Sonar.exposure kind) ) ]


main : Program () () Never
main =
    Platform.worker
        { init =
            \() ->
                ( ()
                , pageCatalog
                    (E.object
                        [ ( "weatherPresets", E.object (List.map (\id -> ( Environment.weatherIdName id, weather (Environment.weather id) )) Environment.weatherIds) )
                        , ( "timePresets", E.object (List.map time Environment.timeIds) )
                        , ( "daySeconds", E.float Calendar.daySeconds )
                        , ( "surfaceKnots", E.float Plant.surfaceKnots )
                        , ( "electricKnots", E.float Plant.electricKnots )
                        , ( "subDesign", HullDesign.encode )
                        , ( "carrierSize", E.object [ ( "halfLength", E.float Carrier.carrierSize.halfLength ), ( "halfBeam", E.float Carrier.carrierSize.halfBeam ), ( "deckHeight", E.float Carrier.carrierSize.deckHeight ) ] )
                        , ( "carrierDeck", E.list (\( x, z ) -> E.list E.float [ x, z ]) Carrier.carrierDeck )
                        , ( "systemNames", E.object (List.map (\system -> ( Equipment.systemKey system, E.string (Equipment.systemName system) )) Equipment.systems) )
                        , ( "droneParts", E.list E.string EquipmentReadings.dronePartKeys )
                        , ( "orderFields", Orders.encodeFields )
                        , ( "tetherOffset", E.object [ ( "side", E.float Vehicle.tetherOffset.side ), ( "forward", E.float Vehicle.tetherOffset.forward ), ( "down", E.float Vehicle.tetherOffset.down ) ] )
                        , ( "dieselModes", E.object (List.map (\mode -> ( WorldDecoder.dieselModeName mode, E.string (Plant.dieselModeLabel mode) )) [ Plant.Charge, Plant.Drive, Plant.Assist ]) )
                        , ( "messClips", E.list E.string MessWatch.messClips )
                        , ( "messPools", messPools )
                        , ( "instruments", E.list E.string [ "scribbler", "painter" ] )
                        , ( "transmitterProfiles", E.object [ ( "survey", profile Survey ), ( "detail", profile Detail ) ] )
                        ]
                    )
                )
        , update = \msg _ -> never msg
        , subscriptions = \_ -> Sub.none
        }
