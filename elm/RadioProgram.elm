module RadioProgram exposing (decoder)

{-| Selection and framing of the radio excerpts. The browser fetches and
decodes the selected MP3 frames and owns any scheduled playback.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


frameBytes : Int
frameBytes =
    360


frameSeconds : Float
frameSeconds =
    1152 / 32000


seconds : Float
seconds =
    15


preroll : Float
preroll =
    3 * frameSeconds


windowFrames : Int
windowFrames =
    ceiling (seconds / frameSeconds) + 6


songs : List Int
songs =
    List.range 1 8


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "catalog" ->
                        D.succeed
                            (E.object
                                [ ( "songs", E.list E.int songs )
                                , ( "seconds", E.float seconds )
                                , ( "preroll", E.float preroll )
                                ]
                            )

                    "history" ->
                        D.map (List.filterMap identity >> List.filter (\id -> List.member id songs) >> List.reverse >> List.take 2 >> List.reverse >> E.list E.int)
                            (D.field "value" (D.list (D.maybe D.int)))

                    "song" ->
                        D.map2 song (D.field "choice" D.float) (D.field "recent" (D.list (D.maybe D.int)))

                    "window" ->
                        D.map2 window (D.field "bytes" D.float) (D.field "choice" D.float)

                    "play" ->
                        D.map play (D.field "time" D.float)

                    "stop" ->
                        D.map2 stop (D.field "time" D.float) (D.field "started" D.float)

                    _ ->
                        D.fail ("Unknown radio program " ++ kind)
            )


song : Float -> List (Maybe Int) -> E.Value
song choice recent =
    let
        eligible : List Int
        eligible =
            List.filter (\id -> not (List.member (Just id) recent)) songs

        index : Int
        index =
            floor (choice * toFloat (List.length eligible))
    in
    if 0 <= index && index < List.length eligible then
        List.drop index eligible |> List.head |> Maybe.map E.int |> Maybe.withDefault E.null

    else
        E.null


window : Float -> Float -> E.Value
window bytes choice =
    let
        starts : Int
        starts =
            floor (bytes / toFloat frameBytes) - windowFrames + 1
    in
    if starts < 1 then
        E.null

    else
        let
            start : Int
            start =
                floor (choice * toFloat starts) * frameBytes
        in
        E.object [ ( "start", E.int start ), ( "end", E.int (start + windowFrames * frameBytes) ) ]


play : Float -> E.Value
play time =
    E.object
        [ ( "level", E.float 0.14 )
        , ( "fadeIn", E.float (time + 1) )
        , ( "fadeOut", E.float (time + seconds - 1) )
        , ( "end", E.float (time + seconds) )
        , ( "ready", E.float (time + seconds + 20) )
        ]


stop : Float -> Float -> E.Value
stop time started =
    let
        age : Float
        age =
            time - started
    in
    E.object
        [ ( "level", E.float (0.14 * M.max 0 (M.min age (M.min 1 (seconds - age)))) )
        , ( "end", E.float (time + 0.025) )
        ]
