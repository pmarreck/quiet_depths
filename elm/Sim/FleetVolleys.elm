module Sim.FleetVolleys exposing (Position, ShotPose, Volley, activeVolleys, encodeShotPose, fleetShotPose, shotsDecoder)

{-| Shots in flight between ships that are not ours: the fleet action's
volleys, a convoy's one shot, and passing traffic's, with where each one is
at a given moment.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics


type alias Position =
    { x : Float, y : Float, altitude : Float }


type alias Volley =
    { id : Int
    , underwater : Bool
    , from : Position
    , to : Position
    , source : String
    , target : String
    , launched : Float
    , arrives : Float
    , damage : Float
    , warning : Maybe Bool
    }


type alias ShotSources a =
    { battle : Maybe { volleys : List a }, convoy : Maybe { shot : Maybe a }, traffic : Maybe { volleys : List a } }


{-| Read the sources without rebuilding the shot records. Saved volleys
and renderable snapshots share the selection rule and may carry extra fields.
-}
shotsDecoder : D.Decoder a -> D.Decoder (ShotSources a)
shotsDecoder shot =
    let
        field : String -> D.Decoder (Maybe { volleys : List a })
        field key =
            D.maybe (D.map (\volleys -> { volleys = volleys }) (D.at [ key, "volleys" ] (D.list shot)))
    in
    D.map3 ShotSources
        (field "battle")
        (D.maybe (D.map (\value -> { shot = value }) (D.at [ "convoy", "shot" ] (D.nullable shot))))
        (field "traffic")


{-| The volleys in flight: the battle's, else the convoy's one shot, then any
from passing traffic.
-}
activeVolleys : { s | battle : Maybe { b | volleys : List a }, convoy : Maybe { c | shot : Maybe a }, traffic : Maybe { t | volleys : List a } } -> List a
activeVolleys s =
    let
        mission : List a
        mission =
            case s.battle of
                Just b ->
                    b.volleys

                Nothing ->
                    Maybe.andThen .shot s.convoy |> Maybe.map List.singleton |> Maybe.withDefault []
    in
    case Maybe.map .volleys s.traffic of
        Just ((_ :: _) as traffic) ->
            mission ++ traffic

        _ ->
            mission


type alias ShotPose =
    { id : Int, x : Float, y : Float, depth : Float, time : Float, age : Float, heading : Float, pitch : Float, speed : Float }


encodeShotPose : ShotPose -> E.Value
encodeShotPose p =
    E.object [ ( "id", E.int p.id ), ( "x", E.float p.x ), ( "y", E.float p.y ), ( "depth", E.float p.depth ), ( "time", E.float p.time ), ( "age", E.float p.age ), ( "heading", E.float p.heading ), ( "pitch", E.float p.pitch ), ( "speed", E.float p.speed ) ]


{-| Where a volley is at `time`, as the renderer and the sonar need it.
-}
fleetShotPose : Volley -> Float -> ShotPose
fleetShotPose v time =
    let
        flight : Maybe F.NonZero
        flight =
            if v.launched < v.arrives then
                F.divisor (v.arrives - v.launched)

            else
                Nothing

        perSecond : Float -> Maybe Float
        perSecond amount =
            flight |> Maybe.andThen (\seconds -> F.quotient seconds amount)

        age : Float
        age =
            M.max 0 (time - v.launched)

        f : Float
        f =
            perSecond age
                |> Maybe.map (M.min 1)
                |> Maybe.withDefault
                    (if time < v.launched then
                        0

                     else
                        1
                    )

        dx : Float
        dx =
            v.to.x - v.from.x

        dy : Float
        dy =
            v.to.y - v.from.y

        dz : Float
        dz =
            v.to.altitude - v.from.altitude
    in
    { id = v.id
    , x = v.from.x + dx * f
    , y = v.from.y + dy * f
    , depth = negate (v.from.altitude + dz * f)
    , time = time
    , age = age
    , heading = Mechanics.bearingFrom dx dy
    , pitch = atan2 dz (M.hypot2 dx dy)
    , speed = perSecond (M.hypot3 dx dy dz) |> Maybe.withDefault 0
    }
