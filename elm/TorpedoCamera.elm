module TorpedoCamera exposing (Choice(..), choose, decoder, enabled, playerShots)

{-| Orbit follows the player's torpedoes in launch order. Zero returns to
the submarine. An unavailable number leaves the camera where it is.
After a followed torpedo disappears, hold on its last position briefly.
-}

import Json.Decode as D
import Json.Encode as E
import RenderSurface exposing (encodePoint, pointDecoder)


type Choice
    = Unchanged
    | Submarine
    | Torpedo Int


enabled : Bool -> Bool -> Bool
enabled orbit torpedoCam =
    orbit && torpedoCam


playerShots : List { a | id : Int, owner : String } -> List { a | id : Int, owner : String }
playerShots =
    List.filter (\shot -> shot.owner == "player") >> List.sortBy .id


choose : Int -> List { a | id : Int, owner : String } -> Choice
choose digit shots =
    if digit == 0 then
        Submarine

    else if digit < 0 then
        Unchanged

    else
        playerShots shots
            |> List.drop (digit - 1)
            |> List.head
            |> Maybe.map (.id >> Torpedo)
            |> Maybe.withDefault Unchanged


type alias Position =
    { x : Float, y : Float, depth : Float }


type alias TrackingShot =
    { id : Int, x : Float, y : Float, depth : Float }


type alias Track =
    { follow : Maybe Int, last : Maybe Position, lostAt : Maybe Float }


type alias Focus =
    { state : Track, focus : Maybe Position }


decoder : D.Decoder E.Value
decoder =
    D.map3 (\track shots time -> encodeFocus (focus track shots time))
        (D.field "track" trackDecoder)
        (D.field "shots" (D.list shotDecoder))
        (D.field "time" D.float)


trackDecoder : D.Decoder Track
trackDecoder =
    D.map3 Track
        (D.field "follow" (D.nullable D.int))
        (D.field "last" (D.nullable pointDecoder))
        (D.field "lostAt" (D.nullable D.float))


shotDecoder : D.Decoder TrackingShot
shotDecoder =
    D.map2 (\id position -> TrackingShot id position.x position.y position.depth)
        (D.field "id" D.int)
        pointDecoder


encodeFocus : Focus -> E.Value
encodeFocus result =
    let
        track : Track
        track =
            result.state
    in
    E.object
        [ ( "state"
          , E.object
                [ ( "follow", encodeOptional E.int track.follow )
                , ( "last", encodeOptional encodePoint track.last )
                , ( "lostAt", encodeOptional E.float track.lostAt )
                ]
          )
        , ( "focus", encodeOptional encodePoint result.focus )
        ]


encodeOptional : (a -> E.Value) -> Maybe a -> E.Value
encodeOptional encode =
    Maybe.map encode >> Maybe.withDefault E.null


focus : Track -> List TrackingShot -> Float -> Focus
focus track shots time =
    case track.follow of
        Nothing ->
            Focus track Nothing

        Just id ->
            case positionOf id shots of
                Just position ->
                    Focus { track | last = Just position, lostAt = Nothing } (Just position)

                Nothing ->
                    let
                        since : Float
                        since =
                            Maybe.withDefault time track.lostAt
                    in
                    if track.last /= Nothing && time - since < 4 then
                        Focus { track | lostAt = Just since } track.last

                    else
                        Focus (Track Nothing Nothing Nothing) Nothing


positionOf : Int -> List TrackingShot -> Maybe Position
positionOf id shots =
    case shots of
        shot :: rest ->
            if shot.id == id then
                Just (Position shot.x shot.y shot.depth)

            else
                positionOf id rest

        [] ->
            Nothing
