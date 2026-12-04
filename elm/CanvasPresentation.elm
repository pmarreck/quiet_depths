module CanvasPresentation exposing (decoder)

{-| Geometry and readings shared by the game's Canvas stations. The
browser applies strokes, fills and text to its native context.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Greybank as Greybank
import Sim.Math as M
import Sim.Mechanics exposing (delta, rad)
import Sim.SurfaceMotion exposing (periscopeDepth)
import Sim.Text as Text
import UiText


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "reticles" ->
                        D.succeed
                            (E.object
                                [ ( "scope", reticle 13 (scopeLines ++ tickMarks) )
                                , ( "gun", reticle 11 gunLines )
                                ]
                            )

                    "scopeReady" ->
                        D.map2 (\raised depth -> E.bool (raised && M.notLess periscopeDepth depth))
                            (D.field "raised" D.bool)
                            (D.field "depth" D.float)

                    "scopeContact" ->
                        D.map5 focus
                            (D.field "width" D.float)
                            (D.field "height" D.float)
                            (D.field "zoom" D.float)
                            (D.field "look" D.float)
                            (D.field "contacts" (D.list contact))

                    "chartGrid" ->
                        D.map5 chartGrid
                            (D.field "zoom" D.float)
                            (D.field "topLeft" point)
                            (D.field "bottomRight" point)
                            (D.field "center" point)
                            (D.field "scale" D.float)

                    "greybank" ->
                        D.succeed
                            (E.list (\p -> E.list E.float [ p.x, p.y ])
                                [ Greybank.island, Greybank.airbase, Greybank.navalBase ]
                            )

                    "sonarDial" ->
                        D.map5 sonarDial
                            (D.field "center" point)
                            (D.field "radius" D.float)
                            (D.field "heading" D.float)
                            (D.field "time" D.float)
                            (D.field "pingAge" D.float)

                    _ ->
                        D.fail ("Unknown canvas presentation " ++ kind)
            )


type alias Segment =
    { left : Float, top : Float, right : Float, bottom : Float }


scopeLines : List Segment
scopeLines =
    [ Segment -100 0 -17 0
    , Segment 17 0 100 0
    , Segment 0 -53 0 -15
    , Segment 0 15 0 53
    ]


tickMarks : List Segment
tickMarks =
    [ -80, -60, -40, -20, 20, 40, 60, 80 ]
        |> List.map (\x -> Segment x -4 x 4)


gunLines : List Segment
gunLines =
    [ Segment -50 0 -15 0
    , Segment 15 0 50 0
    , Segment 0 -35 0 -15
    , Segment 0 15 0 35
    ]


reticle : Float -> List Segment -> E.Value
reticle radius segments =
    E.object
        [ ( "radius", E.float radius )
        , ( "lines", E.list (\s -> E.list E.float [ s.left, s.top, s.right, s.bottom ]) segments )
        ]


type alias Contact =
    { identified : Bool, name : Maybe String, age : Float, kind : Maybe String, bearing : Float, range : Float }


contact : D.Decoder Contact
contact =
    D.map6 Contact
        (D.oneOf [ D.field "identified" D.bool, D.succeed False ])
        (D.maybe (D.field "name" D.string))
        (D.oneOf [ D.field "age" D.float, D.succeed (1 / 0) ])
        (D.maybe (D.field "kind" D.string))
        (D.field "bearing" D.float)
        (D.oneOf [ D.field "range" D.float, D.succeed (0 / 0) ])


type alias Focus =
    { index : Int, relative : Float, name : String, range : Float }


