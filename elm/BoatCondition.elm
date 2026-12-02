port module BoatCondition exposing (Display, Reading, Subsystem, describe, main)

{-| The condition part of the boat panel: pressure hull strength and limits,
the one-line damage status with the damage-control order, and the subsystem
and buoyancy details. Elm formats the figures and selects the most urgent
fault for the status line.
-}

import Browser
import Html exposing (Html, b, button, details, div, i, p, span, summary, text)
import Html.Attributes exposing (class, disabled, id, style, title)
import Html.Events exposing (onClick)
import Sim.Text exposing (toFixed)


type alias Subsystem =
    { name : String, condition : Float, label : String }


type alias Reading =
    { hull : Float
    , hullLabel : String
    , limit : Float
    , outerHull : Float
    , flood : Float
    , water : Float
    , fuelFire : Bool
    , fuelLeak : Bool
    , repair : Float
    , systemConditions : List Float
    , subsystems : List Subsystem
    , ballast : Float
    , vertical : Float
    , rpm : Float
    , cavitation : Float
    , repairEnabled : Bool
    }


type alias Display =
    { hull : Float
    , hullText : String
    , hullLimits : String
    , outerHull : Float
    , flood : Float
    , floodText : String
    , waterText : String
    , fuelFire : Bool
    , fuelLeak : Bool
    , repair : Float
    , systemConditions : List Float
    , subsystems : List Subsystem
    , ballast : Float
    , ballastText : String
    , verticalText : String
    , rpmText : String
    , cavitation : Float
    , repairEnabled : Bool
    }


describe : Reading -> Display
describe r =
    let
        floodFigure : Float -> String
        floodFigure figure =
            if r.flood > 0 then
                toFixed 1 figure

            else
                ""
    in
    { hull = r.hull
    , hullText = String.fromInt (round r.hull)
    , hullLimits = "Outer hull " ++ String.fromInt (floor r.outerHull) ++ "% · Pressure hull " ++ r.hullLabel ++ " · Depth limit " ++ String.fromFloat r.limit ++ " m"
    , outerHull = r.outerHull
    , flood = r.flood
    , floodText = floodFigure r.flood
    , waterText = floodFigure r.water
    , fuelFire = r.fuelFire
    , fuelLeak = r.fuelLeak
    , repair = r.repair
    , systemConditions = r.systemConditions
    , subsystems = r.subsystems
    , ballast = r.ballast
    , ballastText = toFixed 0 (abs (r.ballast * 100))
    , verticalText = toFixed 2 r.vertical
    , rpmText = toFixed 0 r.rpm
    , cavitation = r.cavitation
    , repairEnabled = r.repairEnabled
    }


port boatReading : (Reading -> msg) -> Sub msg


port boatOrder : String -> Cmd msg


type Msg
    = Read Reading
    | OrderDamageControl


{-| The status line names the most urgent fault first.
-}
type Status
    = FuelFire
    | FuelLeak
    | Repairing
    | Flooding
    | PressureHullDamaged
    | OuterHullDamaged
    | SubsystemDamage
    | Nominal


status : Display -> Status
status r =
    if r.fuelFire then
        FuelFire

    else if r.fuelLeak then
        FuelLeak

    else if r.repair > 0 then
        Repairing

    else if r.flood > 0 then
        Flooding

    else if r.hull < 99.9 then
        PressureHullDamaged

    else if r.outerHull < 99.9 then
        OuterHullDamaged

    else if List.any (\v -> v < 100) r.systemConditions then
        SubsystemDamage

    else
        Nominal


statusText : Display -> Status -> String
statusText r s =
    case s of
        FuelFire ->
            "FUEL FIRE"

        FuelLeak ->
            "FUEL TANK LEAK"

        Repairing ->
            "DAMAGE CONTROL WORKING"

        Flooding ->
            "FLOODING · " ++ r.floodText ++ " T/MIN · " ++ r.waterText ++ " T ABOARD"

        PressureHullDamaged ->
            "PRESSURE HULL DAMAGED"

        OuterHullDamaged ->
            "OUTER HULL DAMAGED"

        SubsystemDamage ->
            "SUBSYSTEM DAMAGE"

        Nominal ->
            "ALL SYSTEMS NOMINAL"


type Severity
    = Alarm
    | Caution
    | Clear


