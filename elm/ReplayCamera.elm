module ReplayCamera exposing (decoder, metadata)

{-| Position an instant replay camera from the current picture and the event
that opened the replay. The renderer can still orbit, pan and zoom.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.FleetVolleys as Volleys
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.ReplayEvents as Replay exposing (Kind(..))
import Sim.SaveParts as Saves
import Sim.SurfaceMotion exposing (Point)


type alias Rotation =
    { yaw : Float, pitch : Float, zoom : Float }


type alias View =
    { focus : Point, yaw : Float, pitch : Float, distance : Float }


type alias Event =
    { kind : Kind, point : Point, target : Maybe String, heading : Maybe Float, shot : Maybe Float }


type alias Ship =
    { kind : String, id : String, position : Point, heading : Float }


type alias Shot =
    { position : Point, heading : Maybe Float }


type alias Picture =
    { boat : Point, heading : Float, vessel : Maybe Ship, shot : Maybe Shot }


defaultView : Picture -> View
defaultView p =
    { focus = p.boat, yaw = rad p.heading + 1.7, pitch = 0.19, distance = 84 }


torpedoView : Event -> Maybe Shot -> View
torpedoView event shot =
    let
        point : Point
        point =
            Maybe.map .position shot |> Maybe.withDefault event.point

        heading : Float
        heading =
            Maybe.andThen .heading shot |> Maybe.withDefault (Maybe.withDefault 0 event.heading)

        ahead : Float
        ahead =
            M.min 12 (M.hypot2 (event.point.x - point.x) (event.point.y - point.y))
    in
    { focus = { x = point.x + sin (rad heading) * ahead, y = point.y + cos (rad heading) * ahead, depth = point.depth }
    , yaw = rad (heading + 180)
    , pitch = 0.27
    , distance =
        case shot of
            Just _ ->
                48

            Nothing ->
                78
    }


sinkingView : Event -> Maybe Ship -> View
sinkingView event ship =
    let
        position : Point
        position =
            Maybe.map .position ship |> Maybe.withDefault event.point

        sinking : Bool
        sinking =
            event.kind == Sinking

        distance : Float
        distance =
            case Maybe.map .kind ship of
                Just "carrier" ->
                    250

                Just "sub" ->
                    85

                _ ->
                    145
    in
    { focus =
        if sinking then
            { position | depth = 2 }

        else
            position
    , yaw = rad (Maybe.map .heading ship |> Maybe.withDefault 0) + 1.25
    , pitch =
        if sinking then
            0.14

        else
            0.12
    , distance = distance
    }


nearbyView : Event -> Picture -> View
nearbyView event picture =
    let
        destination : Point
        destination =
            case picture.shot of
                Just shot ->
                    shot.position

                Nothing ->
                    if event.kind == Collision then
                        Maybe.map .position picture.vessel |> Maybe.withDefault event.point

                    else
                        event.point

        boat : Point
        boat =
            picture.boat

        dx : Float
        dx =
            destination.x - boat.x

        dy : Float
        dy =
            destination.y - boat.y
    in
    { focus = { x = (boat.x + destination.x) / 2, y = (boat.y + destination.y) / 2, depth = (boat.depth + destination.depth) / 2 }
    , yaw =
        if event.kind == NearMiss then
            rad picture.heading + 1.08

        else if M.hypot2 dx dy > 1 then
            atan2 dx dy + pi / 2

        else
            rad picture.heading + 1.7
    , pitch = 0.19
    , distance = 78 + 1.1 * M.hypot3 dx dy (destination.depth - boat.depth)
    }


view : Event -> Picture -> Rotation -> View
view event picture rotation =
    let
        initial : View
        initial =
            case event.kind of
                Torpedo ->
                    if Maybe.withDefault "" event.target /= "" then
                        torpedoView event picture.shot

                    else
                        nearbyView event picture

                Sinking ->
                    sinkingView event picture.vessel

                Collapse ->
                    sinkingView event picture.vessel

                Ground ->
                    defaultView picture

                Collision ->
                    nearbyView event picture

                Blast ->
                    nearbyView event picture

                NearMiss ->
                    nearbyView event picture

        distance : Float
        distance =
            initial.distance * rotation.zoom

        pitch : Float
        pitch =
            if initial.focus.depth > 2 then
                M.min initial.pitch (asin (M.min 1 (M.max 0 (initial.focus.depth - 1.5) / distance)))

            else
                initial.pitch
    in
    { initial
        | yaw = initial.yaw + rotation.yaw
        , pitch = M.clamp -1.28 1.28 (pitch + rotation.pitch)
        , distance = distance
    }


pointDecoder : D.Decoder Point
pointDecoder =
    D.map3 Point (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float)


zeroField : String -> D.Decoder Float
zeroField field =
    D.maybe (D.field field D.float) |> D.map (Maybe.withDefault 0)


shipDecoder : D.Decoder Ship
shipDecoder =
    D.map6
        (\kind id x y depth drop ->
            { kind = kind
            , id = id
            , position =
                { x = x
                , y = y
                , depth =
                    depth
                        + (if M.truthy drop then
                            drop

                           else
                            0
                          )
                }
            , heading = 0
            }
        )
        (D.field "kind" D.string)
        (D.field "id" D.string)
        (D.field "x" D.float)
        (D.field "y" D.float)
        (zeroField "depth")
        (zeroField "sinkDepth")
        |> D.andThen (\found -> D.map (\heading -> { found | heading = heading }) (zeroField "heading"))


projectile : D.Decoder { id : Float, position : Point, heading : Maybe Float }
projectile =
    D.map3 (\id position heading -> { id = id, position = position, heading = heading })
        (D.field "id" D.float)
        pointDecoder
        (D.maybe (D.field "heading" D.float))


pictureDecoder : Event -> D.Decoder Picture
pictureDecoder event =
    D.map6
        (\boat heading time ships projectiles volleys ->
            let
                torpedo : Maybe Shot
                torpedo =
                    volleys
                        |> Maybe.withDefault []
                        |> List.filter (\shot -> shot.underwater && Just (toFloat shot.id) == event.shot)
                        |> List.head
                        |> Maybe.map
                            (\volley ->
                                let
                                    pose : Volleys.ShotPose
                                    pose =
                                        Volleys.fleetShotPose volley time
                                in
                                { position = { x = pose.x, y = pose.y, depth = pose.depth }, heading = Just pose.heading }
                            )
            in
            { boat = boat
            , heading = heading
            , vessel = List.filter (\vessel -> Just vessel.id == event.target) ships |> List.head
            , shot =
                case torpedo of
                    Just _ ->
                        torpedo

                    Nothing ->
                        projectiles
                            |> List.filter (\shot -> Just shot.id == event.shot)
                            |> List.head
                            |> Maybe.map (\shot -> { position = shot.position, heading = shot.heading })
            }
        )
        pointDecoder
        (D.field "heading" D.float)
        (D.field "time" D.float)
        (D.field "ships" (D.list shipDecoder))
        (D.field "projectiles" (D.list projectile))
        (D.maybe (D.at [ "battle", "volleys" ] (D.list Saves.volley)))


eventDecoder : D.Decoder Event
eventDecoder =
    D.map5 Event
        (D.field "kind" Replay.kindDecoder)
        (D.field "point" pointDecoder)
        (D.maybe (D.field "target" D.string))
        (D.maybe (D.field "heading" D.float))
        (D.maybe (D.field "shot" D.float))


encode : View -> E.Value
encode camera =
    E.object
        [ ( "focus", E.object [ ( "x", E.float camera.focus.x ), ( "y", E.float camera.focus.y ), ( "depth", E.float camera.focus.depth ) ] )
        , ( "yaw", E.float camera.yaw )
        , ( "pitch", E.float camera.pitch )
        , ( "distance", E.float camera.distance )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "event" eventDecoder
        |> D.andThen
            (\event ->
                D.map2 (\picture rotation -> view event picture rotation |> encode)
                    (D.field "frame" (pictureDecoder event))
                    (D.field "rotation" (D.map3 Rotation (D.field "yaw" D.float) (D.field "pitch" D.float) (D.field "zoom" D.float)))
            )


label : Kind -> String
label kind =
    case kind of
        Ground ->
            "Seafloor contact"

        Collision ->
            "Hull collision"

        Blast ->
            "Underwater blast"

        Torpedo ->
            "Torpedo impact"

        NearMiss ->
            "Torpedo near miss"

        Collapse ->
            "Hull implosion"

        Sinking ->
            "Ship slipping below the surface"


delay : Kind -> Float
delay kind =
    case kind of
        Ground ->
            1.2

        Collision ->
            1.2

        Blast ->
            5

        Torpedo ->
            3

        NearMiss ->
            0.15

        Collapse ->
            2

        Sinking ->
            1


metadata : E.Value
metadata =
    E.object
        [ ( "labels", E.object (List.map (\kind -> ( Replay.kindName kind, E.string (label kind) )) Replay.kinds) )
        , ( "delay", E.object (List.map (\kind -> ( Replay.kindName kind, E.float (delay kind) )) Replay.kinds) )
        , ( "lead", E.float 5 )
        , ( "aftermath", E.float 1.2 )
        ]
