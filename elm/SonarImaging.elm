module SonarImaging exposing (decoder)

{-| Sample one line of recorder paper in chart coordinates. A completed
line keeps these returns even after the boat moves.
-}

import Json.Decode as D
import Json.Encode as E
import Set exposing (Set)
import Sim.Coast as Coast exposing (Coastline)
import Sim.Math as M
import Sim.SurfaceMotion exposing (hash01)


type alias Pose =
    { x : Float, y : Float, depth : Float, heading : Float }


type alias Vessel =
    { pose : Pose, kind : String, hull : Float, settled : Bool }


type alias Rock =
    { pose : Pose, length : Float, width : Float, height : Float }


type alias World =
    { pose : Pose, seed : Float, vessels : List Vessel, rocks : List Rock }


type alias Scan =
    { scribbler : Bool, width : Int, height : Int, range : Float, row : Float, plates : Set String }


type alias Echo =
    { along : Float, across : Float, depth : Float, turn : Float, halfLength : Float, halfWidth : Float, height : Float }


type alias Wreck =
    { kind : String, along : Float, across : Float, turn : Float }


type alias Tracks =
    { echoes : List Echo, wrecks : List Wreck }


type alias View =
    { cs : Float, sn : Float, altitude : Float, vertical : Float, rangeSquared : Float, chart : Maybe Coastline }


type alias ScopeEcho =
    { along : Float, across : Float, acrossWidth : Float, verticalGap : Float }


type alias TrackEcho =
    { across : Float, extent : Float, side : Float, shadow : Float }


type alias Hypot2 =
    Float -> Float -> Float


type alias Hypot3 =
    Float -> Float -> Float -> Float


type alias Band =
    Int -> Bool -> Float


type alias ReadDepth =
    Int -> ( Float, Float, ( Float, Float ) )


type alias SampleTrack =
    Maybe Coastline -> (Maybe Coastline -> E.Value) -> Float -> Float -> Float -> Float -> Float -> Float -> ReadDepth


type alias Write a =
    Int -> Float -> a -> a


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "line" ->
                        D.map3
                            (\world rocks input ->
                                scanLine Nothing M.hypot2 M.hypot3 ( \_ _ -> 0, Nothing ) (\_ _ value -> value) world rocks input ()
                                    |> Tuple.second
                            )
                            (D.field "world" D.value)
                            (D.field "rocks" D.value)
                            (D.field "scan" D.value)

                    "rocks" ->
                        D.map2 (acousticRocks Nothing) (D.field "site" D.value) (D.field "seed" D.float)

                    _ ->
                        D.fail ("Unknown sonar imaging " ++ kind)
            )


acousticRocks : Maybe Coastline -> D.Value -> Float -> E.Value
acousticRocks chart site seed =
    D.decodeValue (D.map2 (\x y -> { x = x, y = y }) (D.field "x" D.float) (D.field "y" D.float)) site
        |> Result.map
            (\sitePosition ->
                Coast.shelfOutcrops sitePosition seed
                    |> E.list
                        (\rock ->
                            E.object
                                [ ( "x", E.float rock.x )
                                , ( "y", E.float rock.y )
                                , ( "depth", E.float (Coast.chartDepth chart rock.x rock.y - rock.height * 0.5) )
                                , ( "heading", E.float rock.heading )
                                , ( "length", E.float rock.length )
                                , ( "width", E.float rock.width )
                                , ( "height", E.float rock.height )
                                ]
                        )
            )
        |> Result.withDefault E.null


poseDecoder : D.Decoder Pose
poseDecoder =
    D.map4 Pose
        (D.field "x" D.float)
        (D.field "y" D.float)
        (D.field "depth" D.float)
        (D.field "heading" D.float)


vesselDecoder : D.Decoder Vessel
vesselDecoder =
    D.map4 Vessel
        (D.map5 (\x y depth sinkDepth heading -> Pose x y (depth + sinkDepth) heading)
            (D.field "x" D.float)
            (D.field "y" D.float)
            (D.maybe (D.field "depth" D.float) |> D.map (Maybe.withDefault 0))
            (D.maybe (D.field "sinkDepth" D.float) |> D.map (Maybe.withDefault 0))
            (D.field "heading" D.float)
        )
        (D.field "kind" D.string)
        (D.field "hull" D.float)
        (D.maybe (D.field "settled" D.bool) |> D.map (Maybe.withDefault False))


