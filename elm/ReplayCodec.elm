module ReplayCodec exposing (decoder)

{-| The recorder's numeric tags, world digest, and sampling policy. Its host
provides JSON semantics and samples the browser's own numeric primitives.
-}

import Array
import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.PatrolOrders as Orders
import Sim.Text as Text


marker : String
marker =
    "\u{0000}"


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "metadata" ->
                        D.succeed metadata

                    "number" ->
                        D.map taggedNumber (D.field "value" D.float)

                    "parse" ->
                        D.map parseTag (D.field "text" D.string)

                    "sample" ->
                        D.map2 (\call steps -> E.bool (sampled call steps)) (D.field "call" D.string) (D.field "steps" D.int)

                    "digest" ->
                        D.map
                            (\text ->
                                let
                                    units : Array.Array Int
                                    units =
                                        Array.fromList (Text.codeUnits text)
                                in
                                E.float (digest M.imul (\index -> Array.get index units |> Maybe.withDefault 0) (Array.length units))
                            )
                            (D.field "text" D.string)

                    "fingerprint" ->
                        D.succeed fingerprintInputs

                    _ ->
                        D.fail ("Unknown replay codec " ++ kind)
            )


metadata : E.Value
metadata =
    let
        entry : Maybe String -> String -> E.Value
        entry parent field =
            E.list identity
                [ E.string (Maybe.map (\name -> name ++ "." ++ field) parent |> Maybe.withDefault field)
                , Maybe.map E.string parent |> Maybe.withDefault E.null
                , E.string field
                ]
    in
    E.object
        [ ( "marker", E.string marker )
        , ( "makers", E.list E.string [ "createGame", "restore" ] )
        , ( "places"
          , E.list identity
                (List.map (entry Nothing) Orders.fields.boat
                    ++ List.map (entry (Just "gun")) Orders.fields.gun
                    ++ List.map (entry (Just "drone")) Orders.fields.drone
                )
          )
        ]


taggedNumber : Float -> E.Value
taggedNumber value =
    if M.isZero value && 1 / value < 0 then
        E.string (marker ++ "-0")

    else
        E.string (marker ++ String.fromFloat value)


parseTag : String -> E.Value
parseTag text =
    if String.startsWith (marker ++ marker) text then
        E.string (String.dropLeft 1 text)

    else if String.startsWith marker text then
        case String.dropLeft 1 text of
            "-0" ->
                E.float (-1 / (1 / 0))

            "NaN" ->
                E.float (0 / 0)

            "Infinity" ->
                E.float (1 / 0)

            "-Infinity" ->
                E.float (-1 / 0)

            _ ->
                E.string text

    else
        E.string text


sampled : String -> Int -> Bool
sampled call steps =
    call /= "step" || modBy 30 steps == 0


{-| The cyrb53 digest over native UTF-16 code units. The runtime formats
the resulting exact nonnegative integer in base 36.
-}
digest : (Int -> Int -> Int) -> (Int -> Int) -> Int -> Float
digest multiply unit count =
    let
        collect : Int -> Int -> Int -> Int -> Float
        collect index remaining first second =
            if remaining == 0 then
                let
                    low : Int
                    low =
                        Bitwise.xor
                            (multiply (Bitwise.xor first (Bitwise.shiftRightZfBy 16 first)) 2246822507)
                            (multiply (Bitwise.xor second (Bitwise.shiftRightZfBy 13 second)) 3266489909)

                    high : Int
                    high =
                        Bitwise.xor
                            (multiply (Bitwise.xor second (Bitwise.shiftRightZfBy 16 second)) 2246822507)
                            (multiply (Bitwise.xor low (Bitwise.shiftRightZfBy 13 low)) 3266489909)
                in
                4294967296 * toFloat (Bitwise.and 2097151 high) + toFloat (Bitwise.shiftRightZfBy 0 low)

            else
                let
                    code : Int
                    code =
                        unit index
                in
                collect
                    (index + 1)
                    (remaining - 1)
                    (multiply (Bitwise.xor first code) 2654435761)
                    (multiply (Bitwise.xor second code) 1597334677)
    in
    collect 0 count 0xDEADBEEF 0x41C6CE57


fingerprintInputs : E.Value
fingerprintInputs =
    let
        point : Int -> E.Value
        point index =
            let
                i : Float
                i =
                    toFloat index
            in
            E.list E.float [ sin (i * 12.9898) * 437.5453, i * 0.73 - 150 ]
    in
    E.list point (List.range 1 400)
