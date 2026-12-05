module SurfaceHull exposing (decoder)

{-| Geometry for painted hulls, the waterline, transom, and the launch's
recessed cockpit. The browser converts the mesh to native render buffers.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E
import Sim.Vessel as Vessel exposing (SurfaceShip(..))


type Model
    = Ship SurfaceShip
    | Launch


type alias Lines =
    { halfLength : Float, beam : Float, draft : Float, freeboard : Float, flare : Float, sheer : Float, widths : List Float, palette : List Int }


frames : List Float
frames =
    [ -1, -0.94, -0.82, -0.62, -0.32, 0, 0.33, 0.62, 0.83, 0.95, 1 ]


lines : Model -> Lines
lines model =
    case model of
        Ship Merchant ->
            fromSize (Vessel.surfaceSize Merchant) 0.18 3.7 [ 0.012, 0.15, 0.43, 0.77, 0.96, 1, 1, 0.97, 0.79, 0.48, 0.16 ] [ 0x00303E42, 0x00202C30, 0x00804735, 0x00746859 ]

        Ship Escort ->
            fromSize (Vessel.surfaceSize Escort) 0.28 4.4 [ 0.012, 0.086, 0.25, 0.5, 0.81, 0.98, 1, 0.95, 0.82, 0.68, 0.55 ] [ 0x0065777C, 0x00293537, 0x00764638, 0x00505D60 ]

        Ship Fishing ->
            fromSize (Vessel.surfaceSize Fishing) 0.26 6 [ 0.015, 0.22, 0.54, 0.84, 0.98, 1, 0.99, 0.94, 0.85, 0.64, 0.41 ] [ 0x002B6669, 0x00DDD4AC, 0x00874C39, 0x00826E50 ]

        Ship Carrier ->
            fromSize (Vessel.surfaceSize Carrier) 0.25 1.4 [ 0.015, 0.27, 0.59, 0.88, 0.99, 1, 1, 0.98, 0.88, 0.7, 0.52 ] [ 0x00546269, 0x0029363C, 0x00734438, 0x00596568 ]

        Ship (Civilian kind) ->
            civilianLines kind

        Launch ->
            fromSize Vessel.launchSize 0.34 0.33 [ 0.018, 0.21, 0.47, 0.74, 0.94, 1, 0.99, 0.93, 0.81, 0.73, 0.66 ] [ 0x00B86A34, 0x00E6C995, 0x00814831, 0x00A88961 ]


fromSize : Vessel.SurfaceSize -> Float -> Float -> List Float -> List Int -> Lines
fromSize size =
    Lines size.halfLength size.halfBeam size.draft size.freeboard


civilianLines : Vessel.Civilian -> Lines
civilianLines kind =
    let
        size : Vessel.CivilianSize
        size =
            Vessel.civilianSize kind

        draw : Float -> Float -> List Float -> List Int -> Lines
        draw =
            Lines size.halfLength size.halfBeam size.draft size.freeboard
    in
    case kind of
        Vessel.Tanker ->
            draw 0.12 1.2 [ 0.025, 0.29, 0.65, 0.94, 1, 1, 1, 1, 0.95, 0.78, 0.6 ] [ 0x00272D31, 0x00231F20, 0x00833D32, 0x0069544E ]

        Vessel.Sailboat ->
            draw 0.16 0.43 [ 0.015, 0.13, 0.33, 0.61, 0.92, 1, 0.99, 0.87, 0.63, 0.42, 0.28 ] [ 0x00EEE2C5, 0x001C4F56, 0x00884B36, 0x00A27B51 ]

        Vessel.Motorboat ->
            draw 0.24 0.29 [ 0.02, 0.23, 0.53, 0.75, 0.94, 1, 1, 0.99, 0.92, 0.83, 0.76 ] [ 0x00E1D9C6, 0x0033656B, 0x002D3D3E, 0x00AB8D63 ]

        Vessel.Speedboat ->
            draw 0.33 0.2 [ 0.013, 0.1, 0.22, 0.41, 0.68, 0.88, 0.98, 1, 1, 0.98, 0.91 ] [ 0x00F6EAD5, 0x00BA3930, 0x00374447, 0x00E4D6C3 ]


type alias Point =
    ( Float, Float, Float )


type alias Cockpit =
    { portRail : Point, portFloor : Point, starboardFloor : Point, starboardRail : Point }


type Deck
    = Ridge Point
    | Open Cockpit


type alias Ring =
    { portSide : List Point, starboard : List Point, keel : Point, deck : Deck }


profile : Model -> Lines -> Float -> Float -> Ring
profile model dimensions frame width =
    let
        bow : Float
        bow =
            max 0 (negate frame)

        stern : Float
        stern =
            max 0 frame

        beam : Float
        beam =
            dimensions.beam * width

        top : Float
        top =
            dimensions.freeboard + dimensions.sheer * (bow ^ 3 + 0.38 * stern ^ 4)

        depth : Float
        depth =
            dimensions.draft * (1 - 0.67 * bow ^ 5 - 0.72 * stern ^ 5)

        inset : Float
        inset =
            dimensions.flare * (0.45 + 0.55 * abs frame)

        point : Float -> Float -> Point
        point breadth height =
            let
                rake : Float
                rake =
                    negate frame * abs frame ^ 5 * (top - height) / (top + depth) * dimensions.halfLength * 0.075
            in
            ( breadth * beam, height, frame * dimensions.halfLength + rake )

        starboard : List Point
        starboard =
            [ point 1 top
            , point (1 - inset * 0.8) (0.08 * dimensions.freeboard)
            , point (1 - inset) (-0.1 * depth)
            , point (0.91 - inset) (-0.52 * depth)
            , point (0.72 - inset) (-0.84 * depth)
            , point (0.4 - inset * 0.5) (-0.98 * depth)
            ]

        deck : Deck
        deck =
            case model of
                Launch ->
                    Open (Cockpit (point -0.83 (top * 0.96)) (point -0.64 0.04) (point 0.64 0.04) (point 0.83 (top * 0.96)))

                Ship _ ->
                    Ridge (point 0 (top + dimensions.freeboard * 0.065))
    in
    { portSide = List.map (\( x, y, z ) -> ( negate x, y, z )) starboard, starboard = starboard, keel = point 0 (negate depth), deck = deck }


type alias Face =
    { paint : Int, a : Point, b : Point, c : Point }


type alias Mesh =
    { vertices : List ( Point, Int ), count : Int, indices : List Int, welded : Dict ( Int, Int, Int ) Int }


blank : Mesh
blank =
    { vertices = [], count = 0, indices = [], welded = Dict.empty }


vertex : Int -> Point -> Mesh -> ( Int, Mesh )
vertex paint point mesh =
    ( mesh.count, { mesh | count = mesh.count + 1, vertices = ( point, paint ) :: mesh.vertices } )


skinVertex : Int -> Int -> Int -> Point -> Mesh -> ( Int, Mesh )
skinVertex ring edge paint point mesh =
    let
        key : ( Int, Int, Int )
        key =
            ( ring, edge, paint )
    in
    case Dict.get key mesh.welded of
        Just index ->
            ( index, mesh )

        Nothing ->
            let
                ( index, changed ) =
                    vertex paint point mesh
            in
            ( index, { changed | welded = Dict.insert key index changed.welded } )


triangle : Int -> Int -> Int -> Mesh -> Mesh
triangle a b c mesh =
    { mesh | indices = c :: b :: a :: mesh.indices }


outline : Ring -> List Point
outline ring =
    ring.starboard
        ++ (ring.keel :: List.reverse ring.portSide)
        ++ (case ring.deck of
                Ridge point ->
                    [ point ]

                Open deck ->
                    [ deck.portRail, deck.portFloor, deck.starboardFloor, deck.starboardRail ]
           )


edges : List Point -> List ( Point, Point )
edges points =
    case points of
        first :: tail ->
            List.map2 Tuple.pair points (tail ++ [ first ])

        [] ->
            []


band : Int -> Int
band edge =
    if edge == 0 then
        0

    else if edge == 1 then
        1

    else
        2


skin : Int -> Ring -> Ring -> Mesh -> Mesh
skin index previous next mesh =
    let
        along : List ( Point, Point )
        along =
            edges (outline previous)

        ahead : List ( Point, Point )
        ahead =
            edges (outline next)

        count : Int
        count =
            List.length along

        quad : ( Int, ( ( Point, Point ), ( Point, Point ) ) ) -> Mesh -> Mesh
        quad ( edge, ( ( a, d ), ( b, c ) ) ) soFar =
            let
                paint : Int
                paint =
                    if edge >= 12 then
                        3

                    else
                        band (min edge (11 - edge))

                following : Int
                following =
                    modBy count (edge + 1)

                ( ai, ma ) =
                    skinVertex (index - 1) edge paint a soFar

                ( bi, mb ) =
                    skinVertex index edge paint b ma

                ( ci, mc ) =
                    skinVertex index following paint c mb

                ( di, md ) =
                    skinVertex (index - 1) following paint d mc
            in
            md |> triangle ai bi ci |> triangle ai ci di
    in
    List.map2 Tuple.pair along ahead |> List.indexedMap Tuple.pair |> List.foldl quad mesh


cap : Bool -> Ring -> Mesh -> Mesh
cap reverse ring mesh =
    let
        sides : List ( Point, Point )
        sides =
            List.map2 Tuple.pair ring.starboard ring.portSide

        lower : List ( Point, Point )
        lower =
            List.drop 1 sides ++ [ ( ring.keel, ring.keel ) ]

        strake : Int -> ( Point, Point ) -> ( Point, Point ) -> List Face
        strake j ( topRight, topLeft ) ( bottomRight, bottomLeft ) =
            Face (band j) topRight topLeft bottomRight
                :: (if j < 5 then
                        [ Face (band j) bottomRight topLeft bottomLeft ]

                    else
                        []
                   )

        endFaces : List Face
        endFaces =
            case ring.deck of
                Open deck ->
                    [ Face 3 deck.portRail deck.starboardRail deck.portFloor, Face 3 deck.portFloor deck.starboardRail deck.starboardFloor ]

                Ridge ridge ->
                    case sides of
                        ( right, left ) :: _ ->
                            [ Face 3 right ridge left ]

                        [] ->
                            []

        add : Face -> Mesh -> Mesh
        add face soFar =
            let
                ( a, ma ) =
                    vertex face.paint face.a soFar

                ( b, mb ) =
                    vertex face.paint face.b ma

                ( c, mc ) =
                    vertex face.paint face.c mb
            in
            if reverse then
                triangle c b a mc

            else
                triangle a b c mc
    in
    List.foldl add mesh (List.concat (List.map3 strake (List.range 0 5) sides lower) ++ endFaces)


decoder : D.Decoder E.Value
decoder =
    D.field "kind"
        (D.oneOf
            [ D.string
                |> D.andThen
                    (\kind ->
                        if kind == "launch" then
                            D.succeed Launch

                        else
                            D.fail "Expected launch"
                    )
            , Vessel.kindDecoder
                |> D.andThen
                    (\kind ->
                        case kind of
                            Vessel.Surface ship ->
                                D.succeed (Ship ship)

                            Vessel.Submarine ->
                                D.fail "Expected surface hull"
                    )
            ]
        )
        |> D.andThen geometry


geometry : Model -> D.Decoder E.Value
geometry model =
    let
        dimensions : Lines
        dimensions =
            lines model

        rings : List Ring
        rings =
            List.map2 (profile model dimensions) frames dimensions.widths
    in
    case ( rings, List.reverse rings ) of
        ( first :: tail, last :: _ ) ->
            if List.length frames /= List.length dimensions.widths then
                D.fail "Hull breadths must match its frames"

            else
                let
                    join : ( Int, ( Ring, Ring ) ) -> Mesh -> Mesh
                    join ( index, ( previous, next ) ) soFar =
                        skin (index + 1) previous next soFar

                    mesh : Mesh
                    mesh =
                        List.map2 Tuple.pair rings tail
                            |> List.indexedMap Tuple.pair
                            |> List.foldl join blank
                            |> cap True first
                            |> cap False last

                    vertices : List ( Point, Int )
                    vertices =
                        List.reverse mesh.vertices

                    coordinates : ( Point, Int ) -> List Float
                    coordinates ( ( x, y, z ), _ ) =
                        [ x, y, z ]
                in
                D.succeed
                    (E.object
                        [ ( "positions", E.list E.float (List.concatMap coordinates vertices) )
                        , ( "pigments", E.list (Tuple.second >> E.int) vertices )
                        , ( "indices", E.list E.int (List.reverse mesh.indices) )
                        , ( "palette", E.list E.int dimensions.palette )
                        ]
                    )

        _ ->
            D.fail "A hull needs a first and last frame"
