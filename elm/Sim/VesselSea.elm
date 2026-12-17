module Sim.VesselSea exposing (Ride, helm, ride, weatherMotion)

{-| How displacement hulls respond to the shared surface. Hull size sets the
support levers and lag. The sea has a prevailing easterly here, matching the
dominant westbound wave and the renderer's blowing crests.
-}

import Sim.Coast as Coast exposing (Coastline)
import Sim.Finite as F
import Sim.Math as M
import Sim.Mechanics as Mechanics
import Sim.Ship exposing (Ship)
import Sim.SurfaceMotion as Motion
import Sim.Vessel as Vessel exposing (Kind(..), SurfaceSize)


type alias Ride =
    { height : Float, pitch : Float, roll : Float }


ride : SurfaceSize -> { a | x : Float, y : Float, heading : Float } -> Motion.Sea b -> Float -> Ride
ride size hull sea time =
    let
        lag : Float
        lag =
            M.min 1.55 (0.12 + size.halfLength * 0.018)

        sample : Float -> Float -> Float
        sample x y =
            Motion.surfaceHeight x y (time - lag) sea

        ( height, pitch, roll ) =
            Motion.hullSupport sample hull (0.7 * size.halfLength) (0.8 * size.halfBeam)

        stability : Float
        stability =
            M.clamp 0.64 1.22 (1.38 - size.halfBeam * 0.073)
    in
    Ride height (atan pitch) (atan roll * stability)


seaHeading : Float
seaHeading =
    90


helm : Maybe Coastline -> Float -> Float -> Ship -> Ship
helm chart scale dt ship =
    case ship.kind of
        Surface kind ->
            let
                size : SurfaceSize
                size =
                    Vessel.surfaceSize kind

                threshold : Float
                threshold =
                    1.65 + 0.012 * size.halfLength

                rough : Bool
                rough =
                    (if ship.weatherCourse == Nothing then
                        threshold

                     else
                        threshold - 0.12
                    )
                        < scale
            in
            if ship.disabled == Just True || ship.speed <= 0 || (not rough && ship.weatherCourse == Nothing) then
                ship

            else
                let
                    course : Float
                    course =
                        if rough then
                            seaHeading

                        else
                            Maybe.withDefault ship.heading ship.weatherCourse

                    turn : Float
                    turn =
                        Mechanics.delta course ship.heading

                    turnLimit : Float
                    turnLimit =
                        dt * (F.ratio 22 size.halfLength |> Maybe.map (M.clamp 0.5 5) |> Maybe.withDefault 0)

                    target : Float
                    target =
                        if M.abs turn <= turnLimit then
                            course

                        else
                            M.remainder (ship.heading + M.clamp -turnLimit turnLimit turn + 360) 360

                    ( aheadX, aheadY ) =
                        Mechanics.project ship.x ship.y target (2 * size.halfLength + 125) 1
                in
                if Coast.chartDepth chart aheadX aheadY < size.draft + 4 then
                    ship

                else
                    { ship
                        | heading = target
                        , weatherCourse =
                            if rough then
                                Just (Maybe.withDefault ship.heading ship.weatherCourse)

                            else if M.abs turn <= turnLimit then
                                Nothing

                            else
                                ship.weatherCourse
                    }

        Submarine ->
            ship


{-| Disabled hulls drift leeward. The small craft pump at a bounded rate
between and during boarding waves. A broadside can still take water faster
than the pumps remove it and lose enough righting ability to capsize.
-}
weatherMotion : Maybe Coastline -> Motion.Sea a -> Float -> Float -> Ship -> Ship
weatherMotion chart sea time dt ship =
    case ship.kind of
        Surface kind ->
            if sea.waveScale <= 1.9 then
                updateBilge dt 0 ship

            else
                let
                    size : SurfaceSize
                    size =
                        Vessel.surfaceSize kind

                    stopped : Bool
                    stopped =
                        ship.disabled == Just True

                    leeway : Float
                    leeway =
                        if stopped then
                            (sea.waveScale - 1.9) * dt * Maybe.withDefault 0 (F.ratio 1.1 (1 + size.draft * 0.3))

                        else
                            0

                    drifted : Ship
                    drifted =
                        if 0 < leeway && size.draft < Coast.chartDepth chart (ship.x - leeway) ship.y then
                            { ship | x = ship.x - leeway }

                        else
                            ship
                in
                if size.freeboard < 2 && M.abs (Maybe.withDefault 0 ship.roll) < pi * 0.5 then
                    takeSeas size sea time dt drifted

                else
                    drifted

        Submarine ->
            ship


takeSeas : SurfaceSize -> Motion.Sea a -> Float -> Float -> Ship -> Ship
takeSeas size sea time dt ship =
    let
        hull : Ride
        hull =
            ride size ship sea time

        side : Float
        side =
            if hull.roll < 0 then
                90

            else
                -90

        ( edgeX, edgeY ) =
            Mechanics.project ship.x ship.y (ship.heading + side) size.halfBeam 1

        greenWater : Float
        greenWater =
            Motion.surfaceHeight edgeX edgeY time sea
                - (hull.height + size.freeboard * cos hull.roll - size.halfBeam * M.abs (sin hull.roll) - Maybe.withDefault 0 ship.sinkDepth)

        pumped : Ship
        pumped =
            updateBilge dt (M.clamp 0 1.2 ((greenWater - 0.18) * 0.4)) ship

        flood : Float
        flood =
            Maybe.withDefault 0 pumped.flood

        broadside : Bool
        broadside =
            let
                angle : Float
                angle =
                    M.abs (Mechanics.delta seaHeading ship.heading)
            in
            55 < angle && angle < 125
    in
    if broadside && 2.15 < flood && 0.2 < greenWater && 0.22 + 0.12 * size.draft < M.abs hull.roll then
        { pumped
            | roll =
                Just
                    (if hull.roll < 0 then
                        -2.55

                     else
                        2.55
                    )
            , flood = Just (M.max 12 flood)
            , disabled = Just True
            , speed = 0
        }

    else
        pumped


updateBilge : Float -> Float -> Ship -> Ship
updateBilge dt ingress ship =
    let
        current : Float
        current =
            Maybe.withDefault 0 ship.flood

        rate : Float
        rate =
            if 0 < current + ingress && M.abs (Maybe.withDefault 0 ship.roll) < pi * 0.5 then
                Vessel.bilgeCapacity ship.kind
                    * (if ship.disabled == Just True then
                        0.5

                       else
                        1
                      )

            else
                0

        next : Float
        next =
            M.max 0 (current + dt * (ingress - rate))
    in
    if next == current then
        ship

    else
        { ship | flood = Just next }