focus : Float -> Float -> Float -> Float -> List Contact -> E.Value
focus width height zoom look contacts =
    let
        field : Float
        field =
            19 / zoom
    in
    case nearest look field contacts 0 Nothing of
        Nothing ->
            E.null

        Just selected ->
            let
                center : Float
                center =
                    width / 2
            in
            E.object
                [ ( "index", E.int selected.index )
                , ( "x", E.float (M.clamp 105 (width - 105) (center + tan (rad selected.relative) / tan (rad field) * center)) )
                , ( "y", E.float (height * 0.56) )
                , ( "name", E.string (String.toUpper selected.name) )
                , ( "range", E.string (Text.toFixed 1 (selected.range / 1000) ++ " KM · ") )
                ]


nearest : Float -> Float -> List Contact -> Int -> Maybe Focus -> Maybe Focus
nearest look field contacts index previous =
    case contacts of
        [] ->
            previous

        q :: rest ->
            let
                following : Maybe Focus
                following =
                    case q.name of
                        Just name ->
                            if q.identified && (q.age < 3 || q.age == 3) && q.kind /= Just "sub" then
                                let
                                    relative : Float
                                    relative =
                                        delta q.bearing look

                                    distance : Float
                                    distance =
                                        M.abs relative
                                in
                                if distance < field && Maybe.withDefault True (Maybe.map (\prior -> distance < M.abs prior.relative) previous) then
                                    Just { index = index, relative = relative, name = name, range = q.range }

                                else
                                    previous

                            else
                                previous

                        Nothing ->
                            previous
            in
            nearest look field rest (index + 1) following


type alias Point =
    { x : Float, y : Float }


point : D.Decoder Point
point =
    D.map2 Point (D.field "x" D.float) (D.field "y" D.float)


chartGrid : Float -> Point -> Point -> Point -> Float -> E.Value
chartGrid zoom topLeft bottomRight center scale =
    let
        step : Float
        step =
            if zoom < 0.6 then
                5000

            else if zoom < 6 then
                1000

            else if zoom < 24 then
                250

            else if zoom < 80 then
                100

            else
                25

        start : Float -> Float
        start value =
            toFloat (floor (value / step)) * step
    in
    E.object
        [ ( "vertical", E.list E.float (positions (\x -> center.x + x * scale) step (start topLeft.x) bottomRight.x []) )
        , ( "horizontal", E.list E.float (positions (\y -> center.y - y * scale) step (start bottomRight.y) topLeft.y []) )
        , ( "step", E.float step )
        ]


positions : (Float -> Float) -> Float -> Float -> Float -> List Float -> List Float
positions project step position limit result =
    if position < limit then
        positions project step (position + step) limit (project position :: result)

    else
        List.reverse result


sonarDial : Point -> Float -> Float -> Float -> Float -> E.Value
sonarDial center radius heading time pingAge =
    let
        mark : Int -> E.Value
        mark bearing =
            let
                angle : Float
                angle =
                    rad (toFloat bearing)

                x : Float
                x =
                    sin angle

                y : Float
                y =
                    cos angle
            in
            E.object
                [ ( "x", E.float (center.x + x * radius) )
                , ( "y", E.float (center.y - y * radius) )
                , ( "labelX", E.float (center.x + x * (radius + 19)) )
                , ( "labelY", E.float (center.y - y * (radius + 19) + 4) )
                , ( "label", E.string (UiText.compass (toFloat bearing)) )
                ]

        north : Float
        north =
            rad (UiText.wrapHeading (negate heading))
    in
    E.object
        [ ( "rings", E.list (\n -> E.float (radius * toFloat n / 4)) [ 1, 2, 3, 4 ] )
        , ( "marks", E.list mark [ 0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330 ] )
        , ( "northX", E.float (center.x + sin north * (radius - 12)) )
        , ( "northY", E.float (center.y - cos north * (radius - 12) + 4) )
        , ( "sweep", E.float (M.remainder (time * 0.18) (pi * 2)) )
        , ( "ping"
          , if pingAge < 8 then
                E.object [ ( "radius", E.float (radius * pingAge / 8) ), ( "alpha", E.float (0.6 * (1 - pingAge / 8)) ) ]

            else
                E.null
          )
        ]