rockDecoder : D.Decoder Rock
rockDecoder =
    D.map4 Rock
        poseDecoder
        (D.field "length" D.float)
        (D.field "width" D.float)
        (D.field "height" D.float)


worldDecoder : D.Decoder (List Rock -> World)
worldDecoder =
    D.map4
        (\boat seed ships site rocks ->
            World boat
                seed
                (case site of
                    Just vessel ->
                        ships ++ [ vessel ]

                    Nothing ->
                        ships
                )
                rocks
        )
        poseDecoder
        (D.at [ "patrol", "seed" ] D.float)
        (D.field "ships" (D.list vesselDecoder))
        (D.maybe (D.field "site" vesselDecoder))


scanDecoder : D.Decoder Scan
scanDecoder =
    D.map6 Scan
        (D.field "scribbler" D.bool)
        (D.field "width" D.int)
        (D.field "height" D.int)
        (D.field "range" D.float)
        (D.field "row" D.float)
        (D.field "plates" (D.list D.string) |> D.map Set.fromList)


request : D.Decoder ( World, Scan )
request =
    D.map3 (\rocks world settings -> ( world rocks, settings ))
        (D.field "rocks" (D.list rockDecoder))
        (D.field "world" worldDecoder)
        (D.field "scan" scanDecoder)


scanLine : Maybe Coastline -> Hypot2 -> Hypot3 -> ( Band, Maybe SampleTrack ) -> Write a -> D.Value -> D.Value -> D.Value -> a -> ( a, E.Value )
scanLine chart hypot2 hypot3 track write rawWorld rawRocks rawScan buffer =
    case D.decodeValue request (E.object [ ( "world", rawWorld ), ( "rocks", rawRocks ), ( "scan", rawScan ) ]) of
        Ok ( world, scan ) ->
            prepare chart hypot2 hypot3 track write world scan buffer

        Err _ ->
            ( buffer, E.null )


prepare : Maybe Coastline -> Hypot2 -> Hypot3 -> ( Band, Maybe SampleTrack ) -> Write a -> World -> Scan -> a -> ( a, E.Value )
prepare chart hypot2 hypot3 ( band, sampleTrack ) write world scan buffer =
    let
        pose : Pose
        pose =
            world.pose

        angle : Float
        angle =
            pose.heading * (pi / 180)

        view : View
        view =
            View (cos angle)
                (sin angle)
                (M.max 1 (Coast.chartDepth chart pose.x pose.y - pose.depth))
                ((0.5 - (scan.row + 0.5) / toFloat scan.height) * 1.25)
                (scan.range * scan.range)
                chart

        targets : Tracks
        targets =
            List.foldr (classify pose scan view) (Tracks (List.map (rockEcho pose view) world.rocks) []) world.vessels

        shade : Int -> Float
        shade =
            if scan.scribbler then
                let
                    echoes : List TrackEcho
                    echoes =
                        List.filterMap (trackEcho view) targets.echoes

                    bottom : Int -> Float -> Float
                    bottom =
                        case sampleTrack of
                            Nothing ->
                                \_ across -> seabed world view True 0 across

                            Just sample ->
                                let
                                    readDepth : ReadDepth
                                    readDepth =
                                        sample chart Coast.encodeChart pose.x pose.y view.sn view.cs pose.depth view.rangeSquared
                                in
                                trackSeabed world view readDepth
                in
                trackPixel bottom band echoes

            else
                let
                    echoes : List ScopeEcho
                    echoes =
                        List.filterMap (scopeEcho hypot3 scan view) targets.echoes
                in
                scopePixel world scan view hypot2 echoes
    in
    ( paint write shade scan.width 0 buffer
    , E.object [ ( "altitude", E.float view.altitude ), ( "wrecks", E.list encodeWreck targets.wrecks ) ]
    )


