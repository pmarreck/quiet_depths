module ReplayPasses exposing (decoder)

{-| Detect an enemy torpedo that passed close to the hull and then moved
away. A projectile that expires or detonates discards its candidate.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E
import Set
import Sim.Math as M
import Sim.SurfaceMotion as Motion exposing (Point, Pose)


type alias Shot =
    { id : Int, enemy : Bool, point : Point }


type alias Pass =
    { gap : Float, point : Point }


type alias State =
    { pending : Dict Int Pass, updates : List Edit }


type Edit
    = Keep Int Pass
    | Confirm Int Point
    | Forget Int


gapToHull : Pose -> Point -> Float
gapToHull boat point =
    let
        offset : Motion.Offset
        offset =
            Motion.boatLocal boat point

        hullGap : Float
        hullGap =
            M.hypot3 offset.side offset.down (M.max 0 (M.abs offset.forward - 27.5)) - 5

        sailGap : Float
        sailGap =
            M.hypot3 offset.side (offset.forward - 5) (M.max 0 (M.max (offset.down + 4) (-11 - offset.down))) - 2.1
    in
    M.min hullGap sailGap


readShot : Pose -> Shot -> State -> State
readShot boat shot state =
    if not shot.enemy then
        state

    else
        let
            gap : Float
            gap =
                gapToHull boat shot.point

            prior : Maybe Pass
            prior =
                Dict.get shot.id state.pending

            closest : Bool
            closest =
                gap <= 20 && (Maybe.map (\pass -> gap < pass.gap) prior |> Maybe.withDefault True)
        in
        if closest then
            let
                pass : Pass
                pass =
                    { gap = gap, point = shot.point }
            in
            { pending = Dict.insert shot.id pass state.pending, updates = Keep shot.id pass :: state.updates }

        else
            case prior of
                Just pass ->
                    if gap > 22 then
                        { pending = Dict.remove shot.id state.pending, updates = Confirm shot.id pass.point :: state.updates }

                    else
                        state

                Nothing ->
                    state


changes : Pose -> List Shot -> List ( Int, Pass ) -> List Edit
changes boat shots previous =
    let
        resulting : State
        resulting =
            List.foldl (readShot boat) { pending = Dict.fromList previous, updates = [] } shots

        active : Set.Set Int
        active =
            Set.fromList (List.map .id shots)

        expired : List Edit
        expired =
            List.filterMap
                (\id ->
                    if Set.member id active then
                        Nothing

                    else
                        Just (Forget id)
                )
                (Dict.keys resulting.pending)
    in
    List.reverse resulting.updates ++ expired


position : D.Decoder Point
position =
    D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)


pose : D.Decoder Pose
pose =
    D.map4 (\p heading pitch roll -> { x = p.x, y = p.y, depth = p.depth, heading = heading, pitch = pitch, roll = roll })
        position
        (D.field "heading" D.float)
        (D.maybe (D.field "pitch" D.float) |> D.map (Maybe.withDefault 0))
        (D.maybe (D.field "roll" D.float) |> D.map (Maybe.withDefault 0))


shotDecoder : D.Decoder Shot
shotDecoder =
    D.map3 Shot (D.field "id" D.int) (D.field "owner" D.string |> D.map ((==) "enemy")) position


candidate : D.Decoder ( Int, Pass )
candidate =
    D.map3 (\id gap point -> ( id, { gap = gap, point = point } ))
        (D.field "id" D.int)
        (D.field "gap" D.float)
        (D.field "point" position)


encodePoint : Point -> E.Value
encodePoint point =
    E.object [ ( "x", E.float point.x ), ( "y", E.float point.y ), ( "depth", E.float point.depth ) ]


encode : Edit -> E.Value
encode edit =
    case edit of
        Keep id pass ->
            E.object [ ( "kind", E.string "keep" ), ( "id", E.int id ), ( "gap", E.float pass.gap ), ( "point", encodePoint pass.point ) ]

        Confirm id point ->
            E.object [ ( "kind", E.string "confirm" ), ( "id", E.int id ), ( "point", encodePoint point ) ]

        Forget id ->
            E.object [ ( "kind", E.string "forget" ), ( "id", E.int id ) ]


decoder : D.Decoder E.Value
decoder =
    D.map3 (\boat shots previous -> E.list encode (changes boat shots previous))
        (D.field "patrol" pose)
        (D.at [ "patrol", "projectiles" ] (D.list shotDecoder))
        (D.field "passes" (D.list candidate))
