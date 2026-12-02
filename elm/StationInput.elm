module StationInput exposing (decoder)

{-| Live station pointer controls. The browser owns pointer identity,
capture, and viewport measurements.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import StationSave
import UiNavigation as Navigation exposing (View(..))
import UiStation exposing (Station(..))
import UiText exposing (wrapHeading)


type alias Point =
    { x : Float, y : Float }


type alias Drag =
    { prior : Point, origin : Point, moved : Bool }


type alias Zoom =
    { view : Maybe View, instrument : String }


type alias Eligibility =
    { view : Maybe View
    , feed : Bool
    , canIssue : Bool
    , pilot : Bool
    , hasScene : Bool
    , compact : Bool
    , pointerType : String
    }


type alias Angles =
    { scope : Float, tower : Float, towerPitch : Float, gun : Float, elevation : Float }


isOptic : Maybe View -> Bool
isOptic view =
    List.member view [ Just (StationView Scope), Just (StationView Tower), Just (StationView Gun) ]


isCanvasZoom : Maybe View -> Bool
isCanvasZoom view =
    isOptic view || view == Just Orbit || view == Just (StationView Chart)


pinchEnabled : Bool -> Zoom -> Bool
pinchEnabled replaying station =
    not replaying && (isCanvasZoom station.view || (station.view == Just (StationView Sonar) && station.instrument /= "painter"))


mayDrag : Eligibility -> String -> Bool
mayDrag facts event =
    if facts.view == Just (StationView Rov) then
        facts.hasScene
            && facts.pilot
            && facts.canIssue
            && (event == "touch" || (facts.pointerType /= "touch" && facts.compact))

    else
        event
            /= "touch"
            && (facts.view == Just Orbit || facts.view == Just (StationView Chart) || (isOptic facts.view && facts.feed && facts.canIssue))


difference : Point -> Point -> Point
difference after before =
    { x = after.x - before.x, y = after.y - before.y }


stepDrag : Bool -> Drag -> Point -> E.Value
stepDrag rov drag position =
    let
        displacement : Point
        displacement =
            difference position drag.origin

        distance : Float
        distance =
            M.hypot2 displacement.x displacement.y
    in
    if rov && not drag.moved && distance <= 6 then
        E.null

    else
        let
            delta : Point
            delta =
                if rov && not drag.moved then
                    displacement

                else
                    difference position drag.prior
        in
        E.object
            [ ( "moved", E.bool (rov || drag.moved || distance > 6) )
            , ( "dx", E.float delta.x )
            , ( "dy", E.float delta.y )
            ]


opticalDrag : Maybe View -> Float -> Point -> Angles -> E.Value
opticalDrag view zoom shift angles =
    case view of
        Just (StationView Scope) ->
            E.object [ ( "scopeAngle", E.float (wrapHeading (angles.scope + shift.x * 0.16 / zoom)) ), ( "scopeSteerBearing", E.null ) ]

        Just (StationView Tower) ->
            E.object
                [ ( "towerAngle", E.float (wrapHeading (angles.tower + shift.x * 0.16 / zoom)) )
                , ( "towerPitch", E.float (M.clamp -1.45 0.75 (angles.towerPitch - shift.y * 0.003 / zoom)) )
                ]

        Just (StationView Gun) ->
            E.object
                [ ( "angle", E.float (wrapHeading (angles.gun + shift.x * 0.12 / zoom)) )
                , ( "elevation", E.float (M.clamp -15 85 (angles.elevation - shift.y * 0.12 / zoom)) )
                ]

        _ ->
            E.object []


dragEffect : Maybe View -> Bool -> Bool -> Bool -> String
dragEffect view moved active canIssue =
    if view == Just Orbit then
        "orbit"

    else if view == Just (StationView Chart) && moved then
        "chart"

    else if isOptic view && active && canIssue then
        if view == Just (StationView Gun) then
            "gun"

        else
            "optic"

    else
        "none"


quantity : String -> Float -> E.Value
quantity kind value =
    E.object [ ( "kind", E.string kind ), ( "value", E.float value ) ]


zoomAction : Zoom -> Float -> E.Value
zoomAction station factor =
    case station.view of
        Just Orbit ->
            quantity "orbit" (1 / factor)

        Just (StationView Chart) ->
            quantity "chart" factor

        Just (StationView Sonar) ->
            if station.instrument == "bearings" then
                quantity "range" factor

            else
                E.null

        _ ->
            if isOptic station.view then
                quantity "optical" factor

            else
                E.null


wheelAction : Zoom -> Float -> Int -> Float -> E.Value
wheelAction station rawDelta mode height =
    let
        delta : Float
        delta =
            rawDelta
                * (case mode of
                    1 ->
                        16

                    2 ->
                        height

                    _ ->
                        1
                  )
    in
    if station.view == Just (StationView Sonar) && station.instrument == "scribbler" then
        quantity "scroll" delta

    else if isCanvasZoom station.view || (station.view == Just (StationView Sonar) && station.instrument == "bearings") then
        let
            sensitivity : Float
            sensitivity =
                case station.view of
                    Just Orbit ->
                        0.001

                    Just (StationView Chart) ->
                        0.0015

                    _ ->
                        0.002
        in
        quantity "zoom" (negate delta * sensitivity)

    else
        E.null


truncated : Float -> Float
truncated value =
    if value < 0 then
        negate (toFloat (floor (negate value)))

    else
        toFloat (floor value)


rangeStep : Float -> Float -> Float -> E.Value
rangeStep previous factor current =
    let
        delta : Float
        delta =
            previous + logBase e factor

        steps : Float
        steps =
            truncated (delta / 0.17)
    in
    if M.truthy steps then
        let
            index : Int
            index =
                StationSave.sonarRanges
                    |> List.indexedMap Tuple.pair
                    |> List.filter (\( _, candidate ) -> candidate == current)
                    |> List.head
                    |> Maybe.map Tuple.first
                    |> Maybe.withDefault -1

            target : Int
            target =
                M.clamp 0 (toFloat (List.length StationSave.sonarRanges - 1)) (toFloat index - steps) |> floor

            range : Float
            range =
                List.drop target StationSave.sonarRanges |> List.head |> Maybe.withDefault current
        in
        E.object [ ( "delta", E.float (delta - steps * 0.17) ), ( "range", E.float range ) ]

    else
        E.object [ ( "delta", E.float delta ), ( "range", E.null ) ]


chartOrder : Bool -> Point -> Float -> Float -> E.Value
chartOrder recon point size speed =
    if recon then
        E.object
            [ ( "kind", E.string "recon" )
            , ( "area", E.object [ ( "x", E.float point.x ), ( "y", E.float point.y ), ( "size", E.float size ) ] )
            , ( "message", E.string (String.fromFloat (size / 1000) ++ " km search square placed. Review conditions and request the pass.") )
            ]

    else
        E.object
            [ ( "kind", E.string "waypoint" )
            , ( "boat"
              , E.object
                    [ ( "scopeSteerBearing", E.null )
                    , ( "route", E.object [ ( "x", E.float point.x ), ( "y", E.float point.y ) ] )
                    , ( "targetSpeed", E.float (M.max 4 speed) )
                    , ( "silent", E.bool False )
                    ]
              )
            , ( "message", E.string "Waypoint plotted. Holding requested depth." )
            ]


viewDecoder : D.Decoder (Maybe View)
viewDecoder =
    D.field "view" D.string |> D.map Navigation.fromKey


zoomDecoder : D.Decoder Zoom
zoomDecoder =
    D.map2 Zoom viewDecoder (D.field "instrument" D.string)


eligibilityDecoder : D.Decoder Eligibility
eligibilityDecoder =
    D.map7 Eligibility
        viewDecoder
        (D.field "feed" D.bool)
        (D.field "canIssue" D.bool)
        (D.field "pilot" D.bool)
        (D.field "hasScene" D.bool)
        (D.field "compact" D.bool)
        (D.field "pointerType" D.string)


pointDecoder : D.Decoder Point
pointDecoder =
    D.map2 Point (D.field "x" D.float) (D.field "y" D.float)


dragDecoder : D.Decoder Drag
dragDecoder =
    D.map3 Drag (D.field "prior" pointDecoder) (D.field "origin" pointDecoder) (D.field "moved" D.bool)


anglesDecoder : D.Decoder Angles
anglesDecoder =
    D.map5 Angles
        (D.field "scope" D.float)
        (D.field "tower" D.float)
        (D.field "towerPitch" D.float)
        (D.field "gun" D.float)
        (D.field "elevation" D.float)


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "hold" ->
                        D.map3
                            (\allowed key pilot ->
                                if allowed && (key == "KeyJ" || pilot) then
                                    E.float 0.12

                                else
                                    E.null
                            )
                            (D.field "canIssue" D.bool)
                            (D.field "key" D.string)
                            (D.field "pilot" D.bool)

                    "pinchEnabled" ->
                        D.map2 (\replaying station -> E.bool (pinchEnabled replaying station))
                            (D.field "replaying" D.bool)
                            zoomDecoder

                    "pinchAction" ->
                        D.map2
                            (\station move ->
                                if station.view == Just (StationView Sonar) && station.instrument == "scribbler" then
                                    E.string
                                        (if move == "scroll" then
                                            "scroll"

                                         else
                                            "ignore"
                                        )

                                else
                                    E.string "zoom"
                            )
                            zoomDecoder
                            (D.field "gesture" D.string)

                    "mayDrag" ->
                        D.map2 (\facts event -> E.bool (mayDrag facts event)) eligibilityDecoder (D.field "event" D.string)

                    "drag" ->
                        D.map3 stepDrag
                            (D.field "rov" D.bool)
                            (D.field "drag" dragDecoder)
                            (D.field "point" pointDecoder)

                    "optics" ->
                        D.map4 opticalDrag
                            viewDecoder
                            (D.field "zoom" D.float)
                            (D.field "shift" pointDecoder)
                            (D.field "angles" anglesDecoder)

                    "dragEffect" ->
                        D.map4 (\view moved active canIssue -> E.string (dragEffect view moved active canIssue))
                            viewDecoder
                            (D.field "moved" D.bool)
                            (D.field "feed" D.bool)
                            (D.field "canIssue" D.bool)

                    "wheel" ->
                        D.map4 wheelAction zoomDecoder (D.field "delta" D.float) (D.field "units" D.int) (D.field "height" D.float)

                    "zoom" ->
                        D.map2 zoomAction zoomDecoder (D.field "factor" D.float)

                    "range" ->
                        D.map3 rangeStep (D.field "delta" D.float) (D.field "factor" D.float) (D.field "current" D.float)

                    "sonarRanges" ->
                        D.succeed (E.list E.float StationSave.sonarRanges)

                    "scroll" ->
                        D.map3 (\pixels paper height -> E.float (pixels * paper / M.max 1 (height - 95)))
                            (D.field "pixels" D.float)
                            (D.field "paper" D.float)
                            (D.field "height" D.float)

                    "chartTap" ->
                        D.map3 (\view moved canIssue -> E.bool (view == Just (StationView Chart) && not moved && canIssue))
                            viewDecoder
                            (D.field "moved" D.bool)
                            (D.field "canIssue" D.bool)

                    "chartOrder" ->
                        D.map4 chartOrder
                            (D.field "recon" D.bool)
                            (D.field "point" pointDecoder)
                            (D.field "size" D.float)
                            (D.field "speed" D.float)

                    _ ->
                        D.fail ("Unknown station input " ++ mode)
            )
