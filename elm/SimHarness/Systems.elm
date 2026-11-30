module SimHarness.Systems exposing (function)

{-| Harness entries for systems: damage, hurt and the drone's orders.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.BoatMotion as BoatMotion
import Sim.DroneFlight as DroneFlight
import Sim.DroneOrders as Orders
import Sim.Equipment as Equipment exposing (System)
import Sim.InvalidNumber exposing (InvalidNumber)
import Sim.Sound as Sound exposing (Sound)
import Sim.Systems as Systems
import SimHarness.Acoustics exposing (kind)
import SimHarness.Codec exposing (arg)
import SimHarness.Patrol as Patrol exposing (Patrol)


system : D.Decoder System
system =
    D.string
        |> D.andThen
            (\key ->
                case List.filter (\s -> Equipment.systemKey s == key) Equipment.systems of
                    s :: _ ->
                        D.succeed s

                    [] ->
                        D.fail key
            )


patrol : D.Decoder Patrol
patrol =
    arg 0 Patrol.decoder


{-| The fields a sound needs, from any record that has them: a whole patrol
or the few fields a test gives, as the TypeScript's emitSound accepted. The
sounds already made pass through as they are, since emitting one only
appends to them; `acoustics` holds the new one.
-}
type alias Sounding =
    { time : Float, soundSequence : Int, acoustics : List Sound, invalid : List InvalidNumber, earlier : List D.Value }


sounding : D.Decoder Sounding
sounding =
    arg 0
        (D.map3 (\time sequence earlier -> { time = time, soundSequence = sequence, acoustics = [], invalid = [], earlier = earlier })
            (D.field "time" D.float)
            (D.field "soundSequence" D.int)
            (D.field "acoustics" (D.list D.value))
        )


{-| A sound as the TypeScript's emitSound took it: at a depth or an altitude,
with a power that counts as 1 when missing, and whether the boat made it.
-}
emission : D.Decoder ( Systems.Emission, Maybe Bool )
emission =
    D.map7 (\k x y depth altitude power own -> ( { kind = k, x = x, y = y, depth = depth, altitude = altitude, power = Maybe.withDefault 1 power }, own ))
        (D.field "type" kind)
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.maybe (D.field "depth" D.float))
        (D.maybe (D.field "altitude" D.float))
        (D.maybe (D.field "power" D.float))
        (D.maybe (D.field "own" D.bool))


encodeSounding : Sounding -> E.Value
encodeSounding s =
    E.object
        [ ( "soundSequence", E.int s.soundSequence )
        , ( "acoustics", E.list identity (s.earlier ++ List.map Sound.encode s.acoustics) )
        , ( "invalid", E.list (\n -> E.object [ ( "where", E.string n.place ), ( "value", E.float n.value ) ]) s.invalid )
        ]


{-| The functions this module answers for, by the TypeScript name each replaces.
-}
function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "systems.droneDeployReason" ->
            Just (D.map (Orders.droneDeployReason >> E.string) patrol)

        "systems.deployDrone" ->
            Just (D.map (Orders.deployDrone >> (\( s, ok ) -> E.list identity [ Patrol.encode s, E.bool ok ])) patrol)

        "systems.recallDrone" ->
            Just (D.map (Orders.recallDrone >> Patrol.encode) patrol)

        "systems.loseDrone" ->
            Just (D.map2 (\s reason -> Patrol.encode (Orders.loseDrone reason s)) patrol (arg 1 D.string))

        "systems.damageSystem" ->
            Just (D.map3 (\s key amount -> Patrol.encode (Systems.damageSystem key amount s)) patrol (arg 1 system) (arg 2 D.float))

        "acoustics.emit" ->
            Just (D.map2 (\s ( e, own ) -> encodeSounding (Systems.emitWith (\sound -> { sound | own = own }) e s)) sounding (arg 1 emission))

        "acoustics.emitSound" ->
            Just
                (D.map3 (\s ( k, at ) power -> Patrol.encode (Systems.emitSound k at power s))
                    patrol
                    (arg 1 (D.map2 Tuple.pair (D.field "type" kind) (D.map3 (\x y depth -> { x = x, y = y, depth = depth }) (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float))))
                    (arg 1 (D.field "power" D.float))
                )

        "systems.hurt" ->
            Just
                (D.map5 (\s amount text subsystem point -> Patrol.encode (Systems.hurt amount text subsystem point s))
                    patrol
                    (arg 1 D.float)
                    (arg 2 D.string)
                    (arg 3 (D.nullable system))
                    (arg 4 (D.nullable (D.map3 (\x y depth -> { x = x, y = y, depth = depth }) (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float))))
                )

        "systems.updateBoat" ->
            Just (D.map2 (\s dt -> BoatMotion.updateBoat dt s |> (\( after, diesel ) -> E.list identity [ Patrol.encode after, E.bool diesel ])) patrol (arg 1 D.float))

        "systems.updateDrone" ->
            Just (D.map3 (\s dt diesel -> Patrol.encode (DroneFlight.updateDrone dt diesel s)) patrol (arg 1 D.float) (arg 2 D.bool))

        "systems.damageDrone" ->
            Just (D.map3 (\s amount reason -> Patrol.encode (Orders.damageDrone amount reason s)) patrol (arg 1 D.float) (arg 2 D.string))

        _ ->
            Nothing
