module ReplayGestures exposing (move, wheel, zoom)

{-| Update the replay camera from a drag, a pinch, or a zoom order.
The browser tracks pointer positions and dispatches the gestures.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Pointer =
    { x : Float, y : Float }


type alias Rotation =
    { yaw : Float, pitch : Float, zoom : Float }


zoomBy : Float -> Float -> Float
zoomBy factor value =
    M.clamp 0.45 2.4 (value * factor)


distance : Pointer -> Pointer -> Float
distance a b =
    M.hypot2 (a.x - b.x) (a.y - b.y)


rotate : Rotation -> Pointer -> Pointer -> Maybe Pointer -> Rotation
rotate state prior current anchor =
    case anchor of
        Nothing ->
            { state
                | yaw = M.remainder (state.yaw + (current.x - prior.x) * 0.008) (pi * 2)
                , pitch = M.clamp -1.28 1.28 (state.pitch + (current.y - prior.y) * 0.008)
            }

        Just stationary ->
            let
                initial : Float
                initial =
                    distance prior stationary

                dragged : Float
                dragged =
                    distance current stationary
            in
            if initial > 2 && dragged > 2 then
                { state | zoom = zoomBy (initial / dragged) state.zoom }

            else
                state


pointerDecoder : D.Decoder Pointer
pointerDecoder =
    D.map2 Pointer (D.field "x" D.float) (D.field "y" D.float)


rotationDecoder : D.Decoder Rotation
rotationDecoder =
    D.map3 Rotation (D.field "yaw" D.float) (D.field "pitch" D.float) (D.field "zoom" D.float)


encode : Rotation -> E.Value
encode state =
    E.object [ ( "yaw", E.float state.yaw ), ( "pitch", E.float state.pitch ), ( "zoom", E.float state.zoom ) ]


move : D.Decoder E.Value
move =
    D.map4 (\state prior current anchor -> rotate state prior current anchor |> encode)
        (D.field "rotation" rotationDecoder)
        (D.field "prior" pointerDecoder)
        (D.field "current" pointerDecoder)
        (D.field "anchor" (D.nullable pointerDecoder))


zoom : D.Decoder E.Value
zoom =
    D.map2 (\factor value -> E.float (zoomBy factor value)) (D.field "factor" D.float) (D.field "zoom" D.float)


wheel : D.Decoder E.Value
wheel =
    D.field "delta" D.float |> D.map (wheelScale M.exp >> E.float)


wheelScale : (Float -> Float) -> Float -> Float
wheelScale exponential delta =
    exponential (delta * 0.001)
