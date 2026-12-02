module PatrolLaunch exposing (decoder)

{-| Values and follow-up actions when the browser starts or resumes a patrol.
The host loads storage and owns entropy, focus and dialog effects.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "chart" ->
                        D.map4 chart
                            (D.field "x" D.float)
                            (D.field "y" D.float)
                            (D.field "search" (D.nullable (D.oneOf [ D.field "located" D.bool, D.succeed False ])))
                            (D.field "area" D.value)

                    "seed" ->
                        D.map2 seed
                            (D.field "fresh" D.int)
                            (D.field "previous" (D.nullable D.int))

                    "briefingClosed" ->
                        D.map3 briefingClosed
                            (D.field "started" D.bool)
                            (D.field "resultShown" D.bool)
                            (D.field "status" D.string)

                    "scopeFallback" ->
                        D.map4
                            (\started replaying view health ->
                                E.bool (started && not replaying && view == "scope" && M.isZero health)
                            )
                            (D.field "started" D.bool)
                            (D.field "replaying" D.bool)
                            (D.field "view" D.string)
                            (D.field "health" D.float)

                    _ ->
                        D.fail ("Unknown patrol launch reading " ++ kind)
            )


chart : Float -> Float -> Maybe Bool -> E.Value -> E.Value
chart x y search area =
    E.object
        [ ( "x", E.float x )
        , ( "y", E.float y )
        , ( "zoom"
          , E.float
                (if search == Just False then
                    0.4

                 else
                    1
                )
          )
        , ( "follow", E.bool True )
        , ( "reconArea", area )
        ]


seed : Int -> Maybe Int -> E.Value
seed fresh previous =
    E.int
        (if previous == Just fresh then
            Bitwise.shiftRightZfBy 0 (fresh + 1)

         else
            fresh
        )


briefingClosed : Bool -> Bool -> String -> E.Value
briefingClosed started resultShown status =
    E.string
        (if not started then
            "focus"

         else if resultShown then
            "reopen"

         else if status /= "patrol" then
            "report"

         else
            "resume"
        )
