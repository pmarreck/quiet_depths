module StationGestures exposing (decoder)

{-| Interpret two touches as a scroll or a pinch. The first deliberate
movement locks the interpretation until the fingers lift.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Point =
    { x : Float, y : Float }


type alias Pair =
    { x : Float, y : Float, span : Float }


type Motion
    = Undecided
    | Scroll
    | Pinch


type alias Gesture =
    { pair : Pair, motion : Motion, factor : Float, scroll : Float }


center : Point -> Point -> Pair
center first second =
    { x = (first.x + second.x) / 2
    , y = (first.y + second.y) / 2
    , span = M.hypot2 (first.x - second.x) (first.y - second.y)
    }


recognize : Float -> Float -> Motion
recognize shift separation =
    if M.max shift separation < 5 then
        Undecided

    else if separation > shift then
        Pinch

    else
        Scroll


interpret : Pair -> Pair -> Motion -> Maybe Gesture
interpret prior current motion =
    let
        dy : Float
        dy =
            current.y - prior.y

        selected : Motion
        selected =
            case motion of
                Undecided ->
                    recognize (M.abs dy) (M.abs (current.span - prior.span))

                Scroll ->
                    Scroll

                Pinch ->
                    Pinch

        gesture : Float -> Maybe Gesture
        gesture factor =
            Just { pair = current, motion = selected, factor = factor, scroll = negate dy }
    in
    case selected of
        Undecided ->
            Nothing

        Scroll ->
            gesture (M.exp (negate dy * 0.009))

        Pinch ->
            gesture (M.max 2 current.span / M.max 2 prior.span)


pointDecoder : D.Decoder Point
pointDecoder =
    D.map2 Point (D.field "clientX" D.float) (D.field "clientY" D.float)


pairDecoder : D.Decoder Pair
pairDecoder =
    D.map3 Pair (D.field "x" D.float) (D.field "y" D.float) (D.field "span" D.float)


currentPair : D.Decoder Pair
currentPair =
    D.map2 center (D.field "first" pointDecoder) (D.field "second" pointDecoder)


motionDecoder : D.Decoder Motion
motionDecoder =
    D.nullable D.string
        |> D.andThen
            (\tag ->
                case tag of
                    Nothing ->
                        D.succeed Undecided

                    Just "scroll" ->
                        D.succeed Scroll

                    Just "pinch" ->
                        D.succeed Pinch

                    Just unknown ->
                        D.fail ("Unknown touch gesture " ++ unknown)
            )


encodePair : Pair -> E.Value
encodePair pair =
    E.object [ ( "x", E.float pair.x ), ( "y", E.float pair.y ), ( "span", E.float pair.span ) ]


encodeMotion : Motion -> E.Value
encodeMotion motion =
    case motion of
        Undecided ->
            E.null

        Scroll ->
            E.string "scroll"

        Pinch ->
            E.string "pinch"


encodeGesture : Gesture -> E.Value
encodeGesture gesture =
    E.object
        [ ( "pair", encodePair gesture.pair )
        , ( "kind", encodeMotion gesture.motion )
        , ( "factor", E.float gesture.factor )
        , ( "scroll", E.float gesture.scroll )
        ]


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "begin" ->
                        D.map encodePair currentPair

                    "move" ->
                        D.map3
                            (\prior current motion -> interpret prior current motion |> Maybe.map encodeGesture |> Maybe.withDefault E.null)
                            (D.field "prior" pairDecoder)
                            currentPair
                            (D.field "kind" motionDecoder)

                    _ ->
                        D.fail ("Unknown touch gesture operation " ++ mode)
            )
