module SceneLighting exposing (frame)

{-| The waterline, fog and lights for the active render camera.
The browser supplies the camera's world position after applying the mount.
-}

import Json.Decode as D
import Json.Encode as E
import ModelPlan exposing (Point, coordinates)
import SeaShading
import Sim.Math as M
import Sim.SurfaceMotion as Motion


type alias Sky =
    { cloud : Float, daylight : Float, fog : Float, sunAltitude : Float, waveScale : Float, opticalRange : Float, moonLight : Float, flash : Float }


type alias View =
    { station : String, orbitDistance : Float, camera : Point, boatDepth : Float, time : Float }


type alias Fog =
    { base : Int, add : Point, tint : Int, tintWeight : Float, mistWeight : Float }


type alias Light =
    { fog : Fog, ambient : Float, sun : Float, beam : Float }


sky : D.Decoder Sky
sky =
    D.map8 Sky
        (D.field "cloud" D.float)
        (D.field "daylight" D.float)
        (D.field "fog" D.float)
        (D.field "sunAltitude" D.float)
        (D.field "waveScale" D.float)
        (D.field "opticalRange" D.float)
        (D.field "moonLight" D.float)
        (D.field "flash" D.float)


view : D.Decoder View
view =
    D.map5 View
        (D.field "view" D.string)
        (D.maybe (D.field "distance" D.float) |> D.map (Maybe.withDefault 0))
        (D.field "camera" (D.map3 (\x y z -> ( x, y, z )) (D.field "x" D.float) (D.field "y" D.float) (D.field "z" D.float)))
        (D.field "depth" D.float)
        (D.field "time" D.float)


plan : View -> Sky -> Motion.Sea a -> E.Value
plan lens climate sea =
    let
        ( x, y, z ) =
            lens.camera

        depth : Float
        depth =
            Motion.surfaceHeight x -z lens.time sea - y

        underwater : Bool
        underwater =
            if lens.station == "scope" then
                depth >= -0.15

            else
                depth > 0

        replay : Bool
        replay =
            lens.station == "replay"

        light : Light
        light =
            if underwater then
                let
                    attenuation : SeaShading.ColumnLight
                    attenuation =
                        SeaShading.columnLight depth climate.daylight climate.cloud climate.sunAltitude
                in
                Light
                    (Fog 0x00040B1C ( attenuation.red * 0.025, attenuation.green * 0.24, attenuation.blue * 0.43 ) 0 0 0)
                    (0.025 + 0.8 * (attenuation.red + attenuation.green + 2 * attenuation.blue) / 4)
                    (0.52 * attenuation.blue * (1 - climate.cloud * 0.8))
                    attenuation.direct

            else
                Light
                    (Fog 0x00061022
                        ( 0, 0, 0 )
                        (if climate.cloud > 0.6 then
                            0x00526373

                         else
                            0x0098B9CE
                        )
                        climate.daylight
                        (if climate.fog > 0 then
                            climate.fog * 0.85

                         else
                            0
                        )
                    )
                    (0.15 + 1.8 * climate.daylight)
                    (2.7 * climate.daylight * (1 - climate.cloud * 0.7))
                    0

        ambient : Float
        ambient =
            if replay && underwater then
                M.max 0.52 light.ambient

            else
                light.ambient

        causticBlur : Float
        causticBlur =
            M.clamp 0 1 ((lens.boatDepth - 5) / 10)

        causticStrength : Float
        causticStrength =
            let
                sunlight : SeaShading.ColumnLight
                sunlight =
                    SeaShading.columnLight 0 climate.daylight climate.cloud climate.sunAltitude
            in
            sunlight.direct * 0.63 * (1 - causticBlur ^ 2 * (3 - 2 * causticBlur))

        flash : Float
        flash =
            climate.flash
                * (if underwater then
                    0.2

                   else
                    2
                  )

        density : Float
        density =
            if underwater then
                if replay then
                    M.min 0.006 (0.6 / lens.orbitDistance)

                else
                    0.009

            else
                1.1 / climate.opticalRange
    in
    E.object
        [ ( "depth", E.float depth )
        , ( "underwater", E.bool underwater )
        , ( "fog"
          , E.object
                [ ( "base", E.int light.fog.base )
                , ( "add", E.list E.float (coordinates light.fog.add) )
                , ( "tint", E.int light.fog.tint )
                , ( "tintWeight", E.float light.fog.tintWeight )
                , ( "mistWeight", E.float light.fog.mistWeight )
                , ( "density", E.float density )
                ]
          )
        , ( "causticTime", E.float (lens.time * (0.7 + climate.waveScale * 0.2)) )
        , ( "causticStrength", E.float causticStrength )
        , ( "causticBlur", E.float causticBlur )
        , ( "beam", E.float light.beam )
        , ( "ambient", E.float (ambient + flash) )
        , ( "sun", E.float light.sun )
        , ( "moon"
          , E.float
                (climate.moonLight
                    * (if underwater then
                        0.025

                       else
                        0.28
                      )
                )
          )
        , ( "sunColor"
          , E.int
                (if underwater then
                    0x009AC9FF

                 else
                    0x00FFD6A0
                )
          )
        , ( "ambientColor"
          , E.int
                (if underwater then
                    0x00A2C9F0

                 else
                    0x00D4D9C8
                )
          )
        , ( "sprayBrightness", E.float (0.2 + 0.8 * climate.daylight + climate.flash) )
        ]


decoder : D.Decoder E.Value
decoder =
    D.map3 plan view (D.field "sea" sky) (D.field "sea" Motion.seaDecoder)


frame : D.Value -> E.Value
frame input =
    case D.decodeValue decoder input of
        Ok answer ->
            E.object [ ( "answer", answer ) ]

        Err failure ->
            E.object [ ( "problem", E.string (D.errorToString failure) ) ]
