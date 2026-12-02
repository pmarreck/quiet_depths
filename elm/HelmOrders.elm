module HelmOrders exposing (decoder)

{-| Translate pilot inputs into changes to the orders in the current patrol
mirror. The simulation advances actual movement from those orders.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.RovFlight as RovFlight
import UiNavigation as Navigation exposing (View(..))
import UiStation exposing (Station(..))
import UiText exposing (wrapHeading)


type alias Context =
    { patrol : Bool, paused : Bool, modal : Bool, blackout : Bool, rov : Bool, invertPitch : Bool }


type alias Orders =
    { targetHeading : Float, targetDepth : Float, targetSpeed : Float }


type alias RovOrders =
    { orders : Orders, remote : Bool, heading : Float, depth : Float, verticalSpeed : Float, nosePitch : Maybe Float }


type alias ScopeSight =
    { heading : Float, angle : Float }


type Target
    = Boat
    | Drone


type Edit
    = Heading Float
    | Depth Float
    | Speed Float
    | NosePitch (Maybe Float)
    | ScopeAngle Float
    | ScopeSteerBearing (Maybe Float)
    | ClearRoute
    | LeaveSilent


type alias Patch =
    { accepted : Bool, boat : List Edit, rov : List Edit }


noOrders : Patch
noOrders =
    { accepted = False, boat = [], rov = [] }


canIssue : Context -> Bool
canIssue context =
    context.patrol && not context.paused && not context.modal


target : Context -> Target
target context =
    if context.rov then
        Drone

    else
        Boat


powered : Context -> RovOrders -> Bool
powered context drone =
    canIssue context && not context.blackout && (not context.rov || drone.remote)


ordersFor : Target -> Orders -> RovOrders -> Orders
ordersFor vehicle boat drone =
    case vehicle of
        Boat ->
            boat

        Drone ->
            drone.orders


issue : Target -> String -> Float -> Patch
issue vehicle axis value =
    if isNaN value || isInfinite value then
        noOrders

    else
        case ( vehicle, axis ) of
            ( Boat, "heading" ) ->
                { noOrders | accepted = True, boat = [ Heading (wrapHeading value), ClearRoute, ScopeSteerBearing Nothing ] }

            ( Drone, "heading" ) ->
                { noOrders | accepted = True, rov = [ Heading (wrapHeading value) ] }

            ( Boat, "depth" ) ->
                { noOrders | accepted = True, boat = [ Depth (M.clamp 0 280 value) ] }

            ( Drone, "depth" ) ->
                { noOrders | accepted = True, rov = [ Depth (M.clamp 0 280 value), NosePitch Nothing ] }

            ( Boat, "speed" ) ->
                let
                    speed : Float
                    speed =
                        M.clamp -4 17 value
                in
                { noOrders
                    | accepted = True
                    , boat =
                        if speed > 3 then
                            [ Speed speed, LeaveSilent ]

                        else
                            [ Speed speed ]
                }

            ( Drone, "speed" ) ->
                { noOrders | accepted = True, rov = [ Speed (M.clamp -3 10 value) ] }

            _ ->
                noOrders


pitch : Float -> Bool -> RovOrders -> List Edit
pitch degrees inverted drone =
    let
        order : { nosePitch : Maybe Float, verticalSpeed : Float, targetDepth : Float, depth : Float }
        order =
            RovFlight.changeNosePitch degrees
                inverted
                { nosePitch = drone.nosePitch, targetDepth = drone.orders.targetDepth, verticalSpeed = drone.verticalSpeed, depth = drone.depth }
    in
    [ NosePitch order.nosePitch, Depth order.targetDepth ]


combine : Patch -> Patch -> Patch
combine first second =
    { accepted = first.accepted || second.accepted
    , boat = first.boat ++ second.boat
    , rov = first.rov ++ second.rov
    }


pressed : Bool -> Float
pressed key =
    if key then
        1

    else
        0


adjust : Target -> String -> Float -> Float -> Float -> Float -> Patch
adjust vehicle axis old direction rate dt =
    if direction == 0 then
        noOrders

    else
        issue vehicle axis (old + direction * rate * dt)


keyboard : Context -> Orders -> RovOrders -> List String -> Float -> Patch
keyboard context boat drone keys dt =
    if context.rov && List.member "rovStop" keys then
        { noOrders | rov = [ Speed 0, Heading drone.heading, Depth drone.depth ] }

    else
        let
            has : String -> Bool
            has key =
                List.member key keys

            vehicle : Target
            vehicle =
                target context

            orders : Orders
            orders =
                ordersFor vehicle boat drone

            pitchDirection : Float
            pitchDirection =
                pressed (has "rovPitchUp") - pressed (has "rovPitchDown")

            pitchOrders : Patch
            pitchOrders =
                if context.rov && pitchDirection /= 0 then
                    { noOrders | rov = pitch (pitchDirection * 30 * dt) context.invertPitch drone }

                else
                    noOrders

            speed : Float
            speed =
                if context.rov then
                    pressed (has "rovFaster") - pressed (has "rovSlower")

                else
                    pressed (has "KeyW") - pressed (has "KeyS")

            turn : Float
            turn =
                pressed (has "KeyD" || (context.rov && has "rovRight")) - pressed (has "KeyA" || (context.rov && has "rovLeft"))

            depth : Float
            depth =
                pressed (has "KeyC") - pressed (has "Space")

            requestedDepth : Float
            requestedDepth =
                if List.isEmpty pitchOrders.rov then
                    orders.targetDepth

                else
                    drone.depth
        in
        -- Key holds use wall time. The simulation handles time compression.
        List.foldl combine
            noOrders
            [ adjust vehicle "depth" requestedDepth depth 12 dt
            , adjust vehicle "heading" orders.targetHeading turn 20 dt
            , adjust vehicle "speed" orders.targetSpeed speed 2 dt
            , pitchOrders
            ]


dragRov : Context -> RovOrders -> Float -> Float -> Patch
dragRov context drone dx dy =
    let
        heading : Patch
        heading =
            if dx == 0 || isNaN dx then
                noOrders

            else
                issue Drone "heading" (drone.orders.targetHeading + dx * 0.4)

        pitchEdits : List Edit
        pitchEdits =
            if dy == 0 || isNaN dy then
                []

            else
                pitch (negate dy * 0.25) context.invertPitch drone
    in
    { heading | rov = heading.rov ++ pitchEdits }


align : Context -> ScopeSight -> Bool -> String -> Patch
align context scope available mode =
    if not (canIssue context && available) then
        noOrders

    else
        case mode of
            "center" ->
                { noOrders | accepted = True, boat = [ ScopeAngle 0, ScopeSteerBearing Nothing ] }

            "helm-to-scope" ->
                if context.blackout then
                    noOrders

                else
                    let
                        bearing : Float
                        bearing =
                            wrapHeading (scope.heading + scope.angle)
                    in
                    { noOrders | accepted = True, boat = [ ScopeSteerBearing (Just bearing), Heading bearing, ClearRoute ] }

            _ ->
                noOrders


encodeEdit : Edit -> ( String, E.Value )
encodeEdit edit =
    case edit of
        Heading value ->
            ( "targetHeading", E.float value )

        Depth value ->
            ( "targetDepth", E.float value )

        Speed value ->
            ( "targetSpeed", E.float value )

        NosePitch value ->
            ( "nosePitch", Maybe.map E.float value |> Maybe.withDefault E.null )

        ScopeAngle value ->
            ( "scopeAngle", E.float value )

        ScopeSteerBearing value ->
            ( "scopeSteerBearing", Maybe.map E.float value |> Maybe.withDefault E.null )

        ClearRoute ->
            ( "route", E.null )

        LeaveSilent ->
            ( "silent", E.bool False )


encodePatch : Patch -> E.Value
encodePatch patch =
    E.object [ ( "accepted", E.bool patch.accepted ), ( "boat", E.object (List.map encodeEdit patch.boat) ), ( "rov", E.object (List.map encodeEdit patch.rov) ) ]


contextDecoder : D.Decoder Context
contextDecoder =
    D.map6 Context
        (D.field "status" (D.map ((==) "patrol") D.string))
        (D.field "paused" D.bool)
        (D.field "modal" D.bool)
        (D.field "blackout" D.bool)
        (D.field "view" (D.map ((==) (Just (StationView Rov)) << Maybe.andThen Navigation.fromKey) (D.nullable D.string)))
        (D.field "invertPitch" D.bool)


ordersDecoder : D.Decoder Orders
ordersDecoder =
    D.map3 Orders (D.field "targetHeading" D.float) (D.field "targetDepth" D.float) (D.field "targetSpeed" D.float)


rovDecoder : D.Decoder RovOrders
rovDecoder =
    D.map6 RovOrders
        ordersDecoder
        (D.field "mode" (D.map ((==) "remote") D.string))
        (D.field "heading" D.float)
        (D.field "depth" D.float)
        (D.field "verticalSpeed" D.float)
        (D.field "nosePitch" (D.nullable D.float))


withPower : Context -> (Orders -> RovOrders -> D.Decoder Patch) -> D.Decoder E.Value
withPower context next =
    D.map2 Tuple.pair (D.field "boat" ordersDecoder) (D.field "rov" rovDecoder)
        |> D.andThen
            (\( boat, drone ) ->
                if powered context drone then
                    D.map encodePatch (next boat drone)

                else
                    D.succeed (encodePatch noOrders)
            )


bindings : E.Value
bindings =
    let
        feed : Station -> Maybe View
        feed station =
            case station of
                Scope ->
                    Just (StationView station)

                Tower ->
                    Just (StationView station)

                Gun ->
                    Just (StationView station)

                Rov ->
                    Just (StationView station)

                Sonar ->
                    Nothing

                Chart ->
                    Nothing

                Photos ->
                    Nothing
    in
    E.object
        [ ( "rovKey", E.string (UiStation.key Rov) )
        , ( "frameFeeds", E.list (Navigation.key >> E.string) (Orbit :: List.filterMap feed UiStation.all) )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                if mode == "bindings" then
                    D.succeed bindings

                else
                    D.field "context" contextDecoder |> D.andThen (orderDecoder mode)
            )


orderDecoder : String -> Context -> D.Decoder E.Value
orderDecoder mode context =
    case mode of
        "available" ->
            D.succeed (E.bool (canIssue context))

        "set" ->
            withPower context
                (\_ _ -> D.map2 (issue (target context)) (D.field "axis" D.string) (D.field "value" D.float))

        "nudge" ->
            withPower context
                (\boat drone ->
                    D.map
                        (\value ->
                            let
                                vehicle : Target
                                vehicle =
                                    target context
                            in
                            issue vehicle "heading" ((ordersFor vehicle boat drone).targetHeading + value)
                        )
                        (D.field "value" D.float)
                )

        "keys" ->
            withPower context
                (\boat drone -> D.map2 (keyboard context boat drone) (D.field "keys" (D.list D.string)) (D.field "dt" D.float))

        "drag" ->
            if context.rov then
                withPower context
                    (\_ drone -> D.map2 (dragRov context drone) (D.field "dx" D.float) (D.field "dy" D.float))

            else
                D.succeed (encodePatch noOrders)

        "align" ->
            D.map3 (\scope available action -> encodePatch (align context scope available action))
                (D.field "boat" (D.map2 ScopeSight (D.field "heading" D.float) (D.field "scopeAngle" D.float)))
                (D.field "scopeAvailable" D.bool)
                (D.field "action" D.string)

        _ ->
            D.fail ("Unknown pilot input " ++ mode)
