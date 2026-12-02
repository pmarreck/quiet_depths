module TorpedoCamera exposing (Choice(..), choose, playerShots)

{-| Orbit follows the player's torpedoes in launch order. Zero returns to
the submarine. An unavailable number leaves the camera where it is.
-}


type Choice
    = Unchanged
    | Submarine
    | Torpedo Int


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
