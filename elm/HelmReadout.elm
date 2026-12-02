module HelmReadout exposing (Axis(..), Display, Helm, Limits, Preset, Reading, axis, describe, limits, positions)

{-| The limits and readouts shared by the helm sliders and exact order sheet.
-}

import Sim.Math as Math
import Sim.PowerPlant as Power
import Sim.Text exposing (toFixed)
import Sim.VehicleStatus exposing (isSurfaced)
import UiText


type Axis
    = Heading
    | Depth
    | Speed


axis : String -> Maybe Axis
axis name =
    case name of
        "heading" ->
            Just Heading

        "depth" ->
            Just Depth

        "speed" ->
            Just Speed

        _ ->
            Nothing


type alias Helm =
    { heading : Float, targetHeading : Float, depth : Float, targetDepth : Float, speed : Float, targetSpeed : Float }


type alias Reading =
    { helm : Helm, drone : Bool, noise : Float, enabled : Bool, handled : Int }


type alias Limits =
    { min : Float, max : Float, step : Float }


limits : Axis -> Bool -> Limits
limits which drone =
    case which of
        Heading ->
            Limits 0 359.9 0.1

        Depth ->
            Limits 0 280 1

        Speed ->
            if drone then
                Limits -3 10 0.1

            else
                Limits -4 17 0.1


positions : Axis -> Helm -> ( Float, Float )
positions which helm =
    case which of
        Heading ->
            ( helm.heading, helm.targetHeading )

        Depth ->
            ( helm.depth, helm.targetDepth )

        Speed ->
            ( helm.speed, helm.targetSpeed )


type alias Preset =
    { label : String, value : Float }


type alias Display =
    { value : String
    , sublabel : String
    , sublabelColor : String
    , min : Float
    , max : Float
    , step : Float
    , requested : Float
    , actual : Float
    , actualPercent : Float
    , valueText : String
    , ariaLabel : String
    , act : String
    , req : String
    , enabled : Bool
    , presets : List Preset
    , handled : Int
    }


describe : Axis -> Reading -> Display
describe which r =
    let
        range : Limits
        range =
            limits which r.drone

        ( actual, requested ) =
            positions which r.helm

        tick : Float
        tick =
            if which == Speed && not r.drone && actual > 0 then
                actual * 17 / Power.surfaceKnots

            else
                actual

        figures : { actual : String, requested : String }
        figures =
            { actual = toFixed 1 actual, requested = toFixed 1 requested }

        base : Display
        base =
            { value = figures.actual
            , sublabel = ""
            , sublabelColor = ""
            , min = range.min
            , max = range.max
            , step = range.step
            , requested = requested
            , actual = actual
            , actualPercent = Math.clamp 0 100 ((tick - range.min) / (range.max - range.min) * 100)
            , valueText = "Actual " ++ figures.actual ++ "; requested " ++ figures.requested
            , ariaLabel = "Requested heading"
            , act = "ACT " ++ figures.actual
            , req = "REQ " ++ figures.requested
            , enabled = r.enabled
            , presets = []
            , handled = r.handled
            }
    in
    case which of
        Heading ->
            let
                heading : String
                heading =
                    UiText.compass actual
            in
            { base | value = heading, act = "ACT " ++ heading ++ "°", req = "REQ " ++ UiText.compass requested ++ "°" }

        Depth ->
            { base
                | value = String.fromInt (round actual)
                , sublabel = depthBand r
                , ariaLabel = "Requested depth"
                , act = "ACT " ++ toFixed 0 actual ++ " m"
                , req = "REQ " ++ toFixed 0 requested ++ " m"
                , presets = [ Preset "SURFACE" 0, Preset "SCOPE" 12, Preset "DIVE" 90 ]
            }

        Speed ->
            let
                throttle : String
                throttle =
                    String.fromInt (round (Power.throttlePercent requested)) ++ "%"
            in
            { base
                | sublabel = speedBand r
                , sublabelColor =
                    if not r.drone && r.noise > 55 then
                        "var(--red)"

                    else
                        "var(--green)"
                , valueText =
                    if r.drone then
                        base.valueText

                    else
                        throttle ++ " throttle, actual " ++ figures.actual ++ " knots"
                , ariaLabel =
                    if r.drone then
                        "Requested ROV speed"

                    else
                        "Submarine throttle"
                , act = base.act ++ " kn"
                , req =
                    if r.drone then
                        base.req ++ " kn"

                    else
                        "THR " ++ throttle
            }


depthBand : Reading -> String
depthBand r =
    if isSurfaced r.helm then
        "SURFACED"

    else if r.drone then
        "ROV"

    else if r.helm.depth <= 15 then
        "SCOPE"

    else if r.helm.depth > 220 then
        "STRAIN"

    else
        "SUBMERGED"


speedBand : Reading -> String
speedBand r =
    if r.drone then
        if r.helm.speed < 0 then
            "ASTERN"

        else
            "ROV"

    else if r.noise < 28 then
        "QUIET"

    else if r.noise < 55 then
        "AUDIBLE"

    else
        "LOUD"
