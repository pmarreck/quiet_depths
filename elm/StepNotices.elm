module StepNotices exposing (decoder)

{-| Order the sounds, notices, extraction prompt, and rate changes after a
worker step. Event identity is supplied by the browser's patrol mirror.
-}

import Json.Decode as D
import Json.Encode as E
import PatrolMission exposing (Mission(..))
import Sim.EarlyEnd as Extraction
import Sim.Mechanics exposing (distance)
import Sim.PatrolPhase exposing (Phase(..))
import Sim.PowerPlant exposing (automaticElectricNotice)


type alias Point =
    { x : Float, y : Float }


type alias Readings =
    { battery : Maybe Float
    , bottom : Bool
    , critical : Bool
    , pressure : Float
    , rescued : Float
    , holding : Bool
    , route : Bool
    , alert : Float
    }


type alias ExtractionPrompt =
    { armed : Bool, ask : Bool }


type alias Event =
    { kind : String, text : String }


type alias After =
    { readings : Readings
    , blackout : Bool
    , pickupNotice : Bool
    , rescueMission : Bool
    , extraction : ExtractionPrompt
    , showSuspicion : Bool
    , event : Maybe Event
    , rate : Float
    , lastToast : String
    , propulsionEvents : List String
    }


type Tone
    = Caution
    | Photo
    | Contact
    | Damage


type Effect
    = Slow
    | Sound Tone
    | Toast String
    | ArmExtraction Bool
    | AskExtraction
    | RememberToast String


when : Bool -> List Effect -> List Effect
when condition requested =
    if condition then
        requested

    else
        []


extractionEffects : ExtractionPrompt -> List Effect
extractionEffects prompt =
    ArmExtraction prompt.armed :: when prompt.ask [ AskExtraction ]


warnings : Bool -> Readings -> Readings -> List Effect
warnings rescueMission before after =
    let
        batteryWarning : Bool
        batteryWarning =
            case ( before.battery, after.battery ) of
                ( Just old, Just next ) ->
                    next > old

                _ ->
                    False
    in
    List.concat
        [ when (batteryWarning || (after.bottom && not before.bottom)) [ Sound Caution ]
        , when (after.pressure > before.pressure) [ Slow ]
        , when (after.rescued > before.rescued) [ Sound Photo ]
        , when (rescueMission && after.holding && not before.holding)
            [ Slow, Toast "Rescue holding conditions met. Crew transfer underway." ]
        , when (before.route && not after.route)
            [ Slow, Toast "Waypoint reached. All stop. Time compression disengaged." ]
        ]


eventEffects : Bool -> Float -> String -> Event -> List Effect
eventEffects detected rate lastToast event =
    let
        link : Bool
        link =
            String.startsWith "Drone link" event.text
    in
    List.concat
        [ when (event.kind == "contact" || event.kind == "damage" || link || (detected && rate > 1)) [ Slow ]
        , when link [ Toast event.text, Sound Contact ]
        , when (event.kind == "damage" && not (String.contains "Depth charge shock" event.text))
            [ Sound
                (if String.contains "in the water" event.text then
                    Contact

                 else
                    Damage
                )
            ]
        , when (event.kind == "contact") [ Sound Contact ]
        , when (event.kind == "success" && lastToast /= event.text)
            [ Toast event.text, RememberToast event.text ]
        ]


effects : Readings -> After -> List Effect
effects before after =
    let
        power : List Effect
        power =
            when (after.blackout || (after.readings.critical && not before.critical)) [ Slow ]

        extraction : List Effect
        extraction =
            extractionEffects after.extraction
    in
    if after.blackout then
        power ++ extraction

    else
        let
            detected : Bool
            detected =
                after.showSuspicion && after.readings.alert > 40

            prelude : List Effect
            prelude =
                List.concat
                    [ power
                    , warnings after.rescueMission before after.readings
                    , when after.pickupNotice [ Slow, Toast "Pickup area reached. Surface to complete the patrol." ]
                    , extraction
                    , when (detected && before.alert <= 40)
                        [ Slow, Toast "Possible detection. Time compression disengaged.", Sound Contact ]
                    ]

            rate : Float
            rate =
                if List.member Slow prelude || after.extraction.ask then
                    1

                else
                    after.rate

            fromEvent : List Effect
            fromEvent =
                Maybe.map (eventEffects detected rate after.lastToast) after.event |> Maybe.withDefault []
        in
        prelude ++ fromEvent ++ when (List.member automaticElectricNotice after.propulsionEvents) [ Toast automaticElectricNotice ]


