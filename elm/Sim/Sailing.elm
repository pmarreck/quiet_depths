module Sim.Sailing exposing (race, sail)

{-| A Bermuda-rigged displacement boat. Apparent wind loads the sail, water
drag limits forward travel, and a ballasted keel supplies righting moment.
-}

import Sim.Coast as Coast exposing (Coastline)
import Sim.Finite as F
import Sim.Greybank exposing (Point)
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.NavigationMarks as Marks
import Sim.Ship as Ship exposing (Sailing, Ship)
import Sim.Vessel exposing (Civilian(..), Kind(..), SurfaceShip(..))


windFrom : Float
windFrom =
    90


closeHauled : Float
closeHauled =
    48


knots : Float
knots =
    0.514444


type alias Load =
    { drive : Float, heel : Float, sheet : Float }


load : Float -> Float -> Float -> Load
load wind speed heading =
    let
        air : Float
        air =
            F.ratio wind 3.6 |> Maybe.withDefault 0

        relative : Float
        relative =
            Mechanics.rad (Mechanics.delta windFrom heading)

        longitudinal : Float
        longitudinal =
            air * cos relative + speed

        starboard : Float
        starboard =
            air * sin relative

        angle : Float
        angle =
            atan2 (M.abs starboard) longitudinal

        -- The two sails are trimmed together. They luff close to the wind and
        -- reef in hard wind. Force is dynamic pressure times effective area.
        area : Float
        area =
            M.clamp 14 54 (54 - (wind - 32) * 0.62)

        pressure : Float
        pressure =
            0.6125 * (longitudinal * longitudinal + starboard * starboard) * area

        filled : Float
        filled =
            F.ratio (angle - 0.34) 0.35 |> Maybe.map (M.clamp 0 1) |> Maybe.withDefault 0

        lift : Float
        lift =
            pressure * filled * 0.86 * sin angle

        drag : Float
        drag =
            pressure * (0.06 + filled * (0.17 + 0.38 * fourth (sin (angle * 0.5))))

        -- A 4.6 m lever turns side load into a moment. The 1.8 tonne bulb
        -- sits 1.35 m below flotation and the hull supplies initial stability.
        stiffness : Float
        stiffness =
            9.81 * (1800 * 1.35 + 6100 * 0.68)

        heel : Float
        heel =
            case F.divisor stiffness of
                Just keel ->
                    let
                        side : Float
                        side =
                            (lift * M.max 0 (cos angle) + drag * sin angle) * M.sign starboard
                    in
                    case F.divide (side * 4.6) keel of
                        F.Within ratio ->
                            F.bounded (F.literal -0.88) (F.literal 0.88) ratio |> F.toUnit |> F.arcsine |> F.value

                        _ ->
                            0

                Nothing ->
                    0
    in
    Load (lift * sin angle - drag * cos angle) heel (negate (M.sign starboard) * M.clamp 0.08 1.38 (0.6 * (angle - 0.42)))


fourth : Float -> Float
fourth x =
    F.powerOf (M.abs x) (F.literal 4) |> Maybe.withDefault 0


race : List Ship
race =
    let
        entry : Int -> String -> Point -> Int -> Ship
        entry index name point tack =
            let
                heading : Float
                heading =
                    windFrom - closeHauled * toFloat tack

                ship : Ship
                ship =
                    Ship.fresh
                        { id = "regatta-" ++ String.fromInt index, name = name, kind = Surface (Civilian Sailboat), x = point.x, y = point.y, heading = heading, speed = 3 }
            in
            { ship | military = Just False, lights = Just True, sailing = Just (Sailing windFrom (Just 0) tack 0) }
    in
    [ entry 1 "Aster" { x = -3665, y = 2525 } 1
    , entry 2 "Petrel" { x = -3707, y = 2549 } -1
    , entry 3 "Sea Lark" { x = -3741, y = 2500 } 1
    ]


mark : Int -> Maybe Point
mark leg =
    List.head (List.drop leg Marks.raceCourse) |> Maybe.map .rounding


sail : Maybe Coastline -> Float -> Float -> Ship -> Ship
sail chart wind dt ship =
    let
        rig : Sailing
        rig =
            Maybe.withDefault (Sailing ship.heading Nothing 1 0) ship.sailing

        leg : Maybe Int
        leg =
            case rig.leg of
                Just trip ->
                    if Maybe.withDefault False (Maybe.map (\point -> Mechanics.distance ship point < 15) (mark trip)) then
                        Just (trip + 1)

                    else
                        rig.leg

                Nothing ->
                    Nothing

        target : Maybe Point
        target =
            Maybe.andThen mark leg

        course : Float
        course =
            target |> Maybe.map (Mechanics.bearing ship) |> Maybe.withDefault rig.course

        tack : Int
        tack =
            case target of
                Just point ->
                    if ship.y + 38 < point.y then
                        1

                    else if point.y + 38 < ship.y then
                        -1

                    else
                        rig.tack

                Nothing ->
                    rig.tack

        pointOfSail : Float
        pointOfSail =
            if M.abs (Mechanics.delta course windFrom) < closeHauled then
                windFrom - closeHauled * toFloat tack

            else
                course

        turn : Float
        turn =
            Mechanics.delta pointOfSail ship.heading

        limit : Float
        limit =
            6 * dt

        proposed : Float
        proposed =
            M.remainder (ship.heading + M.clamp -limit limit turn + 360) 360

        ( x, y ) =
            Mechanics.project ship.x ship.y proposed 32 1

        heading : Float
        heading =
            if Coast.chartDepth chart x y < 5 then
                M.remainder (ship.heading + limit + 360) 360

            else
                proposed

        speed : Float
        speed =
            ship.speed * knots

        force : Load
        force =
            load wind speed heading

        flow : Float
        flow =
            104 * speed * speed + 13 * fourth speed

        blend : Float
        blend =
            M.clamp 0 1 (dt * 0.58)

        heel : Float
        heel =
            Maybe.withDefault 0 ship.roll
    in
    { ship
        | heading = heading
        , speed = F.ratio (dt * (force.drive - flow)) 6100 |> Maybe.andThen (\change -> F.ratio (M.clamp 0 4.38 (speed + change)) knots) |> Maybe.withDefault ship.speed
        , roll = Just (F.endFade (heel + (force.heel - heel) * blend))
        , sailing = Just { rig | leg = leg, tack = tack, sheet = F.endFade (rig.sheet + (force.sheet - rig.sheet) * blend) }
    }
