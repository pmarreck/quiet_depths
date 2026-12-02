module StationGeometry exposing (decoder, opticalZoomLimit, orbitFov, orbitLimits)

{-| Chart coordinates and camera geometry shared by station controls,
saved preferences and the renderer.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import UiNavigation as Navigation exposing (View(..))
import UiStation exposing (Station(..))
import UiText exposing (wrapHeading)


type alias Point =
    { x : Float, y : Float }


type alias Size =
    { width : Float, height : Float }


type alias Chart =
    { x : Float, y : Float, zoom : Float, follow : Bool }


type alias Transform =
    { cx : Float, cy : Float, scale : Float }


type alias Angle =
    { yaw : Float, pitch : Float }


type alias OrbitPose =
    { yaw : Float, pitch : Float, distance : Float }


orbitLimits : { minimum : Float, followingMinimum : Float, maximum : Float, pitch : Float }
orbitLimits =
    { minimum = 37, followingMinimum = 8, maximum = 120, pitch = 1.28 }


opticalZoomLimit : View -> Float
opticalZoomLimit view =
    case view of
        StationView Tower ->
            48

        StationView Scope ->
            4

        StationView Gun ->
            5

        _ ->
            1


center : Chart -> Point -> Point
center chart boat =
    if chart.follow then
        boat

    else
        { x = chart.x, y = chart.y }


transform : Chart -> Size -> Point -> Transform
transform chart window boat =
    let
        at : Point
        at =
            center chart boat

        scale : Float
        scale =
            M.min window.width window.height / 12500 * chart.zoom
    in
    { cx = window.width * 0.52 - at.x * scale
    , cy = window.height * 0.51 + at.y * scale
    , scale = scale
    }


worldPoint : Transform -> Point -> Point
worldPoint chart point =
    { x = (point.x - chart.cx) / chart.scale, y = negate (point.y - chart.cy) / chart.scale }


pan : Chart -> Point -> Size -> Point -> Chart
pan chart delta window boat =
    let
        at : Point
        at =
            center chart boat

        projection : Transform
        projection =
            transform chart window boat
    in
    { chart | x = at.x - delta.x / projection.scale, y = at.y + delta.y / projection.scale, follow = False }


zoom : Chart -> Float -> Point -> Size -> Point -> Chart
zoom chart factor pointer window boat =
    let
        at : Point
        at =
            center chart boat

        next : Chart
        next =
            { chart | x = at.x, y = at.y, follow = False, zoom = M.clamp 0.25 128 (chart.zoom * factor) }

        before : Point
        before =
            worldPoint (transform chart window boat) pointer

        after : Point
        after =
            worldPoint (transform next window boat) pointer
    in
    { next | x = next.x + (before.x - after.x), y = next.y + (before.y - after.y) }


compass : Point -> Size -> Float -> Maybe Int
compass pointer window actualHeading =
    let
        dx : Float
        dx =
            pointer.x - window.width / 2

        dy : Float
        dy =
            pointer.y - window.height / 2
    in
    if M.hypot2 dx dy < M.min window.width window.height / 2 * 0.5 then
        Nothing

    else
        Just (modBy 360 (round (wrapHeading (actualHeading + atan2 dx (negate dy) * 180 / pi))))


screen : D.Decoder Size
screen =
    D.map2 Size (D.field "w" D.float) (D.field "h" D.float)


pointDecoder : D.Decoder Point
pointDecoder =
    D.map2 Point (D.field "x" D.float) (D.field "y" D.float)


chartDecoder : D.Decoder Chart
chartDecoder =
    D.map4 Chart (D.field "x" D.float) (D.field "y" D.float) (D.field "zoom" D.float) (D.field "follow" D.bool)


angleDecoder : D.Decoder Angle
angleDecoder =
    D.map2 Angle (D.field "yaw" D.float) (D.field "pitch" D.float)


orbitDecoder : D.Decoder OrbitPose
orbitDecoder =
    D.map3 OrbitPose (D.field "yaw" D.float) (D.field "pitch" D.float) (D.field "distance" D.float)


encodePoint : Point -> E.Value
encodePoint point =
    E.object [ ( "x", E.float point.x ), ( "y", E.float point.y ) ]


encodeChart : Chart -> E.Value
encodeChart chart =
    E.object [ ( "x", E.float chart.x ), ( "y", E.float chart.y ), ( "zoom", E.float chart.zoom ), ( "follow", E.bool chart.follow ) ]


encodeOrbit : OrbitPose -> E.Value
encodeOrbit orbit =
    E.object [ ( "yaw", E.float orbit.yaw ), ( "pitch", E.float orbit.pitch ), ( "distance", E.float orbit.distance ) ]


orbitFov : Float -> Float
orbitFov aspect =
    2 * atan (tan (rad 28) / M.min 1 aspect) / rad 1


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "heading" ->
                        D.map (wrapHeading >> E.float) (D.field "heading" D.float)

                    "relative" ->
                        D.map2 (\reference bearing -> E.float (wrapHeading (bearing - reference))) (D.field "reference" D.float) (D.field "bearing" D.float)

                    "scopeBearing" ->
                        D.map2 (\heading angle -> E.float (wrapHeading (heading + angle))) (D.field "heading" D.float) (D.field "scopeAngle" D.float)

                    "optical" ->
                        D.map (Navigation.fromKey >> Maybe.map opticalZoomLimit >> Maybe.withDefault 1 >> E.float) (D.field "view" D.string)

                    "orbitLimits" ->
                        D.succeed
                            (E.object
                                [ ( "minimum", E.float orbitLimits.minimum )
                                , ( "followingMinimum", E.float orbitLimits.followingMinimum )
                                , ( "maximum", E.float orbitLimits.maximum )
                                , ( "pitch", E.float orbitLimits.pitch )
                                ]
                            )

                    "storedOrbit" ->
                        D.map (Maybe.map (\orbit -> encodeOrbit { orbit | distance = M.max orbitLimits.minimum orbit.distance }) >> Maybe.withDefault E.null) (D.field "orbit" (D.nullable orbitDecoder))

                    "initialOrbit" ->
                        D.map (\heading -> encodeOrbit { yaw = rad (heading + 146), pitch = -0.08, distance = 72 }) (D.field "heading" D.float)

                    "orbitFov" ->
                        D.map (E.float << orbitFov) (D.field "aspect" D.float)

                    "orbitDrag" ->
                        D.map2
                            (\orbit delta ->
                                E.object
                                    [ ( "yaw", E.float (M.remainder (orbit.yaw + delta.x * 0.008) (2 * pi)) )
                                    , ( "pitch", E.float (M.clamp (negate orbitLimits.pitch) orbitLimits.pitch (orbit.pitch + delta.y * 0.008)) )
                                    ]
                            )
                            (D.field "orbit" angleDecoder)
                            (D.field "delta" pointDecoder)

                    "camera" ->
                        D.map3
                            (\heading pitch roll -> E.object [ ( "x", E.float pitch ), ( "y", E.float (negate (rad (wrapHeading heading))) ), ( "z", E.float roll ), ( "order", E.string "YXZ" ) ])
                            (D.field "heading" D.float)
                            (D.field "pitch" D.float)
                            (D.field "roll" D.float)

                    "chartTransform" ->
                        D.map3
                            (\chart window boat ->
                                let
                                    projection : Transform
                                    projection =
                                        transform chart window boat
                                in
                                E.object [ ( "cx", E.float projection.cx ), ( "cy", E.float projection.cy ), ( "scale", E.float projection.scale ) ]
                            )
                            (D.field "chart" chartDecoder)
                            screen
                            (D.field "boat" pointDecoder)

                    "chartWorld" ->
                        D.map4 (\chart window boat point -> encodePoint (worldPoint (transform chart window boat) point))
                            (D.field "chart" chartDecoder)
                            screen
                            (D.field "boat" pointDecoder)
                            (D.field "point" pointDecoder)

                    "pan" ->
                        D.map4 (\chart delta window boat -> encodeChart (pan chart delta window boat))
                            (D.field "chart" chartDecoder)
                            (D.field "delta" pointDecoder)
                            screen
                            (D.field "boat" pointDecoder)

                    "zoom" ->
                        D.map5 (\chart factor point window boat -> encodeChart (zoom chart factor point window boat))
                            (D.field "chart" chartDecoder)
                            (D.field "factor" D.float)
                            (D.field "point" pointDecoder)
                            screen
                            (D.field "boat" pointDecoder)

                    "compass" ->
                        D.map3 (\point window heading -> compass point window heading |> Maybe.map E.int |> Maybe.withDefault E.null)
                            (D.field "point" pointDecoder)
                            screen
                            (D.field "heading" D.float)

                    _ ->
                        D.fail ("Unknown station geometry " ++ mode)
            )
