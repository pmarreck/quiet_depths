module Sim.AudioReadings exposing (Watch, encode)

{-| Patrol facts that gate browser audio; list emptiness is constant work.
-}

import Json.Encode as E
import Sim.AirSupport exposing (Sortie(..))
import Sim.MessWatch as MessWatch


type alias Watch w p sh g b i a =
    { w
        | silent : Bool
        , alert : Float
        , projectiles : List p
        , shells : List sh
        , gunRounds : List g
        , blasts : List b
        , impacts : List i
        , airSupport : { a | status : Sortie }
    }


restClear : Watch w p sh g b i a -> Bool
restClear s =
    let
        calmAir : Bool
        calmAir =
            case s.airSupport.status of
                Idle ->
                    True

                Spent ->
                    True

                Arming ->
                    False

                Airborne ->
                    False
    in
    calmAir
        && List.isEmpty s.projectiles
        && List.isEmpty s.shells
        && List.isEmpty s.gunRounds
        && List.isEmpty s.blasts
        && List.isEmpty s.impacts


encode : Float -> Watch w p sh g b i a -> E.Value
encode hour s =
    E.object
        [ ( "hushed", E.bool (MessWatch.hushed s) )
        , ( "restClear", E.bool (restClear s) )
        , ( "period", MessWatch.crewPeriod hour |> Maybe.map (MessWatch.periodName >> E.string) |> Maybe.withDefault E.null )
        ]
