port module StatusTicker exposing (Context, Facts, Model, Msg, Notice, Reading, Strike, Threat, describe, etaText, main)

{-| The patrol notices under the stations: torpedoes inbound, alarms and
what the crew is waiting on, critical ones marked. The view orders and
formats the notices and lets players page through an overflowing list.
-}

import Browser
import Browser.Dom as Dom
import Html exposing (Html, button, div, span, text)
import Html.Attributes exposing (attribute, classList, hidden, id, tabindex)
import Html.Events exposing (onClick)
import Html.Keyed as Keyed
import Sim.Math as Math
import Sim.Mechanics as Mechanics
import Sim.PatrolCalendar exposing (daySeconds)
import Sim.Text exposing (toFixed)
import Task
import UiText


type alias Notice =
    { id : String, text : String, critical : Maybe Bool }


type alias Threat =
    { id : Float, arrival : Maybe Float }


type alias Strike =
    { x : Float, y : Float, time : Float }


type alias Context =
    { status : String
    , blackout : Bool
    , opticalActive : Bool
    , soundOn : Bool
    , showSuspicion : Bool
    , airSupport : Bool
    , view : String
    , rate : Float
    , paused : Bool
    , time : Float
    , startHour : Float
    , heading : Float
    , targetHeading : Float
    , speed : Float
    , x : Float
    , y : Float
    , strike : Maybe Strike
    }


type alias Facts =
    { threats : List Threat
    , hazards : List Notice
    , transmission : String
    , damage : List Notice
    , suspicion : Maybe Float
    , suspicionLabel : String
    , fleet : Maybe Notice
    , hailRequested : Bool
    , hail : Maybe String
    , telegram : Maybe Notice
    , air : Maybe Notice
    , reports : List Notice
    }


type alias Reading =
    { context : Context, facts : Facts }


port tickerReading : (Reading -> msg) -> Sub msg


ordinary : String -> String -> Notice
ordinary id_ words =
    Notice id_ words Nothing


one : Maybe a -> List a
one =
    Maybe.map List.singleton >> Maybe.withDefault []


etaText : Float -> Float -> Float -> Bool -> String
etaText arrival now rate paused =
    let
        seconds : Int
        seconds =
            max 0 (ceiling (arrival - now))

        elapsed : String
        elapsed =
            if paused then
                "paused"

            else
                String.fromInt (ceiling (toFloat seconds / rate)) ++ " real s"
    in
    String.fromInt seconds ++ " patrol s (" ++ elapsed ++ ")"


shipTime : Float -> Float -> String
shipTime startHour arrival =
    let
        stamp : Float
        stamp =
            1000 * (startHour * 3600 + Math.remainder arrival daySeconds * 86400 / daySeconds)

        millis : Int
        millis =
            if stamp < 0 then
                ceiling stamp

            else
                floor stamp

        minutes : Int
        minutes =
            modBy 1440 (floor (toFloat millis / 60000))

        pad : Int -> String
        pad =
            String.fromInt >> String.padLeft 2 '0'
    in
    pad (minutes // 60) ++ ":" ++ pad (modBy 60 minutes)


torpedo : Context -> Threat -> Notice
torpedo context threat =
    let
        arrival : Float
        arrival =
            Maybe.withDefault 0 threat.arrival

        number : String
        number =
            String.fromFloat threat.id
    in
    Notice ("torpedo-" ++ number)
        ("Torpedo likely targeting us! ETA " ++ shipTime context.startHour arrival ++ " ship · " ++ etaText arrival context.time context.rate context.paused ++ " · T" ++ number)
        (Just True)


course : Context -> List Notice
course context =
    -- Half the helm's 0.1° input step keeps rounding residue out of the ticker.
    if context.view /= "drone" && context.speed == 0 && abs (Mechanics.delta context.targetHeading context.heading) >= 0.05 then
        [ ordinary "course" "Course correction requires forward or reverse movement." ]

    else
        []


lightning : Context -> List Notice
lightning context =
    case context.strike of
        Just strike ->
            if context.opticalActive && context.time - strike.time <= 5 then
                [ ordinary "lightning"
                    ("Lightning · "
                        ++ UiText.compass (Mechanics.bearing context strike)
                        ++ "° · "
                        ++ toFixed 1 (Mechanics.distance context strike / 1000)
                        ++ " km"
                        ++ (if context.soundOn then
                                " · Thunder traveling"

                            else
                                " · Enable sound for thunder"
                           )
                    )
                ]

            else
                []

        Nothing ->
            []


describe : Reading -> List Notice
describe r =
    if r.context.blackout || r.context.status /= "patrol" then
        []

    else
        let
            facts : Facts
            facts =
                r.facts
        in
        List.concat
            [ List.map (torpedo r.context) facts.threats
            , facts.hazards
            , if facts.transmission == "" then
                []

              else
                [ ordinary "sonar-transmission" facts.transmission ]
            , facts.damage
            , if r.context.showSuspicion then
                one (Maybe.map (\score -> ordinary "detection" (facts.suspicionLabel ++ " · enemy suspicion " ++ String.fromFloat score ++ "%")) facts.suspicion)

              else
                []
            , one facts.fleet
            , if facts.hailRequested then
                one (Maybe.map (ordinary "signal-watch") facts.hail)

              else
                []
            , one facts.telegram
            , if r.context.airSupport then
                one facts.air

              else
                []
            , course r.context
            , lightning r.context
            , facts.reports
            ]


type alias Model =
    { notices : List Notice, overflows : Bool }


type Msg
    = Arrived Reading
    | Measured Bool
    | Next
    | Scrolled


{-| Whether the notices are wider than the ticker, measured once drawn.
-}
measure : Cmd Msg
measure =
    Task.map2 (\items ticker -> items.scene.width > ticker.viewport.width) (Dom.getViewportOf "ticker-items") (Dom.getViewportOf "status-ticker")
        |> Task.attempt (Result.withDefault False >> Measured)


{-| Pages the notices by their visible width, back to the start after the last.
-}
page : Cmd Msg
page =
    Dom.getViewportOf "ticker-items"
        |> Task.andThen
            (\v ->
                Dom.setViewportOf "ticker-items"
                    (if v.viewport.x + v.viewport.width < v.scene.width - 1 then
                        v.viewport.x + v.viewport.width

                     else
                        0
                    )
                    v.viewport.y
            )
        |> Task.attempt (\_ -> Scrolled)


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Arrived reading ->
            ( { model | notices = describe reading }, measure )

        Measured overflows ->
            ( { model | overflows = overflows }, Cmd.none )

        Next ->
            ( model, page )

        Scrolled ->
            ( model, Cmd.none )


view : Model -> Html Msg
view model =
    div [ id "status-ticker", hidden (List.isEmpty model.notices) ]
        [ Keyed.node "div"
            [ id "ticker-items", attribute "role" "region", attribute "aria-label" "Current patrol notices", tabindex 0 ]
            (List.map (\n -> ( n.id, span [ classList [ ( "critical", Maybe.withDefault False n.critical ) ] ] [ text n.text ] )) model.notices)
        , button [ id "ticker-next", attribute "aria-label" "Show next patrol notice", hidden (not model.overflows), onClick Next ] [ text "›" ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { notices = [], overflows = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> tickerReading Arrived
        }
