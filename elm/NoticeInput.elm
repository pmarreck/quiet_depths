module NoticeInput exposing (decoder)

{-| Combines the live station context and the worker's notice readings for the
ticker. The decoded packet stays independent of the mutable browser mirror.
-}

import Json.Decode as D
import Json.Encode as E


decoder : D.Decoder E.Value
decoder =
    record
        [ ( "context", context )
        , ( "facts", facts )
        ]


context : D.Decoder E.Value
context =
    record
        [ ( "status", D.at [ "patrol", "status" ] D.value )
        , ( "blackout", D.field "blackout" D.value )
        , ( "opticalActive", D.field "opticalActive" D.value )
        , ( "soundOn", D.field "soundOn" D.value )
        , ( "showSuspicion", difficulty "showSuspicion" )
        , ( "airSupport", difficulty "airSupport" )
        , ( "view", D.field "view" D.value )
        , ( "rate", D.field "rate" D.value )
        , ( "paused", D.field "paused" D.value )
        , ( "time", D.at [ "patrol", "time" ] D.value )
        , ( "startHour", D.at [ "patrol", "environment", "startHour" ] D.value )
        , ( "heading", number "heading" )
        , ( "targetHeading", number "targetHeading" )
        , ( "speed", number "speed" )
        , ( "x", number "x" )
        , ( "y", number "y" )
        , ( "strike", D.at [ "patrol", "lightning" ] (D.list D.value) |> D.map (List.foldl always E.null) )
        ]


difficulty : String -> D.Decoder E.Value
difficulty field =
    D.maybe (D.at [ "patrol", "difficulty", field ] D.bool)
        |> D.map (Maybe.withDefault True >> E.bool)


number : String -> D.Decoder E.Value
number field =
    D.maybe (D.at [ "patrol", field ] D.float)
        |> D.map (Maybe.withDefault (0 / 0) >> E.float)


facts : D.Decoder E.Value
facts =
    record
        [ ( "threats", D.at [ "watch", "threats" ] (D.list threat) |> D.map (E.list identity) )
        , ( "hazards", D.at [ "notices", "hazards" ] (D.list notice) |> D.map (E.list identity) )
        , ( "transmission", D.field "transmission" D.value )
        , ( "damage", D.at [ "notices", "damage" ] (D.list notice) |> D.map (E.list identity) )
        , ( "suspicion", D.at [ "notices", "detectionPercent" ] D.value )
        , ( "suspicionLabel", D.at [ "watch", "suspicion" ] D.value )
        , ( "fleet", D.at [ "notices", "fleet" ] (D.nullable notice) |> D.map (Maybe.withDefault E.null) )
        , ( "hailRequested", D.at [ "notices", "hail" ] D.value )
        , ( "hail", D.at [ "lamp", "hail" ] D.value )
        , ( "telegram", D.at [ "notices", "telegram" ] (D.nullable notice) |> D.map (Maybe.withDefault E.null) )
        , ( "air", D.at [ "notices", "air" ] (D.nullable notice) |> D.map (Maybe.withDefault E.null) )
        , ( "reports", D.at [ "notices", "reports" ] (D.list notice) |> D.map (E.list identity) )
        ]


notice : D.Decoder E.Value
notice =
    record
        [ ( "id", D.field "id" D.value )
        , ( "text", D.field "text" D.value )
        , ( "critical", D.maybe (D.field "critical" D.value) |> D.map (Maybe.withDefault E.null) )
        ]


threat : D.Decoder E.Value
threat =
    record
        [ ( "id", D.field "id" D.value )
        , ( "arrival", D.field "arrival" D.value )
        ]


record : List ( String, D.Decoder E.Value ) -> D.Decoder E.Value
record =
    List.foldr (\( name, read ) rest -> D.map2 (\value fields -> ( name, value ) :: fields) read rest) (D.succeed [])
        >> D.map E.object
