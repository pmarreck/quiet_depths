module TorpedoCamera exposing (Choice(..), Focus, Position, Track, TrackingShot, choose, enabled, focus, playerShots)

{-| Orbit follows the player's torpedoes in launch order. Zero returns to
the submarine. An unavailable number leaves the camera where it is.
After a followed torpedo disappears, hold on its last position briefly.
-}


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
