module SimHarness.Criteria exposing (at, photo, rescue, sinking, tracking)

{-| Full criterion records for the compatibility facade. Legacy calls that
omit a criterion may use their fixed default; malformed supplied records fail.
-}

import Json.Decode as D
import PatrolCriteria
import SimHarness.Codec exposing (andMap, arg)


at : Int -> D.Decoder a -> a -> D.Decoder a
at index decoder fallback =
    D.maybe (arg index D.value)
        |> D.andThen
            (\present ->
                case present of
                    Nothing ->
                        D.succeed fallback

                    Just raw ->
                        case D.decodeValue decoder raw of
                            Ok value ->
                                D.succeed value

                            Err error ->
                                D.fail (D.errorToString error)
            )


photo : D.Decoder PatrolCriteria.PhotoCriteria
photo =
    D.succeed PatrolCriteria.PhotoCriteria
        |> andMap (D.field "framingDegrees" D.float)
        |> andMap (D.field "fewestPhotos" D.int)
        |> andMap (D.field "goalSpread" D.int)


tracking : D.Decoder PatrolCriteria.TrackingCriteria
tracking =
    D.succeed PatrolCriteria.TrackingCriteria
        |> andMap (D.field "listeningRange" D.float)
        |> andMap (D.field "quieterThan" D.float)
        |> andMap (D.field "deeperThan" D.float)
        |> andMap (D.field "shortestGoal" D.int)
        |> andMap (D.field "goalStep" D.int)
        |> andMap (D.field "goalSteps" D.int)


rescue : D.Decoder PatrolCriteria.RescueCriteria
rescue =
    D.succeed PatrolCriteria.RescueCriteria
        |> andMap (D.field "closestRange" D.float)
        |> andMap (D.field "farthestRange" D.float)
        |> andMap (D.field "depthTolerance" D.float)
        |> andMap (D.field "fastestKnots" D.float)
        |> andMap (D.field "assessmentSeconds" D.float)
        |> andMap (D.field "transferSeconds" D.float)
        |> andMap (D.field "returnSeconds" D.float)
        |> andMap (D.field "emptySiteChance" D.float)
        |> andMap (D.field "fewestSurvivors" D.int)
        |> andMap (D.field "survivorSpread" D.int)
        |> andMap (D.field "casualtyClockStart" D.float)
        |> andMap (D.field "firstLossDelay" D.float)
        |> andMap (D.field "firstLossSpread" D.float)
        |> andMap (D.field "laterLossDelay" D.float)
        |> andMap (D.field "laterLossSpread" D.float)
        |> andMap (D.field "sinking" (D.nullable sinking))


sinking : D.Decoder PatrolCriteria.SinkingCasualty
sinking =
    D.succeed PatrolCriteria.SinkingCasualty
        |> andMap (D.field "startDepth" D.float)
        |> andMap (D.field "settleSeconds" D.float)
        |> andMap (D.field "foundersAfter" D.float)
        |> andMap (D.field "foundersSpread" D.float)
        |> andMap (D.field "sinkRate" D.float)
        |> andMap (D.field "lostBelow" D.float)