paint : Write a -> (Int -> Float) -> Int -> Int -> a -> a
paint write shade width index buffer =
    if index < width then
        paint write shade width (index + 1) (write index (M.clamp 0 255 (shade index)) buffer)

    else
        buffer


classify : Pose -> Scan -> View -> Vessel -> Tracks -> Tracks
classify eye scan view vessel tracks =
    let
        dx : Float
        dx =
            vessel.pose.x - eye.x

        dy : Float
        dy =
            vessel.pose.y - eye.y

        depth : Float
        depth =
            vessel.pose.depth - eye.depth

        along : Float
        along =
            dx * view.sn + dy * view.cs

        across : Float
        across =
            dx * view.cs - dy * view.sn

        turn : Float
        turn =
            (vessel.pose.heading - eye.heading) * (pi / 180)

        kind : String
        kind =
            vessel.kind
    in
    if scan.scribbler && (kind == "wreck" || vessel.hull <= 0 && vessel.settled) && Set.member kind scan.plates then
        if (0 < depth || M.isZero depth) && dx * dx + dy * dy + depth ^ 2 <= view.rangeSquared then
            { tracks | wrecks = Wreck kind along across turn :: tracks.wrecks }

        else
            tracks

    else
        let
            ( length, height ) =
                case kind of
                    "carrier" ->
                        ( 120, 18 )

                    "wreck" ->
                        ( 25, 9 )

                    "sub" ->
                        ( 30, 6 )

                    _ ->
                        ( 45, 9 )
        in
        { tracks | echoes = Echo along across depth turn length (M.max 4 (length * 0.17)) height :: tracks.echoes }


encodeWreck : Wreck -> E.Value
encodeWreck wreck =
    E.object
        [ ( "kind", E.string wreck.kind )
        , ( "along", E.float wreck.along )
        , ( "across", E.float wreck.across )
        , ( "sin", E.float (sin wreck.turn) )
        , ( "cos", E.float (cos wreck.turn) )
        ]


rockEcho : Pose -> View -> Rock -> Echo
rockEcho eye view rock =
    let
        dx : Float
        dx =
            rock.pose.x - eye.x

        dy : Float
        dy =
            rock.pose.y - eye.y
    in
    Echo (dx * view.sn + dy * view.cs)
        (dx * view.cs - dy * view.sn)
        (rock.pose.depth - eye.depth)
        ((rock.pose.heading - eye.heading) * (pi / 180))
        rock.length
        rock.width
        rock.height


scopeEcho : Hypot3 -> Scan -> View -> Echo -> Maybe ScopeEcho
scopeEcho hypot scan view echo =
    if echo.along <= 0 || scan.range < hypot echo.along echo.across echo.depth then
        Nothing

    else
        let
            width : Float
            width =
                M.abs (sin echo.turn) * echo.halfLength + M.abs (cos echo.turn) * echo.halfWidth
        in
        Just
            (ScopeEcho echo.along
                echo.across
                (M.max width (1.4 * echo.along / toFloat scan.width))
                ((view.vertical * echo.along + echo.depth) / M.max echo.height (echo.along / toFloat scan.height))
            )


trackEcho : View -> Echo -> Maybe TrackEcho
trackEcho view echo =
    let
        alongRadius : Float
        alongRadius =
            M.abs (cos echo.turn) * echo.halfLength + M.abs (sin echo.turn) * echo.halfWidth
    in
    if alongRadius < M.abs echo.along || echo.depth < 0 || view.rangeSquared < echo.along * echo.along + echo.across * echo.across + echo.depth * echo.depth then
        Nothing

    else
        Just
            (TrackEcho echo.across
                ((M.abs (sin echo.turn) * echo.halfLength + M.abs (cos echo.turn) * echo.halfWidth)
                    * sqrt (1 - (echo.along / alongRadius) ^ 2)
                )
                (M.sign echo.across)
                (M.min 140 (M.abs echo.across * echo.height / M.max 3 view.altitude))
            )


