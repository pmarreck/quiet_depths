module Sim.Patrol exposing (Action(..), Done, Emergency(..), GunOrder(..), Tick, act, step)

{-| The simulation as the page drives it, the port of `sim.ts`: a frame of
play tick by tick, and each action the player can take. Every result comes
with the replay marks and invalid numbers it produced, taken out of the
world's outboxes, so the world handed back always has them empty.

Creating a patrol is `Sim.PatrolCreate.createGame`, saving one is
`Sim.WorldEncoder.encodeWorld`, and resuming a save is
`Sim.PatrolRestore.restore`.

-}

import Json.Encode as E
import Sim.Combat as Combat
import Sim.DroneOrders as DroneOrders
import Sim.EarlyEnd as EarlyEnd
import Sim.Electrical as Electrical
import Sim.Environment as Env exposing (Environment)
import Sim.Extraction as Extraction
import Sim.GunBallistics as Ballistics
import Sim.GunTargets as GunTargets
import Sim.InvalidNumber exposing (InvalidNumber)
import Sim.Math as M
import Sim.Mechanics as Mechanics exposing (LogKind)
import Sim.Operation as Operation
import Sim.OperationWork as OperationWork
import Sim.PatrolContacts as PatrolContacts
import Sim.PatrolTick as PatrolTick
import Sim.Periscope as Periscope
import Sim.PowerPlant as Plant
import Sim.Recon as Recon
import Sim.ReplayEvents as Replay
import Sim.Status exposing (Status(..))
import Sim.World exposing (World)


{-| One quarter-second tick of a frame: the world after it, and what it
announced on the way.
-}
type alias Tick =
    { world : World
    , replay : List Replay.Marked
    , invalid : List InvalidNumber
    }


{-| An action's outcome, as the TypeScript returns it, and the world after
it, with what it announced.
-}
type alias Done =
    { result : E.Value
    , world : World
    , replay : List Replay.Marked
    , invalid : List InvalidNumber
    }


{-| Everything the player can do to the patrol besides steering it.
-}
type Action
    = Ping
    | Photograph Float
    | Fire String
    | Decoy
    | DeployDrone
    | RecallDrone
    | FireDeckGun Ballistics.Aim GunOrder
    | AimGunAt { x : Float, y : Float, vx : Maybe Float, vy : Maybe Float, altitude : Maybe Float }
    | AimDeckGunTarget String
    | OrderScope Bool
    | RequestRecon (Maybe { x : Float, y : Float, size : Float })
    | StartRescue
    | DronePhotograph
    | EndPatrolEarly
    | Emergency Emergency
    | Log String LogKind


type Emergency
    = BlowBallast
    | StartDiesel
    | RepairElectrical


type GunOrder
    = FlatShot
    | BallisticShot (Maybe String)


{-| The sea and sky over the patrol now.
-}
environment : World -> Environment
environment s =
    Env.environmentAt (PatrolTick.sky s)


{-| The world with its outboxes emptied, and what they held.
-}
drained : World -> ( World, List Replay.Marked, List InvalidNumber )
drained s =
    ( { s | replay = [], invalid = [] }, s.replay, s.invalid )


{-| A frame of play as `step` plays it, at most a minute in quarter-second
ticks, returning each tick in order; none once the patrol has ended, while
paused or behind a dialog.
-}
step : Float -> PatrolTick.Input -> World -> List Tick
step dt input s =
    if s.status /= Patrol || dt <= 0 || input.paused || input.modal then
        []

    else
        ticks input (M.min dt 60) { s | replay = [], invalid = [] } []


ticks : PatrolTick.Input -> Float -> World -> List Tick -> List Tick
ticks input left s done =
    if 0 < left && s.status == Patrol then
        let
            t : Float
            t =
                M.min 0.25 left

            ( after, replay, invalid ) =
                drained (PatrolTick.tick t input s)
        in
        ticks input (left - t) after ({ world = after, replay = replay, invalid = invalid } :: done)

    else
        List.reverse done


flag : ( Bool, World ) -> ( E.Value, World )
flag ( ok, after ) =
    ( E.bool ok, after )


{-| Reconnaissance reads an optional record, which the world always holds.
-}
requestRecon : Maybe { x : Float, y : Float, size : Float } -> World -> ( E.Value, World )
requestRecon area s =
    let
        ( ok, after ) =
            Recon.requestRecon (environment s).storm area { status = s.status, time = s.time, recon = Just s.recon, difficulty = s.difficulty }
    in
    ( E.bool ok, { s | recon = Maybe.withDefault s.recon after.recon } )


