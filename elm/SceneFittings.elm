module SceneFittings exposing (decoder)

{-| The boat's visible fittings and surface ship lights and pennants.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SaveCodec exposing (andMap)


type alias Shot =
    { side : Maybe Int, age : Float, owner : Maybe String, launcher : Maybe String }


type alias Fittings =
    { planes : Float, rudder : Float, yaw : Float, elevation : Float, hatch : Bool, cavitation : Float, speed : Float }


type alias Light =
    { position : Point, color : Int, size : Float }


float : String -> D.Decoder Float
float field =
    D.field field D.float


point : D.Decoder Point
point =
    D.list D.float
        |> D.andThen
            (\values ->
                case values of
                    [ x, y, z ] ->
                        D.succeed ( x, y, z )

                    _ ->
                        D.fail "Invalid model coordinate"
            )


shot : D.Decoder Shot
shot =
    D.map4 Shot
        (D.maybe (D.field "tubeSide" D.int))
        (float "age")
        (D.maybe (D.field "owner" D.string))
        (D.maybe (D.field "launcher" D.string))


opening : Maybe String -> Int -> List Shot -> Float
opening launcher side shots =
    case shots of
        [] ->
            0

        candidate :: rest ->
            if candidate.side == Just side && candidate.age < 1.8 && fromLauncher launcher candidate then
                -(toFloat side) * 1.5 * M.min 1 ((1.8 - candidate.age) * 4)

            else
                opening launcher side rest


fromLauncher : Maybe String -> Shot -> Bool
fromLauncher id candidate =
    case id of
        Nothing ->
            candidate.owner == Just "player"

        Just _ ->
            candidate.launcher == id


fittings : D.Decoder Fittings
fittings =
    D.succeed Fittings
        |> andMap (float "planes")
        |> andMap (float "rudder")
        |> andMap (D.at [ "gun", "angle" ] D.float)
        |> andMap (D.at [ "gun", "elevation" ] D.float)
        |> andMap
            (D.map2
                (\mission active -> mission == "undersea-rescue" && Maybe.withDefault False active)
                (D.field "mission" D.string)
                (D.maybe (D.at [ "operation", "active" ] D.bool))
            )
        |> andMap (D.maybe (float "cavitation") |> D.map (Maybe.withDefault 0))
        |> andMap (float "speed")


fittingPose : Fittings -> E.Value
fittingPose parts =
    E.object
        [ ( "planes", E.float parts.planes )
        , ( "rudder", E.float (parts.rudder * 0.5) )
        , ( "yaw", E.float -(rad parts.yaw) )
        , ( "elevation", E.float (rad parts.elevation) )
        , ( "hatch"
          , E.float
                (if parts.hatch then
                    1.1

                 else
                    0
                )
          )
        , ( "cavitation", E.float parts.cavitation )
        , ( "bubbling", E.bool (parts.cavitation > 0.01) )
        , ( "trailLength", E.float (M.abs parts.speed * 1.4) )
        ]


encodeLight : Light -> E.Value
encodeLight lamp =
    E.object
        [ ( "position", E.list E.float (coordinates lamp.position) )
        , ( "color", E.int lamp.color )
        , ( "size", E.float lamp.size )
        ]


shipLights : Point -> Point -> E.Value
shipLights ( beam, y, z ) ( _, mastY, mastZ ) =
    E.list encodeLight
        [ Light ( -beam, y, z ) 0x00FF5C43 28
        , Light ( beam, y, z ) 0x006CFF9C 28
        , Light ( 0, mastY + 4, mastZ ) 0x00FFDDA5 36
        , Light ( 0, y + 2, z + 8 ) 0x00FFD493 25
        ]


flag : String -> E.Value
flag side =
    let
        ( color, points ) =
            if side == "friendly" then
                ( 0x00679ACF, [ 0, 3, 0, 1, 3, 10, 0.5, 0, 6, 0, 3, 0, 0.5, 0, 6, 0, -2, 0, 0, -2, 0, 0.5, 0, 6, 1, -2, 10 ] )

            else
                ( 0x00D98C43, [ 0, 3, 0, 1, 0.5, 10, 0, -2, 0 ] )
    in
    E.object [ ( "color", E.int color ), ( "positions", E.list E.float points ) ]


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "doors" ->
                        D.map2
                            (\launcher shots -> E.list (\side -> E.float (opening launcher side shots)) [ -1, 1 ])
                            (D.field "launcher" (D.nullable D.string))
                            (D.field "shots" (D.list shot))

                    "hull" ->
                        D.map fittingPose (D.field "state" fittings)

                    "shipLights" ->
                        D.map2 shipLights (D.field "bridge" point) (D.field "signal" point)

                    "pennant" ->
                        D.map flag (D.field "side" D.string)

                    "breach" ->
                        D.map
                            (\width ->
                                E.list E.float
                                    [ (if modBy 2 width == 0 then
                                        -1

                                       else
                                        1
                                      )
                                        * 4.98
                                    , 0.65
                                    , -12 + toFloat (modBy 5 width) * 3
                                    ]
                            )
                            (D.field "units" D.int)

                    "waterFlash" ->
                        D.map3
                            (\underwater blast flash ->
                                E.float
                                    (M.max (blast * 0.45)
                                        (flash
                                            * (if underwater then
                                                0.05

                                               else
                                                0.35
                                              )
                                        )
                                    )
                            )
                            (D.field "underwater" D.bool)
                            (float "blast")
                            (float "flash")

                    _ ->
                        D.fail ("Unknown scene fitting " ++ kind)
            )
