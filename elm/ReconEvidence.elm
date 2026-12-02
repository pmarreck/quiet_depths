module ReconEvidence exposing (decoder)

{-| Archive eligibility, persisted photo identity and capture metadata.
The browser supplies the clock and performs the asynchronous image write.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "eligible" ->
                        D.map4 (\phase hasPacket sequence archived -> E.bool (eligible phase hasPacket sequence archived))
                            (D.field "phase" D.string)
                            (D.field "hasPacket" D.bool)
                            (D.field "sequence" D.float)
                            (D.oneOf [ D.field "archived" D.float, D.succeed (0 / 0) ])

                    "ready" ->
                        D.map2 (\now retry -> E.bool (M.notLess now retry))
                            (D.field "now" D.float)
                            (D.field "retry" D.float)

                    "archived" ->
                        D.map2 (\report entries -> E.bool (List.member (Just report) entries))
                            (D.field "report" fingerprint)
                            (D.field "photos" (D.list (D.maybe fingerprint)))

                    "caption" ->
                        D.field "night" D.bool
                            |> D.map
                                (\night ->
                                    E.string
                                        (if night then
                                            "CLASSIFIED · Night lights"

                                         else
                                            "CLASSIFIED · Surface reconnaissance"
                                        )
                                )

                    "retry" ->
                        D.field "now" D.float |> D.map (\now -> E.float (now + 5000))

                    _ ->
                        D.fail ("Unknown reconnaissance archive operation " ++ kind)
            )


eligible : String -> Bool -> Float -> Float -> Bool
eligible phase hasPacket sequence archived =
    phase == "complete" && hasPacket && not (sequence < archived || sequence == archived)


fingerprint : D.Decoder ( String, Float, Float )
fingerprint =
    D.map3 (\id seed takenAt -> ( id, seed, takenAt ))
        (D.field "reconId" D.string)
        (D.field "seed" D.float)
        (D.field "takenAt" D.float)
