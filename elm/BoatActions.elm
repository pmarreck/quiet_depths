module BoatActions exposing (decoder)

{-| Orders from the bridge, propulsion panel, chart and operation card
produce ordered updates, log entries and notices for the native host.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E
import Sim.Equipment as Equipment
import Sim.Math as M
import Sim.PowerPlant exposing (snorkelDepth)


type Effect
    = Order (List ( String, E.Value ))
    | Home
    | Log String (Maybe String)
    | Toast String
    | Refresh


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "toggleEngine" ->
                        D.map3 toggleEngine (patrol "engine" D.string) (patrol "depth" D.float) (patrol "fuel" D.float)

                    "chooseEngine" ->
                        D.map4 chooseEngine (D.field "engine" D.string) (patrol "depth" D.float) (patrol "fuel" D.float) (D.field "generator" D.float)

                    "dieselRouting" ->
                        D.map2 routeDiesel (D.field "mode" D.string) (D.field "label" D.string)

                    "silent" ->
                        D.map4 silent (D.field "view" D.string) (D.field "forceBoat" D.bool) (patrol "silent" D.bool) (patrol "targetSpeed" D.float)

                    "repairs" ->
                        D.map4 repairs
                            (D.field "patrol" repairDecoder)
                            (patrol "repairLimits" (D.dict D.float))
                            (D.field "battery" D.float)
                            (D.field "generator" D.float)

                    "clearRoute" ->
                        D.succeed [ Order [ ( "route", E.null ) ], Toast "Waypoint cleared. Holding ordered heading." ]

                    "returnHome" ->
                        D.map home (patrol "mission" D.string)

                    "approach" ->
                        D.map (Maybe.map approach >> Maybe.withDefault []) (D.field "approach" (D.nullable approachDecoder))

                    "hold" ->
                        D.map2 hold (patrol "depth" D.float) (D.field "approach" (D.nullable approachDecoder))

                    _ ->
                        D.fail ("Unknown boat action " ++ kind)
            )
        |> D.map (E.list effect)


patrol : String -> D.Decoder a -> D.Decoder a
patrol field =
    D.at [ "patrol", field ]


effect : Effect -> E.Value
effect change =
    case change of
        Order fields ->
            E.object [ ( "kind", E.string "order" ), ( "fields", E.object fields ) ]

        Home ->
            E.object [ ( "kind", E.string "home" ) ]

        Log words category ->
            E.object [ ( "kind", E.string "log" ), ( "text", E.string words ), ( "category", Maybe.map E.string category |> Maybe.withDefault E.null ) ]

        Toast words ->
            E.object [ ( "kind", E.string "toast" ), ( "text", E.string words ) ]

        Refresh ->
            E.object [ ( "kind", E.string "refresh" ) ]


electric : Effect
electric =
    Order [ ( "engine", E.string "electric" ) ]


diesel : Effect
diesel =
    Order [ ( "engine", E.string "diesel" ), ( "silent", E.bool False ) ]


toggleEngine : String -> Float -> Float -> List Effect
toggleEngine current depth fuel =
    if current == "diesel" then
        [ electric ]

    else if snorkelDepth < depth || fuel <= 0 then
        [ Toast "Diesel needs air above 14 m and fuel." ]

    else
        [ diesel ]


chooseEngine : String -> Float -> Float -> Float -> List Effect
chooseEngine choice depth fuel generator =
    case choice of
        "electric" ->
            [ electric, Log "Electric motors engaged." Nothing ]

        "diesel" ->
            if snorkelDepth < depth then
                [ Toast "Diesel needs air. Rise to 14 meters or less first." ]

            else if fuel <= 0 then
                [ Toast "Diesel fuel exhausted." ]

            else
                [ diesel
                , Log
                    (if M.truthy generator then
                        "Diesel generator online."

                     else
                        "Diesel selected. Generator or fuel feed offline."
                    )
                    (Just "warning")
                ]

        _ ->
            []


routeDiesel : String -> String -> List Effect
routeDiesel mode label =
    [ Order [ ( "dieselMode", E.string mode ) ]
    , Log ("Diesel power set to " ++ label ++ ".") Nothing
    ]


silent : String -> Bool -> Bool -> Float -> List Effect
silent view force current speed =
    if view == "drone" && not force then
        []

    else if current then
        [ Order [ ( "silent", E.bool False ) ], Refresh ]

    else
        [ Order [ ( "silent", E.bool True ), ( "targetSpeed", E.float (M.clamp -3 3 speed) ) ]
        , Log "Rig for silent running. Maximum three knots." Nothing
        , Refresh
        ]


type alias Repairs =
    { systems : Dict String Float, hull : Float, fuelFire : Float, fuelLeak : Float, flood : Float, water : Float }


repairDecoder : D.Decoder Repairs
repairDecoder =
    D.map6 Repairs
        (D.field "systems" (D.dict D.float))
        (D.field "hull" D.float)
        (D.field "fuelFire" D.float)
        (D.field "fuelLeak" D.float)
        (D.field "flood" D.float)
        (D.field "water" D.float)


repairs : Repairs -> Dict String Float -> Float -> Float -> List Effect
repairs boat limits battery generator =
    let
        condition : String -> Float
        condition key =
            Dict.get key boat.systems |> Maybe.withDefault (0 / 0)

        canRepair : String -> Float -> Bool
        canRepair key health =
            0 < health && health < (Dict.get key limits |> Maybe.withDefault (0 / 0))
    in
    if condition "crew" <= 0 then
        [ Toast "No repair crew available." ]

    else if not (M.truthy battery || M.truthy generator) then
        [ Toast "Damage control needs electrical power." ]

    else if List.any M.truthy [ boat.fuelFire, boat.fuelLeak, boat.flood, boat.water ] || canRepair "hull" boat.hull || List.any (\system -> canRepair system (condition system)) (List.map Equipment.systemKey Equipment.systems) then
        [ Order [ ( "repair", E.float 120 ) ]
        , Log "Damage control assigned. Sealing leaks, restoring equipment and pumping the bilge." Nothing
        , Toast "Damage control working for 2 minutes. Uses battery."
        ]

    else
        [ Toast "No leaks or damage within onboard repair limits." ]


home : String -> List Effect
home mission =
    [ Home
    , Order [ ( "targetSpeed", E.float 6 ), ( "silent", E.bool False ) ]
    , Toast
        (if mission == "sneaky-seamen" then
            "Gate B plotted. Cross at any depth."

         else
            "Extraction plotted. Surface inside the pickup circle to finish."
        )
    ]


type alias Approach =
    { x : Float, y : Float, radius : Float, depth : Float }


approachDecoder : D.Decoder Approach
approachDecoder =
    D.map4 Approach (D.field "x" D.float) (D.field "y" D.float) (D.field "radius" D.float) (D.field "depth" D.float)


approach : Approach -> List Effect
approach target =
    [ Order
        [ ( "route", E.object [ ( "x", E.float target.x ), ( "y", E.float target.y ), ( "radius", E.float target.radius ) ] )
        , ( "targetDepth", E.float target.depth )
        , ( "targetSpeed", E.float 3 )
        , ( "silent", E.bool False )
        ]
    , Toast "Approach plotted. Sub will stop beside the site. Watch clearance."
    ]


hold : Float -> Maybe Approach -> List Effect
hold depth target =
    [ Order [ ( "route", E.null ), ( "targetSpeed", E.float 0 ), ( "targetDepth", E.float (Maybe.map .depth target |> Maybe.withDefault depth) ) ]
    , Toast "All stop. Ballast and planes holding ordered depth."
    ]
