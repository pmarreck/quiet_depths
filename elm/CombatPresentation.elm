module CombatPresentation exposing (decoder, frame)

{-| Aircraft, tracer segments, and visible impact effects sampled for the
same render frame as the torpedoes.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, Shape(..), coordinates, part)
import Sim.Coast as Coast
import Sim.FleetVolleys as Fleet
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SaveParts as Saves
import Sim.SurfaceMotion as Motion


type alias Round =
    { tracer : Bool, previous : Maybe Fleet.Position, position : Fleet.Position }


type alias Impact =
    { id : Float, position : Fleet.Position, time : Float, kind : String }


type alias Aircraft =
    { id : String, position : Fleet.Position, heading : Float, bank : Float, hull : Float }


type alias Picture =
    { time : Float, rounds : List Round, volleys : List Fleet.Volley, impacts : List Impact, aircraft : List Aircraft }


type alias Segment =
    ( Point, Point )


tracerLimit : Int
tracerLimit =
    192


impactLimit : Int
impactLimit =
    64


encodePoint : Point -> E.Value
encodePoint =
    E.list E.float << coordinates


position : D.Decoder Fleet.Position
position =
    D.map3 Fleet.Position (D.field "x" D.float) (D.field "y" D.float) (D.field "altitude" D.float)


scenePosition : Fleet.Position -> Point
scenePosition p =
    ( p.x, p.altitude, -p.y )


picture : D.Decoder Picture
picture =
    D.map5 Picture
        (D.field "time" D.float)
        (D.field "gunRounds"
            (D.list
                (D.map3 Round
                    (D.maybe (D.field "tracer" D.bool) |> D.map (Maybe.withDefault False))
                    (D.maybe (D.field "previous" position))
                    position
                )
            )
        )
        (D.map Fleet.activeVolleys (Fleet.shotsDecoder Saves.volley))
        (D.field "impacts" (D.list (D.map4 Impact (D.field "id" D.float) position (D.field "time" D.float) (D.field "kind" D.string))))
        (D.field "aircraft"
            (D.list
                (D.map5 Aircraft
                    (D.field "id" D.string)
                    position
                    (D.field "heading" D.float)
                    (D.maybe (D.field "bank" D.float) |> D.map (Maybe.withDefault 0))
                    (D.field "hull" D.float)
                )
            )
        )


roundSegment : Round -> Maybe Segment
roundSegment round =
    if round.tracer then
        Maybe.map (\previous -> ( scenePosition previous, scenePosition round.position )) round.previous

    else
        Nothing


volleySegment : Float -> Fleet.Volley -> Maybe Segment
volleySegment time volley =
    if volley.underwater then
        Nothing

    else
        let
            fraction : Float
            fraction =
                (time - volley.launched) / (volley.arrives - volley.launched)
        in
        if fraction < 0 || fraction > 1 then
            Nothing

        else
            let
                a : Fleet.Position
                a =
                    volley.from

                b : Fleet.Position
                b =
                    volley.to

                curve : Float
                curve =
                    if a.altitude > 0 && b.altitude > 0 then
                        18

                    else
                        0

                sample : Float -> Point
                sample t =
                    ( a.x + (b.x - a.x) * t
                    , a.altitude + (b.altitude - a.altitude) * t + 4 * curve * t * (1 - t)
                    , -a.y - (b.y - a.y) * t
                    )
            in
            Just ( sample (M.max 0 (fraction - 0.06)), sample fraction )


aircraft : Aircraft -> E.Value
aircraft plane =
    E.object
        [ ( "id", E.string plane.id )
        , ( "position", encodePoint (scenePosition plane.position) )
        , ( "yaw", E.float -(rad plane.heading) )
        , ( "roll"
          , E.float
                (if M.truthy plane.bank then
                    plane.bank

                 else
                    0
                )
          )
        , ( "onFire", E.bool (plane.hull <= 0) )
        ]


