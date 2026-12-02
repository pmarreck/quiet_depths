module Sim.GunTargets exposing (encode)

{-| Contacts offered to the gun crew from the current patrol and visibility.
-}

import Json.Encode as E
import Sim.Contact exposing (Contact)
import Sim.Math as M
import Sim.Mechanics exposing (distance)
import Sim.VehicleStatus exposing (isSurfaced)
import Sim.Vessel exposing (Kind(..), Side(..))
import Sim.World exposing (World)


encode : Float -> World -> E.Value
encode opticalRange s =
    let
        contacts : List E.Value
        contacts =
            s.contacts
                |> List.filterMap
                    (\c ->
                        if eligibleContact c then
                            Just (target False c.id (Maybe.withDefault "undefined" c.name) c.range)

                        else
                            Nothing
                    )

        aircraft : List E.Value
        aircraft =
            if isSurfaced s then
                s.aircraft
                    |> List.filterMap
                        (\p ->
                            if 0 < p.hull && distance s p < opticalRange then
                                Just (target True p.id p.name p.altitude)

                            else
                                Nothing
                        )

            else
                []
    in
    E.list identity (contacts ++ aircraft)


eligibleContact : Contact -> Bool
eligibleContact c =
    c.identified == Just True && c.side /= Just Friendly && c.age < 10 && M.truthy c.range && c.kind /= Just Submarine


target : Bool -> String -> String -> Float -> E.Value
target aircraft id name meters =
    E.object [ ( "id", E.string id ), ( "name", E.string name ), ( "meters", E.float meters ), ( "aircraft", E.bool aircraft ) ]