scopePixel : World -> Scan -> View -> Hypot2 -> List ScopeEcho -> Int -> Float
scopePixel world scan view hypot echoes index =
    let
        u : Float
        u =
            (toFloat index + 0.5) * 2 / toFloat scan.width - 1

        bottom : Float
        bottom =
            if view.vertical < -0.014 then
                let
                    initial : Float
                    initial =
                        view.altitude / negate view.vertical

                    along : Float
                    along =
                        if initial < scan.range * 1.1 then
                            let
                                ( x, y ) =
                                    point world.pose view initial (u * 1.2 * initial)
                            in
                            M.max 0 (Coast.chartDepth view.chart x y - world.pose.depth) / negate view.vertical

                        else
                            initial

                    across : Float
                    across =
                        u * 1.2 * along
                in
                if 0 < along && hypot along across < scan.range then
                    seabed world view False along across

                else
                    0

            else
                0

        tone : ScopeEcho -> Float -> Float
        tone echo shade =
            let
                dx : Float
                dx =
                    (u * 1.2 * echo.along - echo.across) / echo.acrossWidth

                gap : Float
                gap =
                    dx * dx + echo.verticalGap * echo.verticalGap
            in
            if gap < 1 then
                M.max shade (125 + 100 * sqrt (1 - gap))

            else
                shade
    in
    List.foldl tone bottom echoes


trackPixel : (Int -> Float -> Float) -> Band -> List TrackEcho -> Int -> Float
trackPixel bottom band echoes index =
    let
        across : Float
        across =
            band index False

        half : Float
        half =
            band index True

        tone : TrackEcho -> Float -> Float
        tone echo shade =
            let
                edge : Float
                edge =
                    M.max half echo.extent

                offset : Float
                offset =
                    across - echo.across
            in
            if M.abs offset <= edge then
                205 + 34 * cos (offset / edge)

            else
                let
                    past : Float
                    past =
                        offset * echo.side - edge
                in
                if 0 < past && past < echo.shadow then
                    shade * 0.12

                else
                    shade
    in
    List.foldl tone (bottom index across) echoes


point : Pose -> View -> Float -> Float -> ( Float, Float )
point pose view along across =
    ( pose.x + view.sn * along + view.cs * across, pose.y + view.cs * along - view.sn * across )


seabed : World -> View -> Bool -> Float -> Float -> Float
seabed world view scribbler along across =
    let
        ( x, y ) =
            point world.pose view along across

        depth : Float
        depth =
            Coast.chartDepth view.chart x y
    in
    if scribbler && outsideTrack world view across depth then
        0

    else
        let
            offsetDepth : Float
            offsetDepth =
                Coast.chartDepth view.chart (x + 5 * view.cs) (y - 5 * view.sn)
        in
        seabedTexture world view scribbler across x y depth offsetDepth


trackSeabed : World -> View -> ReadDepth -> Int -> Float -> Float
trackSeabed world view readDepth index across =
    let
        ( x, y, ( depth, offsetDepth ) ) =
            readDepth index
    in
    if outsideTrack world view across depth then
        0

    else
        seabedTexture world view True across x y depth offsetDepth


outsideTrack : World -> View -> Float -> Float -> Bool
outsideTrack world view across depth =
    let
        drop : Float
        drop =
            depth - world.pose.depth
    in
    drop < 0 || view.rangeSquared < across * across + drop * drop


seabedTexture : World -> View -> Bool -> Float -> Float -> Float -> Float -> Float -> Float
seabedTexture world view scribbler across x y depth offsetDepth =
    let
        slope : Float
        slope =
            (offsetDepth - depth) / 5

        ripple : Float
        ripple =
            sin (x * 0.088 + sin (y * 0.051) * 1.5 + y * 0.117)

        grain : Float
        grain =
            hash01 world.seed (toFloat (floor (x / 3)) * 7919 + toFloat (floor (y / 3)))

        texture : Float
        texture =
            52 + 22 * ripple + 32 * grain + 100 * M.clamp -0.4 0.4 slope * M.sign across + 13 * sin (depth * 0.31)
    in
    if scribbler then
        let
            overhead : Float
            overhead =
                view.altitude / (view.altitude + M.abs across * 6)
        in
        texture + (68 - texture) * 0.5 * overhead

    else
        texture