{-| Bad news reads red: fire, leaking fuel, water coming in or a damaged
pressure hull. Damage that does not threaten the boat reads gold. While damage
control works, the line takes the color of the worst fault it is working on,
and gold once only the work itself remains.
-}
severity : Display -> Status -> Severity
severity r s =
    case s of
        FuelFire ->
            Alarm

        FuelLeak ->
            Alarm

        Flooding ->
            Alarm

        PressureHullDamaged ->
            Alarm

        OuterHullDamaged ->
            Caution

        SubsystemDamage ->
            Caution

        Nominal ->
            Clear

        Repairing ->
            let
                underlying : Display
                underlying =
                    { r | repair = 0 }
            in
            case severity underlying (status underlying) of
                Clear ->
                    Caution

                worst ->
                    worst


severityColor : Severity -> String
severityColor s =
    case s of
        Alarm ->
            "var(--red)"

        Caution ->
            "var(--gold)"

        Clear ->
            "var(--green)"


statusColor : Display -> String
statusColor r =
    severityColor (severity r (status r))


buoyancy : Display -> String
buoyancy r =
    "BALLAST "
        ++ (if r.ballast > 0 then
                "FLOODING"

            else
                "BLOWING"
           )
        ++ " "
        ++ r.ballastText
        ++ "% · VERTICAL "
        ++ r.verticalText
        ++ " M/S · "
        ++ r.rpmText
        ++ " RPM"
        ++ (if r.cavitation > 0.05 then
                " · CAVITATING"

            else
                ""
           )


subsystemRow : Subsystem -> Html Msg
subsystemRow sub =
    div []
        [ span [] [ text sub.name ]
        , b
            [ class
                (if sub.condition < 60 then
                    "damaged"

                 else
                    ""
                )
            ]
            [ text sub.label ]
        ]


{-| Until the first reading the panel shows the page's original figures: a
full hull, the green status dot, and no limits or details.
-}
view : Maybe Display -> Html Msg
view reading =
    div [ class "boat-condition" ]
        [ div [ class "hull-title" ] [ span [] [ text "PRESSURE HULL" ], b [ id "hull-value" ] [ text (field .hullText "100" reading), span [] [ text "%" ] ] ]
        , p [ id "hull-limits" ] [ text (field .hullLimits "" reading) ]
        , div [ class "bar hull-bar" ] [ i (id "hull-bar" :: (reading |> Maybe.map barStyle |> Maybe.withDefault [])) [] ]
        , div [ class "systems" ]
            [ case reading of
                Just r ->
                    span [ id "system-status", style "color" (statusColor r) ] [ i [] [], text (" " ++ statusText r (status r)) ]

                Nothing ->
                    span [ id "system-status" ] [ i [] [], text " ALL SYSTEMS NOMINAL" ]
            , button
                [ id "repair"
                , title "Seal leaks, reinforce pressure bulkheads and pump bilge water using battery power"
                , disabled (not (reading |> Maybe.map .repairEnabled |> Maybe.withDefault True))
                , onClick OrderDamageControl
                ]
                [ text "DAMAGE CONTROL" ]
            ]
        , details [ class "system-detail" ]
            [ summary [] [ text "SUBSYSTEM CONDITION" ]
            , div [ id "subsystems" ] (reading |> Maybe.map (.subsystems >> List.map subsystemRow) |> Maybe.withDefault [])
            , p [ id "buoyancy-readout" ] (reading |> Maybe.map (buoyancy >> text >> List.singleton) |> Maybe.withDefault [])
            ]
        ]


field : (Display -> String) -> String -> Maybe Display -> String
field get fallback =
    Maybe.map get >> Maybe.withDefault fallback


barStyle : Display -> List (Html.Attribute Msg)
barStyle r =
    [ style "width" (String.fromFloat r.hull ++ "%")
    , style "background"
        (if r.hull < 45 then
            "var(--red)"

         else
            "var(--green)"
        )
    ]


update : Msg -> Maybe Display -> ( Maybe Display, Cmd Msg )
update msg reading =
    case msg of
        Read next ->
            ( Just (describe next), Cmd.none )

        OrderDamageControl ->
            ( reading, boatOrder "repair" )


main : Program () (Maybe Display) Msg
main =
    Browser.element
        { init = \() -> ( Nothing, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> boatReading Read
        }
