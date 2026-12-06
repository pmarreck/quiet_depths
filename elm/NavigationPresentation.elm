module NavigationPresentation exposing (decoder)

import Json.Decode as D
import Json.Encode as E
import Sim.Greybank as Greybank exposing (Point)
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.NavigationMarks as Marks exposing (Kind(..), Mark)
import Sim.SurfaceMotion as Motion


point : Point -> E.Value
point p =
    E.list E.float [ p.x, p.y ]


encodeMark : Mark -> E.Value
encodeMark mark =
    E.object
        [ ( "name", E.string mark.name )
        , ( "point", point mark.point )
        , ( "bell", E.bool mark.bell )
        , ( "kind"
          , E.string
                (case mark.kind of
                    Nun ->
                        "nun"

                    Can ->
                        "can"

                    SafeWater ->
                        "safe-water"
                )
          )
        ]


type alias Listener =
    { x : Float, y : Float, depth : Float, heading : Float }


sound : String -> Point -> Float -> Listener -> Maybe E.Value
sound kind p range listener =
    let
        travel : Float
        travel =
            Mechanics.distance listener p
    in
    if range <= travel || 12 < listener.depth then
        Nothing

    else
        let
            hearing : Float
            hearing =
                (1 - travel / range) ^ 2 / (1 + M.max 0 (listener.depth - 2) * 0.25)

            pan : Float
            pan =
                sin (Mechanics.rad (Mechanics.delta (Mechanics.bearing listener p) listener.heading)) * 0.72
        in
        Just (E.object [ ( "kind", E.string kind ), ( "gain", E.float hearing ), ( "pan", E.float pan ) ])


type alias Clock =
    { previous : Float, time : Float }


crossed : Clock -> Float -> Float -> Maybe Float
crossed clock period offset =
    let
        time : Float
        time =
            toFloat (floor ((clock.time - offset) / period)) * period + offset
    in
    if clock.previous < time then
        Just time

    else
        Nothing


effects : Clock -> Listener -> Motion.Sea a -> Float -> E.Value
effects clock listener sea fog =
    let
        bell : Int -> Mark -> Maybe E.Value
        bell index mark =
            if mark.bell then
                crossed clock 8 (toFloat index * 1.47)
                    |> Maybe.andThen
                        (\time ->
                            let
                                p : Point
                                p =
                                    mark.point

                                crest : Float
                                crest =
                                    Motion.surfaceHeight p.x p.y time sea

                                prior : Float
                                prior =
                                    Motion.surfaceHeight p.x p.y (time - 0.48) sea
                            in
                            if 0.065 < M.abs (crest - prior) then
                                sound "bell" p 520 listener

                            else
                                Nothing
                        )

            else
                Nothing

        horn : Maybe E.Value
        horn =
            if 0.55 < fog then
                crossed clock 36 8 |> Maybe.andThen (\_ -> sound "foghorn" Marks.lighthouse 4400 listener)

            else
                Nothing
    in
    E.list identity (List.filterMap identity (horn :: List.indexedMap bell Marks.marks))


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "layout" ->
                        D.succeed
                            (E.object
                                [ ( "harbor", point Greybank.navalBase )
                                , ( "lighthouse", point Marks.lighthouse )
                                , ( "marks", E.list encodeMark Marks.marks )
                                ]
                            )

                    "sounds" ->
                        D.map4 effects
                            (D.map2 Clock (D.field "previous" D.float) (D.field "time" D.float))
                            (D.field "observer"
                                (D.map4 Listener (D.field "x" D.float) (D.field "y" D.float) (D.field "depth" D.float) (D.field "heading" D.float))
                            )
                            (D.field "sea" Motion.seaDecoder)
                            (D.at [ "sea", "fog" ] D.float)

                    _ ->
                        D.fail ("Unknown navigation presentation " ++ kind)
            )
