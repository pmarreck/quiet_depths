module FramePlan exposing (decoder)

{-| Decisions made while presenting a patrol frame. The browser owns its
animation request, asynchronous worker call and native rendering effects.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import UiText exposing (wrapHeading)


elapsed : Float -> Float -> Float
elapsed now previous =
    M.clamp 0 0.5 ((now - previous) / 1000)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "elapsed" ->
                        D.map2 (\now previous -> E.float (elapsed now previous)) (D.field "now" D.float) (D.field "previous" D.float)

                    "observe" ->
                        D.map6 observation
                            (D.field "view" D.string)
                            (D.field "feed" D.bool)
                            (D.field "trigger" D.bool)
                            (D.field "gunBusy" D.bool)
                            (D.field "heading" D.float)
                            (D.field "look" sights)

                    "ending" ->
                        D.map2 ending (D.field "status" D.string) (D.field "lossPlayed" D.bool)

                    "result" ->
                        D.map7 result
                            (D.field "ended" D.bool)
                            (D.field "cookoff" D.bool)
                            (D.field "visible" D.bool)
                            (D.field "pending" D.bool)
                            (D.field "time" D.float)
                            (D.field "clock" D.float)
                            (D.field "dt" D.float)

                    "shock" ->
                        D.map3 shock (D.field "shaking" D.bool) (D.field "amount" D.float) (D.field "clock" D.float)

                    "refresh" ->
                        D.map4 refresh
                            (D.field "time" D.float)
                            (D.field "lastUi" D.float)
                            (D.field "lastSave" D.float)
                            (D.field "modal" D.bool)

                    _ ->
                        D.fail ("Unknown frame plan " ++ kind)
            )


type alias Sights =
    { scope : Float, gun : Float, tower : Float, drone : Float, elevation : Float }


sights : D.Decoder Sights
sights =
    D.map5 Sights
        (D.field "scope" D.float)
        (D.field "gun" D.float)
        (D.field "tower" D.float)
        (D.field "drone" D.float)
        (D.field "elevation" D.float)


observation : String -> Bool -> Bool -> Bool -> Float -> Sights -> E.Value
observation view feed trigger busy heading look =
    let
        bearing : Float
        bearing =
            case view of
                "drone" ->
                    look.drone

                "gun" ->
                    heading + look.gun

                "tower" ->
                    heading + look.tower

                _ ->
                    wrapHeading (heading + look.scope)

        seen : E.Value
        seen =
            if feed && List.member view [ "scope", "gun", "tower", "drone" ] then
                E.string view

            else
                E.null

        fire : E.Value
        fire =
            if view == "gun" && trigger && feed && not busy then
                E.object [ ( "bearing", E.float (wrapHeading bearing) ), ( "elevation", E.float look.elevation ) ]

            else
                E.null
    in
    E.object [ ( "observation", seen ), ( "look", E.float bearing ), ( "fire", fire ) ]


ending : String -> Bool -> E.Value
ending status played =
    E.object
        [ ( "ended", E.bool (status /= "patrol") )
        , ( "playLoss", E.bool (status == "lost" && not played) )
        ]


result : Bool -> Bool -> Bool -> Bool -> Float -> Float -> Float -> E.Value
result ended cookoff visible pending time clock dt =
    let
        next : Float
        next =
            if ended && cookoff && not visible then
                M.min (time + 2) (clock + dt)

            else
                clock
    in
    E.object
        [ ( "clock", E.float next )
        , ( "show", E.bool (ended && not pending && (not cookoff || time + 1.5 <= next)) )
        ]


shock : Bool -> Float -> Float -> E.Value
shock shaking amount clock =
    if shaking || M.truthy amount then
        E.object
            [ ( "shaking", E.bool (0 < amount) )
            , ( "x", E.float (sin (clock * 27) * amount * 2.3) )
            , ( "y", E.float (cos (clock * 19) * amount * 1.7) )
            ]

    else
        E.null


refresh : Float -> Float -> Float -> Bool -> E.Value
refresh time lastUi lastSave modal =
    E.object
        [ ( "ui", E.bool (100 < time - lastUi) )
        , ( "save", E.bool (8000 < time - lastSave && not modal) )
        ]