encodeTone : Tone -> String
encodeTone tone =
    case tone of
        Caution ->
            "caution"

        Photo ->
            "photo"

        Contact ->
            "contact"

        Damage ->
            "damage"


encodeEffect : Effect -> E.Value
encodeEffect effect =
    case effect of
        Slow ->
            E.object [ ( "kind", E.string "slow" ) ]

        Sound tone ->
            E.object [ ( "kind", E.string "sound" ), ( "tone", E.string (encodeTone tone) ) ]

        Toast text ->
            E.object [ ( "kind", E.string "toast" ), ( "text", E.string text ) ]

        ArmExtraction armed ->
            E.object [ ( "kind", E.string "arm" ), ( "armed", E.bool armed ) ]

        AskExtraction ->
            E.object [ ( "kind", E.string "ask" ) ]

        RememberToast text ->
            E.object [ ( "kind", E.string "remember" ), ( "text", E.string text ) ]


pointDecoder : D.Decoder Point
pointDecoder =
    D.map2 Point (D.field "x" D.float) (D.field "y" D.float)


pickupDistance : D.Decoder Float
pickupDistance =
    D.map2 distance (D.field "boat" pointDecoder) (D.field "home" pointDecoder)


pickupNoticeDecoder : D.Decoder Bool
pickupNoticeDecoder =
    D.map4
        (\outside mission phase range ->
            outside && mission /= Just Intercept && mission /= Just Convoy && mission /= Just BigKahuna && phase == Sim.PatrolPhase.phaseName Extract && range < Extraction.pickupRadius
        )
        (D.field "outside" D.bool)
        (D.field "mission" (D.map PatrolMission.fromId D.string))
        (D.field "phase" D.string)
        pickupDistance


readingsDecoder : D.Decoder Readings
readingsDecoder =
    D.map8 Readings
        (D.field "battery" (D.nullable D.float))
        (D.field "bottom" D.bool)
        (D.field "critical" D.bool)
        (D.field "pressure" D.float)
        (D.field "rescued" D.float)
        (D.field "holding" D.bool)
        (D.field "route" D.bool)
        (D.field "alert" D.float)


afterDecoder : D.Decoder After
afterDecoder =
    D.map3
        (\initial lastToast propulsionEvents -> initial lastToast propulsionEvents)
        (D.map8 After
            (D.field "readings" readingsDecoder)
            (D.field "blackout" D.bool)
            (D.field "pickup" pickupNoticeDecoder)
            (D.field "mission" (D.map (PatrolMission.fromId >> (/=) (Just Survey)) D.string))
            (D.field "extraction" (D.map2 ExtractionPrompt (D.field "armed" D.bool) (D.field "ask" D.bool)))
            (D.field "showSuspicion" D.bool)
            (D.field "event" (D.nullable (D.map2 Event (D.field "kind" D.string) (D.field "text" D.string))))
            (D.field "rate" D.float)
        )
        (D.field "lastToast" D.string)
        (D.oneOf [ D.field "propulsionEvents" (D.list D.string), D.succeed [] ])


decoder : D.Decoder E.Value
decoder =
    D.field "mode" D.string
        |> D.andThen
            (\mode ->
                case mode of
                    "outside" ->
                        D.map (\range -> E.bool (range >= Extraction.pickupRadius)) pickupDistance

                    "after" ->
                        D.map2 (\before after -> E.list encodeEffect (effects before after))
                            (D.field "before" readingsDecoder)
                            (D.field "after" afterDecoder)

                    _ ->
                        D.fail ("Unknown step notice request " ++ mode)
            )
