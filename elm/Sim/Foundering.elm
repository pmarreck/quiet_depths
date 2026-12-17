module Sim.Foundering exposing (Vessel, descentSpeed, founderingPose, submergedDepth, surfaceCollapseAge, vesselDecoder, wreckVisible)

{-| How a sinking surface ship lists, trims and settles as it passes beneath
the surface, and when its wreck can be seen. The bow is local -Z.
-}

import Json.Decode as D
import Sim.Finite as F
import Sim.Math as M
import Sim.SaveCodec exposing (andMap)
import Sim.Vessel as Vessel exposing (Kind(..), SurfaceShip(..))


type alias Profile =
    { scale : Float, list : Float, trim : Float, lastVisible : Float }


{-| Final list and trim while passing beneath the surface.
-}
profile : SurfaceShip -> Profile
profile kind =
    case kind of
        Merchant ->
            Profile 1 0.74 -0.39 39.86

        Escort ->
            Profile 0.78 -0.79 0.36 25.76

        Fishing ->
            Profile 0.38 -0.82 -0.44 13.36

        Carrier ->
            Profile 1.55 0.57 -0.32 53.36

        Civilian civilian ->
            let
                hull : Vessel.CivilianSize
                hull =
                    Vessel.civilianSize civilian
            in
            Profile (Maybe.withDefault 1 (F.ratio hull.halfLength 65)) -0.7 0.28 (hull.height + 3)


ease : Float -> Float -> Float -> Float
ease from to value =
    let
        t : Float
        t =
            F.ratio (value - from) (to - from) |> Maybe.map (M.clamp 0 1) |> Maybe.withDefault 0
    in
    t * t * (3 - 2 * t)


{-| Descent begins on a nearly level keel. Deep underwater the hull rolls
farther onto its side and levels out along its length.
-}
founderingPose : SurfaceShip -> Float -> { roll : Float, pitch : Float, wave : Float }
founderingPose kind drop =
    let
        p : Profile
        p =
            profile kind

        immersion : Float
        immersion =
            F.ratio drop p.scale |> Maybe.withDefault 0

        list : Float
        list =
            0.28 * ease 0 2 immersion + 0.72 * ease 2 16 immersion

        deep : Float
        deep =
            ease (p.lastVisible + 3) (p.lastVisible + 40 * p.scale) drop
    in
    { roll = p.list * list * (1 + deep * 0.55)
    , pitch = p.trim * ease 2 16 immersion * (1 - 0.94 * deep)
    , wave = 1 - ease 0 14 immersion
    }


submergedDepth : SurfaceShip -> Float
submergedDepth kind =
    (profile kind).lastVisible


descentSpeed : Float -> Float
descentSpeed age =
    0.12 + 1.18 * ease 0 26 age


surfaceCollapseAge : Float
surfaceCollapseAge =
    80


type alias Vessel a =
    { a
        | kind : Kind
        , hull : Float
        , sinkDepth : Maybe Float
        , sunkAt : Maybe Float
        , settled : Bool
        , collapsed : Bool
        , wreckObserved : Bool
    }


vesselDecoder : D.Decoder (Vessel {})
vesselDecoder =
    let
        flag : String -> D.Decoder Bool
        flag key =
            D.maybe (D.field key D.bool) |> D.map (Maybe.withDefault False)
    in
    D.succeed (\kind hull sinkDepth sunkAt settled collapsed wreckObserved -> { kind = kind, hull = hull, sinkDepth = sinkDepth, sunkAt = sunkAt, settled = settled, collapsed = collapsed, wreckObserved = wreckObserved })
        |> andMap (D.field "kind" Vessel.kindDecoder)
        |> andMap (D.field "hull" D.float)
        |> andMap (D.maybe (D.field "sinkDepth" D.float))
        |> andMap (D.maybe (D.field "sunkAt" D.float))
        |> andMap (flag "settled")
        |> andMap (flag "collapsed")
        |> andMap (D.maybe (D.at [ "wreckMark", "observed" ] D.bool) |> D.map (Maybe.withDefault False))


{-| A wreck shows once it has settled. Charted casualties and older saves
without a sinking clock show at once; a surface ship shows only after it has
been down long enough to sink below its last visible depth.
-}
wreckVisible : Vessel a -> Float -> Bool
wreckVisible v now =
    if v.hull > 0 then
        False

    else if v.settled && (v.sunkAt == Nothing || (v.sunkAt |> Maybe.map M.isZero |> Maybe.withDefault False) && v.wreckObserved) then
        True

    else
        case v.kind of
            Submarine ->
                v.collapsed || v.settled

            Surface ship ->
                (v.collapsed || v.settled)
                    && surfaceCollapseAge
                    <= now
                    - Maybe.withDefault now v.sunkAt
                    && submergedDepth ship
                    < Maybe.withDefault 0 v.sinkDepth
