module Sim.ReplayEvents exposing (Kind(..), Marked, ReplayEvent, at, kindDecoder, kindName, kinds, mark)

{-| Moments worth an instant replay. The patrol queues these with their
patrol time in the outbox, and the replay camera uses the same event names.
-}

import Json.Decode as D
import Sim.SurfaceMotion exposing (Point)


type Kind
    = Ground
    | Collision
    | Blast
    | Torpedo
    | NearMiss
    | Sinking
    | Collapse


kindName : Kind -> String
kindName kind =
    case kind of
        Ground ->
            "ground"

        Collision ->
            "collision"

        Blast ->
            "blast"

        Torpedo ->
            "torpedo"

        NearMiss ->
            "near-miss"

        Sinking ->
            "sinking"

        Collapse ->
            "collapse"


kinds : List Kind
kinds =
    let
        after : Kind -> List Kind
        after kind =
            kind
                :: (case kind of
                        Ground ->
                            after Collision

                        Collision ->
                            after Blast

                        Blast ->
                            after Torpedo

                        Torpedo ->
                            after NearMiss

                        NearMiss ->
                            after Collapse

                        Collapse ->
                            after Sinking

                        Sinking ->
                            []
                   )
    in
    after Ground


kindDecoder : D.Decoder Kind
kindDecoder =
    D.string
        |> D.andThen
            (\name ->
                case List.filter (\kind -> kindName kind == name) kinds |> List.head of
                    Just kind ->
                        D.succeed kind

                    Nothing ->
                        D.fail ("Unknown replay event " ++ name)
            )


type alias ReplayEvent =
    { kind : Kind
    , point : Point
    , heading : Maybe Float
    , target : Maybe String
    , shot : Maybe Float
    , enemy : Maybe Bool
    }


{-| An event with only a kind and a place, as most announcements are.
-}
at : Kind -> Point -> ReplayEvent
at kind point =
    { kind = kind, point = point, heading = Nothing, target = Nothing, shot = Nothing, enemy = Nothing }


type alias Marked =
    { time : Float, event : ReplayEvent }


{-| Announces an event at the patrol's current time.
-}
mark : ReplayEvent -> { w | time : Float, replay : List Marked } -> { w | time : Float, replay : List Marked }
mark event s =
    { s | replay = s.replay ++ [ { time = s.time, event = event } ] }