{-| The early end counts rescued crew as a number; it changes only the
status, the log and the debrief.
-}
endPatrolEarly : World -> ( E.Value, World )
endPatrolEarly s =
    let
        ( outcome, after ) =
            EarlyEnd.endPatrolEarly (Extraction.fromWorld s)
    in
    ( Maybe.map (EarlyEnd.outcomeName >> E.string) outcome |> Maybe.withDefault E.null
    , { s | status = after.status, events = after.events, debrief = after.debrief }
    )


{-| An action taken now.
-}
act : Action -> World -> Done
act action s0 =
    let
        ( s, _, _ ) =
            drained s0

        ( result, w ) =
            perform action s

        ( world, replay, invalid ) =
            drained w
    in
    { result = result, world = world, replay = replay, invalid = invalid }


perform : Action -> World -> ( E.Value, World )
perform action s =
    let
        usingPower : E.Value -> (World -> ( E.Value, World )) -> ( E.Value, World )
        usingPower refused work =
            if Electrical.online s then
                work s

            else
                ( refused, s )

        poweredFlag : (World -> ( Bool, World )) -> ( E.Value, World )
        poweredFlag work =
            usingPower (E.bool False) (work >> flag)

        poweredEffect : (World -> World) -> ( E.Value, World )
        poweredEffect work =
            usingPower E.null (work >> Tuple.pair E.null)
    in
    case action of
        Emergency order ->
            flag (emergency order s)

        OrderScope raised ->
            ( E.null, Periscope.orderScope raised s )

        EndPatrolEarly ->
            endPatrolEarly s

        Ping ->
            poweredFlag PatrolContacts.ping

        Photograph look ->
            poweredFlag (PatrolContacts.photograph (environment s) look)

        Fire id ->
            poweredFlag (Combat.launchTorpedo (environment s) id)

        Decoy ->
            poweredFlag PatrolContacts.decoy

        DeployDrone ->
            poweredFlag (DroneOrders.deployDrone >> (\( after, ok ) -> ( ok, after )))

        RecallDrone ->
            poweredEffect DroneOrders.recallDrone

        FireDeckGun aim gunOrder ->
            case gunOrder of
                FlatShot ->
                    poweredFlag (Combat.fireDeckGun aim)

                BallisticShot target ->
                    poweredFlag (fireDeckGun aim target)

        AimGunAt point ->
            poweredEffect (Combat.aimGunAt point)

        AimDeckGunTarget id ->
            poweredEffect (\world -> GunTargets.aimAt (environment world).opticalRange id world |> Maybe.map (\aim -> Combat.trainDeckGun aim world) |> Maybe.withDefault world)

        RequestRecon area ->
            usingPower (E.bool False) (requestRecon area)

        StartRescue ->
            poweredFlag Operation.startRescue

        DronePhotograph ->
            usingPower (E.object [ ( "ok", E.bool False ), ( "text", E.string "Electrical power is offline." ) ])
                (OperationWork.dronePhotograph >> (\( r, after ) -> ( E.object [ ( "ok", E.bool r.ok ), ( "text", E.string r.text ) ], after )))

        Log text kind ->
            poweredEffect (Mechanics.log text kind)


fireDeckGun : Ballistics.Aim -> Maybe String -> World -> ( Bool, World )
fireDeckGun manual target s =
    let
        weather : Environment
        weather =
            environment s

        spread : Float
        spread =
            Ballistics.dispersion weather
    in
    case target of
        Nothing ->
            Combat.fireDeckGunIn spread manual s

        Just id ->
            case GunTargets.aimAt weather.opticalRange id s of
                Nothing ->
                    ( False, s )

                Just aim ->
                    let
                        ( fired, after ) =
                            Combat.fireDeckGunIn spread aim s
                    in
                    ( fired
                    , if fired then
                        Combat.trainDeckGun aim after

                      else
                        after
                    )


emergency : Emergency -> World -> ( Bool, World )
emergency order s =
    if s.status /= Patrol || Electrical.online s then
        ( False, s )

    else
        case order of
            BlowBallast ->
                ( True, { s | targetDepth = 0, targetSpeed = 0, route = Nothing } )

            StartDiesel ->
                ( True, { s | engine = Plant.Diesel, dieselMode = Plant.Charge, targetSpeed = 0, silent = False } )

            RepairElectrical ->
                if s.electricalFault /= Nothing && s.systems.crew > 0 then
                    ( True, { s | repair = 120 } )

                else
                    ( False, s )
