module Sim.Vessel exposing (Civilian(..), CivilianSize, Kind(..), Side(..), SurfaceShip(..), SurfaceSize, bilgeCapacity, civilianSize, fromName, hasCollapsibleCompartments, isCivilian, kindDecoder, kindName, kinds, launchSize, sideName, sides, surfaceSize)

{-| The kinds of vessel at sea in a patrol, and the side a fleet ship fights
on, with the names saves use for them.
-}

import Json.Decode as D


type SurfaceShip
    = Merchant
    | Escort
    | Fishing
    | Carrier
    | Civilian Civilian


type Civilian
    = Tanker
    | Sailboat
    | Motorboat
    | Speedboat


type alias CivilianSize =
    { halfLength : Float, halfBeam : Float, draft : Float, freeboard : Float, height : Float }


civilianSize : Civilian -> CivilianSize
civilianSize civilian =
    case civilian of
        Tanker ->
            CivilianSize 96 16 9 7 28

        Sailboat ->
            CivilianSize 7.8 2.15 1.8 1.15 14.5

        Motorboat ->
            CivilianSize 5.9 1.85 0.7 0.88 2.9

        Speedboat ->
            CivilianSize 5.2 1.35 0.44 0.61 1.55


type alias SurfaceSize =
    { halfLength : Float, halfBeam : Float, draft : Float, freeboard : Float }


surfaceSize : SurfaceShip -> SurfaceSize
surfaceSize ship =
    case ship of
        Merchant ->
            SurfaceSize 65 13.4 8.2 7.9

        Escort ->
            SurfaceSize 65 10.3 6.6 6.4

        Fishing ->
            SurfaceSize 59 14.2 8.4 6.7

        Carrier ->
            SurfaceSize 105 16.5 10.2 8.5

        Civilian kind ->
            let
                spec : CivilianSize
                spec =
                    civilianSize kind
            in
            SurfaceSize spec.halfLength spec.halfBeam spec.draft spec.freeboard


launchSize : SurfaceSize
launchSize =
    SurfaceSize 3.05 1.05 0.44 0.55


type Kind
    = Surface SurfaceShip
    | Submarine


{-| Automatic bilge capacity in flood units per patrol second.
-}
bilgeCapacity : Kind -> Float
bilgeCapacity kind =
    case kind of
        Surface (Civilian Sailboat) ->
            0.18

        Surface (Civilian Motorboat) ->
            0.22

        Surface (Civilian Speedboat) ->
            0.16

        _ ->
            0


hasCollapsibleCompartments : Kind -> Bool
hasCollapsibleCompartments kind =
    case kind of
        Surface (Civilian civilian) ->
            case civilian of
                Tanker ->
                    True

                Sailboat ->
                    False

                Motorboat ->
                    False

                Speedboat ->
                    False

        _ ->
            True


isCivilian : Kind -> Bool
isCivilian kind =
    case kind of
        Surface (Civilian _) ->
            True

        _ ->
            False


type Side
    = Friendly
    | Hostile


kindName : Kind -> String
kindName kind =
    case kind of
        Surface Merchant ->
            "merchant"

        Surface Escort ->
            "escort"

        Surface Fishing ->
            "fishing"

        Surface Carrier ->
            "carrier"

        Surface (Civilian Tanker) ->
            "tanker"

        Surface (Civilian Sailboat) ->
            "sailboat"

        Surface (Civilian Motorboat) ->
            "motorboat"

        Surface (Civilian Speedboat) ->
            "speedboat"

        Submarine ->
            "sub"


kindDecoder : D.Decoder Kind
kindDecoder =
    D.string
        |> D.andThen
            (\name ->
                case fromName name of
                    Just kind ->
                        D.succeed kind

                    Nothing ->
                        D.fail ("Unknown vessel kind " ++ name)
            )


fromName : String -> Maybe Kind
fromName name =
    List.filter (\kind -> kindName kind == name) kinds |> List.head


{-| Every kind. A new one must be given its place in this chain before the
module compiles.
-}
kinds : List Kind
kinds =
    let
        from : Kind -> List Kind
        from kind =
            kind
                :: (case kind of
                        Surface Merchant ->
                            from (Surface Escort)

                        Surface Escort ->
                            from (Surface Fishing)

                        Surface Fishing ->
                            from (Surface Carrier)

                        Surface Carrier ->
                            from (Surface (Civilian Tanker))

                        Surface (Civilian Tanker) ->
                            from (Surface (Civilian Sailboat))

                        Surface (Civilian Sailboat) ->
                            from (Surface (Civilian Motorboat))

                        Surface (Civilian Motorboat) ->
                            from (Surface (Civilian Speedboat))

                        Surface (Civilian Speedboat) ->
                            from Submarine

                        Submarine ->
                            []
                   )
    in
    from (Surface Merchant)


sideName : Side -> String
sideName side =
    case side of
        Friendly ->
            "friendly"

        Hostile ->
            "hostile"


sides : List Side
sides =
    let
        from : Side -> List Side
        from side =
            side
                :: (case side of
                        Friendly ->
                            from Hostile

                        Hostile ->
                            []
                   )
    in
    from Friendly