impact : (Float -> Float) -> Float -> Motion.Sea a -> Float -> Impact -> E.Value
impact exp time sea renderTime hit =
    let
        age : Float
        age =
            renderTime - hit.time

        p : Fleet.Position
        p =
            hit.position

        depth : Float
        depth =
            Motion.surfaceHeight p.x p.y time sea - p.altitude

        big : Bool
        big =
            hit.kind == "cookoff" || hit.kind == "relief-blast"

        collapse : Bool
        collapse =
            hit.kind == "collapse"

        gun : Bool
        gun =
            hit.kind == "splash"

        torpedo : Bool
        torpedo =
            hit.kind == "torpedo"

        major : Bool
        major =
            big || collapse || torpedo || hit.kind == "vapor"

        extent : Float
        extent =
            if big then
                34

            else if collapse then
                25

            else if major then
                19

            else
                5
    in
    E.object
        [ ( "id", E.float hit.id )
        , ( "position", encodePoint (scenePosition p) )
        , ( "age", E.float age )
        , ( "extent", E.float extent )
        , ( "ignite", E.bool (torpedo || hit.kind == "relief-blast") )
        , ( "showCloud", E.bool (not gun) )
        , ( "depth", E.float depth )
        , ( "splashAge", E.float (age - M.max 0 depth / 65) )
        , ( "splashExtent", E.float (extent * 0.95) )
        , ( "showSplash", E.bool (gun || (major && depth < 16)) )
        , ( "showFlash", E.bool (not gun && not torpedo) )
        , ( "flashColor"
          , E.int
                (if collapse then
                    0x00B9F5FF

                 else
                    0x00FFB35B
                )
          )
        , ( "flashScale", E.float (extent * (0.4 + 1.8 * exp (-age * 3))) )
        , ( "flashOpacity", E.float (exp (-age * 5)) )
        ]


encodeFrame : (Float -> Float) -> Picture -> Motion.Sea a -> Float -> E.Value
encodeFrame exp world sea time =
    E.object
        [ ( "aircraft", E.list aircraft world.aircraft )
        , ( "tracers"
          , E.list
                (\( front, rear ) -> E.list E.float (coordinates front ++ coordinates rear))
                (List.take tracerLimit (List.filterMap roundSegment world.rounds ++ List.filterMap (volleySegment world.time) world.volleys))
          )
        , ( "impacts", E.list (impact exp world.time sea time) (List.take impactLimit world.impacts) )
        ]


frame : (Float -> Float) -> D.Value -> E.Value
frame exp input =
    case D.decodeValue (frameDecoder exp) input of
        Ok value ->
            E.object [ ( "answer", value ) ]

        Err problem ->
            E.object [ ( "problem", E.string (D.errorToString problem) ) ]


frameDecoder : (Float -> Float) -> D.Decoder E.Value
frameDecoder exp =
    D.map3 (encodeFrame exp) (D.field "state" picture) (D.field "sea" Motion.seaDecoder) (D.field "time" D.float)


runway : E.Value
runway =
    let
        altitude : Float
        altitude =
            M.max 0 -(Coast.chartDepth Nothing -3200 3400) + 3

        markers : List Int
        markers =
            List.map (\i -> -220 + i * 35) (List.range 0 13)

        surface : ModelPlan.Part
        surface =
            part "" (Box ( 26, 0.8, 500 )) 0x00515650 ( 0, altitude, 0 )

        marker : Int -> ModelPlan.Part
        marker z =
            part "" (Box ( 1, 0.05, 12 )) 0x00CBC8AB ( 0, altitude + 0.45, toFloat z )

        hangar : Float -> ModelPlan.Part
        hangar index =
            part "" (Box ( 24, 13, 30 )) 0x00686D59 ( 55, altitude + 6, -100 + index * 45 )
    in
    E.object
        [ ( "position", encodePoint ( -3200, 0, -3400 ) )
        , ( "yaw", E.float -(rad 45) )
        , ( "parts", E.list ModelPlan.encode (surface :: List.map marker markers ++ List.map hangar [ 0, 1, 2 ]) )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "metadata" ->
                        D.succeed (E.object [ ( "tracerLimit", E.int tracerLimit ), ( "impactLimit", E.int impactLimit ), ( "runway", runway ) ])

                    _ ->
                        D.fail ("Unknown combat presentation " ++ kind)
            )
