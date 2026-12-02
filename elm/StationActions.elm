module StationActions exposing (decoder)

{-| Orders and responses for optics, sonar, chart placement and the selected
contact. The browser sends the accepted work to the worker and draws images.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Cooldown as Cooldown
import Sim.Math as M
import Sim.Mechanics exposing (rad)
import Sim.SurfaceMotion exposing (periscopeDepth)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "mast" ->
                        D.map2 mast (D.field "depth" D.float) (D.field "raised" D.bool)

                    "photo" ->
                        D.map5 photo
                            (D.field "view" D.string)
                            (D.field "feed" D.bool)
                            (D.field "washed" D.bool)
                            (D.field "cooldown" D.float)
                            (D.field "mission" D.string)

                    "photoCaption" ->
                        D.field "evidence" D.bool
                            |> D.andThen
                                (\evidence ->
                                    if evidence then
                                        D.map2 caption (D.field "captured" D.int) (D.field "goal" D.int)

                                    else
                                        D.succeed "Periscope exposure"
                                )
                            |> D.map E.string

                    "ping" ->
                        D.map2 ping (D.field "accepted" D.bool) (D.field "sonar" D.float)

                    "zoom" ->
                        D.map3 (\value factor limit -> E.float (M.clamp 1 limit (value * factor)))
                            (D.field "value" D.float)
                            (D.field "factor" D.float)
                            (D.field "limit" D.float)

                    "reconPlacement" ->
                        D.map2 reconPlacement (D.field "settled" D.bool) (D.field "zoom" D.float)

                    "run" ->
                        D.map2 (\value limit -> E.float (M.clamp 100 limit value)) (D.field "value" D.float) (D.field "limit" D.float)

                    "launchNotice" ->
                        D.map4 launchNotice
                            (D.field "depth" D.float)
                            (D.maybe (D.field "side" D.string))
                            (D.field "identified" D.bool)
                            (D.field "military" D.bool)

                    "sonarTransmission" ->
                        D.field "running" D.bool
                            |> D.andThen
                                (\running ->
                                    if running then
                                        D.succeed E.null

                                    else
                                        D.field "profile" D.value
                                )

                    "aimSource" ->
                        D.map3 aimSource
                            (D.field "id" D.string)
                            (D.field "visible" (D.list visibleTarget))
                            (D.maybe (D.field "range" D.float))

                    "aimAir" ->
                        D.map2 aimAir (D.field "heading" D.float) (D.field "speed" D.float)

                    "aimContact" ->
                        D.map2 aimContact (D.field "point" aimPoint) (D.maybe (D.field "fix" aimFix))

                    _ ->
                        D.fail ("Unknown station action " ++ kind)
            )


mast : Float -> Bool -> E.Value
mast depth raised =
    if depth > periscopeDepth then
        notice "Rise to 15 meters or less to raise the scope."

    else
        E.object [ ( "kind", E.string "order" ), ( "raised", E.bool (not raised) ) ]


notice : String -> E.Value
notice words =
    E.object [ ( "kind", E.string "notice" ), ( "text", E.string words ) ]


photo : String -> Bool -> Bool -> Float -> String -> E.Value
photo view feed washed cooldown mission =
    if cooldown > 0 || not feed then
        E.object [ ( "kind", E.string "ignore" ) ]

    else if view == "drone" then
        let
            survey : Bool
            survey =
                mission == "survey"
        in
        E.object
            [ ( "kind", E.string "drone" )
            , ( "survey", E.bool survey )
            , ( "cooldown", E.float (Cooldown.seconds Cooldown.photograph) )
            , ( "caption"
              , E.string
                    (if survey then
                        "ROV survey exposure"

                     else
                        "ROV camera exposure"
                    )
              )
            ]

    else if view == "scope" then
        if washed then
            notice "A wave washed over the lens. Wait for the trough."

        else
            E.object [ ( "kind", E.string "scope" ), ( "cooldown", E.float (Cooldown.seconds Cooldown.photograph) ) ]

    else
        E.object [ ( "kind", E.string "ignore" ) ]


caption : Int -> Int -> String
caption captured goal =
    "Merchant silhouette · " ++ String.fromInt captured ++ "/" ++ String.fromInt goal


ping : Bool -> Float -> E.Value
ping accepted sonar =
    if accepted then
        E.object [ ( "kind", E.string "sound" ), ( "tone", E.string "ping" ), ( "rate", E.float 1 ) ]

    else if M.truthy sonar then
        notice "Sonar capacitors recharging."

    else
        notice "Sonar array offline."


reconPlacement : Bool -> Float -> E.Value
reconPlacement settled zoom =
    if settled then
        E.object
            [ ( "place", E.bool True )
            , ( "zoom", E.float (M.min zoom 1) )
            , ( "text", E.string "Tap the chart to center a 10 km reconnaissance square. Drag still pans." )
            ]

    else
        E.object [ ( "place", E.bool False ) ]


launchNotice : Float -> Maybe String -> Bool -> Bool -> E.Value
launchNotice depth side identified military =
    if depth > 100 then
        E.string "Rise to 100 m or less to fire."

    else if side == Just "friendly" then
        E.string "Friendly vessel identified. Hold fire."

    else if identified && not military then
        E.string "Identified neutral. Firing is withheld."

    else
        E.null


visibleTarget : D.Decoder ( String, Bool )
visibleTarget =
    D.map2 Tuple.pair (D.field "id" D.string) (D.field "aircraft" D.bool)


aimSource : String -> List ( String, Bool ) -> Maybe Float -> E.Value
aimSource selected visible range =
    E.string
        (if List.member ( selected, True ) visible then
            "aircraft"

         else if Maybe.withDefault False (Maybe.map M.truthy range) then
            "contact"

         else
            "none"
        )


aimAir : Float -> Float -> E.Value
aimAir heading speed =
    let
        angle : Float
        angle =
            rad heading
    in
    E.object [ ( "vx", E.float (sin angle * speed) ), ( "vy", E.float (cos angle * speed) ) ]


aimPoint : D.Decoder ( Float, Float )
aimPoint =
    D.map2 Tuple.pair (D.field "x" D.float) (D.field "y" D.float)


aimFix : D.Decoder ( Maybe Float, Maybe Float )
aimFix =
    D.map2 Tuple.pair (D.maybe (D.field "vx" D.float)) (D.maybe (D.field "vy" D.float))


aimContact : ( Float, Float ) -> Maybe ( Maybe Float, Maybe Float ) -> E.Value
aimContact ( x, y ) fix =
    let
        component : (( Maybe Float, Maybe Float ) -> Maybe Float) -> Float
        component get =
            let
                value : Float
                value =
                    fix |> Maybe.andThen get |> Maybe.withDefault 0
            in
            if M.truthy value then
                value

            else
                0
    in
    E.object
        [ ( "x", E.float x )
        , ( "y", E.float y )
        , ( "vx", E.float (component Tuple.first) )
        , ( "vy", E.float (component Tuple.second) )
        , ( "altitude", E.float 2 )
        ]
