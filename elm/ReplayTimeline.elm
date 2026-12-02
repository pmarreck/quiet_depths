module ReplayTimeline exposing (advance, capture, mark, ready, start)

{-| Choose the snapshots and events kept around the live patrol. The browser
stores the renderable frames and supplies the monotonic wall clock.
-}

import Json.Decode as D
import Json.Encode as E
import ReplayCamera as Timing
import Sim.Math as M
import Sim.ReplayEvents as Replay exposing (Kind(..), ReplayEvent)


type alias Choices =
    { instantReplay : Bool, enemyReplay : Bool }


type alias MarkPlan =
    { clearPass : Maybe Float
    , pendingOrder : Maybe (List Int)
    , evict : Maybe Int
    , frames : Maybe (List Int)
    }


enemy : ReplayEvent -> Bool
enemy event =
    Maybe.withDefault False event.enemy


duplicate : Replay.Marked -> Replay.Marked -> Bool
duplicate incoming earlier =
    let
        a : ReplayEvent
        a =
            incoming.event

        b : ReplayEvent
        b =
            earlier.event
    in
    a.kind
        == b.kind
        && a.target
        == b.target
        && a.shot
        == b.shot
        && M.abs (earlier.time - incoming.time)
        < 1
        && M.hypot2 (b.point.x - a.point.x) (b.point.y - a.point.y)
        < 0.5


isEarlierPass : Replay.Marked -> Replay.Marked -> Bool
isEarlierPass incoming earlier =
    earlier.event.kind == NearMiss && earlier.event.shot == incoming.event.shot && incoming.time - earlier.time < 3


planMark : Maybe Choices -> List Float -> List Replay.Marked -> Replay.Marked -> MarkPlan
planMark latest history pending incoming =
    case latest of
        Nothing ->
            { clearPass = Nothing, pendingOrder = Nothing, evict = Nothing, frames = Nothing }

        Just choices ->
            let
                hit : Bool
                hit =
                    incoming.event.kind == Torpedo

                kept : List ( Int, Replay.Marked )
                kept =
                    List.indexedMap Tuple.pair pending |> List.filter (\( _, earlier ) -> not (hit && isEarlierPass incoming earlier))

                crowded : Bool
                crowded =
                    List.length kept >= 8

                firstEnemy : Maybe Int
                firstEnemy =
                    if crowded && not (enemy incoming.event) then
                        kept
                            |> List.indexedMap Tuple.pair
                            |> List.filter (\( _, ( _, earlier ) ) -> enemy earlier.event)
                            |> List.head
                            |> Maybe.map Tuple.first

                    else
                        Nothing

                admit : Bool
                admit =
                    choices.instantReplay
                        && (choices.enemyReplay || not (enemy incoming.event))
                        && not (List.any (Tuple.second >> duplicate incoming) kept)
                        && (not crowded || (not (enemy incoming.event) && firstEnemy /= Nothing))
            in
            { clearPass =
                if hit then
                    incoming.event.shot

                else
                    Nothing
            , pendingOrder =
                if hit then
                    Just (List.map Tuple.first kept)

                else
                    Nothing
            , evict =
                if admit && crowded then
                    firstEnemy

                else
                    Nothing
            , frames =
                if admit then
                    let
                        fromTime : Float
                        fromTime =
                            incoming.time - Timing.lead - 0.26

                        throughTime : Float
                        throughTime =
                            incoming.time + Timing.aftermath
                    in
                    Just
                        (List.indexedMap Tuple.pair history
                            |> List.filterMap
                                (\( index, time ) ->
                                    if fromTime <= time && time <= throughTime then
                                        Just index

                                    else
                                        Nothing
                                )
                        )

                else
                    Nothing
            }


type alias Pending =
    { time : Float, last : Float }


type alias Capture =
    { dropHistory : Int, append : List Int }


trimCount : Float -> List Float -> Int
trimCount cutoff times =
    case times of
        first :: rest ->
            if first < cutoff then
                1 + trimCount cutoff rest

            else
                0

        [] ->
            0


planCapture : Float -> List Float -> List Pending -> Maybe Capture
planCapture time history pending =
    let
        required : Float -> Bool
        required last =
            M.notLess (time - last) (0.1 - 0.000001)
                || List.any (\clip -> clip.time == time && last /= time) pending
    in
    if List.reverse history |> List.head |> Maybe.map required |> Maybe.withDefault True then
        Just
            { dropHistory = trimCount (time - Timing.lead - 0.26) (List.drop 1 (history ++ [ time ]))
            , append =
                List.indexedMap Tuple.pair pending
                    |> List.filterMap
                        (\( index, clip ) ->
                            if clip.last < time && time <= clip.time + Timing.aftermath + 0.25 then
                                Just index

                            else
                                Nothing
                        )
            }

    else
        Nothing


nullable : (a -> E.Value) -> Maybe a -> E.Value
nullable encode =
    Maybe.map encode >> Maybe.withDefault E.null


marked : D.Decoder Replay.Marked
marked =
    D.map2 Replay.Marked (D.field "time" D.float) (D.field "event" Replay.decoder)


flag : String -> D.Decoder Bool
flag key =
    D.maybe (D.field key D.bool) |> D.map (Maybe.withDefault False)


mark : D.Decoder E.Value
mark =
    D.map4
        (\latest history pending incoming ->
            let
                plan : MarkPlan
                plan =
                    planMark latest history pending incoming
            in
            E.object
                [ ( "clearPass", nullable E.float plan.clearPass )
                , ( "pendingOrder", nullable (E.list E.int) plan.pendingOrder )
                , ( "evict", nullable E.int plan.evict )
                , ( "frames", nullable (E.list E.int) plan.frames )
                ]
        )
        (D.field "latest" (D.nullable (D.map2 Choices (flag "instantReplay") (flag "enemyReplay"))))
        (D.field "history" (D.list D.float))
        (D.field "pending" (D.list marked))
        (D.field "incoming" marked)


capture : D.Decoder E.Value
capture =
    D.map3 (\time history pending -> planCapture time history pending |> nullable (\p -> E.object [ ( "dropHistory", E.int p.dropHistory ), ( "append", E.list E.int p.append ) ]))
        (D.field "time" D.float)
        (D.field "history" (D.list D.float))
        (D.field "pending" (D.list (D.map2 Pending (D.field "time" D.float) (D.field "last" D.float))))


ready : D.Decoder E.Value
ready =
    D.map5
        (\elapsed time ended eventTime kind ->
            let
                delay : Float
                delay =
                    Timing.delay kind
            in
            E.bool (M.notLess elapsed delay && (ended || M.notLess time (eventTime + M.max delay Timing.aftermath)))
        )
        (D.field "elapsed" D.float)
        (D.field "time" D.float)
        (D.field "ended" D.bool)
        (D.field "eventTime" D.float)
        (D.field "kind" Replay.kindDecoder)


start : D.Decoder E.Value
start =
    D.map2 (\first eventTime -> E.float (M.max first (eventTime - Timing.lead)))
        (D.field "first" D.float)
        (D.field "eventTime" D.float)


advance : D.Decoder E.Value
advance =
    D.map3
        (\cursor seconds eventTime ->
            let
                next : Float
                next =
                    cursor + seconds
            in
            E.object [ ( "cursor", E.float next ), ( "running", E.bool (next <= eventTime + Timing.aftermath) ) ]
        )
        (D.field "cursor" D.float)
        (D.field "seconds" D.float)
        (D.field "eventTime" D.float)
