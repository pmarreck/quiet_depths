module CrewSound exposing (decoder)

{-| Crew sound choices and the synthesized breathing sample. The browser
owns decoded buffers and the lifetime of scheduled sources.
-}

import Bitwise
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.MessWatch as MessWatch exposing (CrewPeriod(..))
import Sim.SurfaceMotion exposing (hash01)


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "mess" ->
                        D.map3 mess
                            (D.maybe (D.field "period" D.string))
                            (D.field "choice" D.float)
                            (D.maybe (D.field "last" D.string))

                    "rest" ->
                        D.map2 (\alert clear -> E.bool (not alert && clear)) (D.field "alert" D.bool) (D.field "clear" D.bool)

                    "routine" ->
                        D.map3 routine
                            (D.field "crew" crew)
                            (D.field "shift" shift)
                            (D.field "active" D.bool)

                    "distant" ->
                        D.map5 distant
                            (D.field "sound" D.string)
                            (D.maybe (D.field "distance" D.float))
                            (D.field "id" D.float)
                            (D.field "seed" D.float)
                            (D.field "time" D.float)

                    "snoreSetup" ->
                        D.map2 snoreSetup (D.field "rate" D.float) (D.field "seed" D.float)

                    "snoreSamples" ->
                        D.map3 snoreSamples
                            (D.field "rate" D.float)
                            (D.field "count" D.int)
                            (D.field "state" (D.nullable breathState))

                    "scheduled" ->
                        D.map4 scheduled
                            (D.field "seed" D.float)
                            (D.field "slot" D.float)
                            (D.field "watch" slotWatch)
                            (D.maybe (D.field "last" D.string))

                    "damage" ->
                        D.map5 damage
                            (D.field "time" D.float)
                            (D.field "seed" D.float)
                            (D.field "quiet" D.bool)
                            (D.field "hull" change)
                            (D.field "flood" change)

                    _ ->
                        D.fail ("Unknown crew sound " ++ kind)
            )


crewPeriod : String -> Maybe CrewPeriod
crewPeriod key =
    List.filter (\period -> MessWatch.periodName period == key) [ Sleep, Breakfast, Coffee, Meal, Music, LightsOut ]
        |> List.head


mess : Maybe String -> Float -> Maybe String -> E.Value
mess period choice last =
    MessWatch.messLine (Maybe.andThen crewPeriod period) choice last
        |> Maybe.map E.string
        |> Maybe.withDefault E.null


type alias Crew =
    { quiet : Bool, alert : Bool, offDutyAlert : Bool, restClear : Bool }


crew : D.Decoder Crew
crew =
    D.map4 Crew
        (D.field "quiet" D.bool)
        (D.field "alert" D.bool)
        (D.field "offDutyAlert" D.bool)
        (D.field "restClear" D.bool)


type alias Shift =
    { period : Maybe String, holiday : Maybe String, hour : Float, patrolTime : Float }


shift : D.Decoder Shift
shift =
    D.map4 Shift
        (D.field "period" (D.nullable D.string))
        (D.field "holiday" (D.nullable D.string))
        (D.field "startHour" D.float)
        (D.field "patrolTime" D.float)


routine : Crew -> Shift -> Bool -> E.Value
routine facts watch active =
    let
        sleeping : Bool
        sleeping =
            active && watch.period == Just "sleep" && not facts.alert && facts.restClear

        holidayQuiet : Bool
        holidayQuiet =
            watch.holiday /= Nothing && active && not facts.offDutyAlert

        bus : Float
        bus =
            if not active then
                0

            else if facts.quiet then
                0.08

            else
                0.7
    in
    E.object
        [ ( "sleeping", E.bool sleeping )
        , ( "holidayQuiet", E.bool holidayQuiet )
        , ( "stopRoutines", E.bool (not active || facts.alert) )
        , ( "stopRadio", E.bool (not active || facts.alert || watch.period /= Just "music") )
        , ( "clearReaction", E.bool (not active || facts.quiet) )
        , ( "skipGoodnight", E.bool (watch.period == Just "lights-out" && facts.alert) )
        , ( "day", E.int (floor ((watch.hour + watch.patrolTime / 120) / 24)) )
        , ( "slot", E.int (floor (watch.patrolTime / 19)) )
        , ( "bus", E.float bus )
        ]


distant : String -> Maybe Float -> Float -> Float -> Float -> E.Value
distant kind distance id seed time =
    if List.member kind [ "blast", "detonation", "thunder", "collapse", "implosion" ] && Maybe.withDefault False (Maybe.map (\range -> range > 500 || range == 500) distance) then
        let
            choice : Float
            choice =
                hash01 seed (id + 8520)
        in
        if choice < 0.22 then
            E.object
                [ ( "at", E.float (time + 1.2) )
                , ( "line"
                  , E.string
                        (if choice < 0.11 then
                            "what-noise"

                         else
                            "hear-that"
                        )
                  )
                ]

        else
            E.null

    else
        E.null


type alias SlotWatch =
    { period : Maybe String, holiday : Maybe String, hour : Float, alert : Bool, sleeping : Bool, holidayQuiet : Bool }


slotWatch : D.Decoder SlotWatch
slotWatch =
    D.map6 SlotWatch
        (D.field "period" (D.nullable D.string))
        (D.field "holiday" (D.nullable D.string))
        (D.field "hour" D.float)
        (D.field "alert" D.bool)
        (D.field "sleeping" D.bool)
        (D.field "holidayQuiet" D.bool)


scheduled : Float -> Float -> SlotWatch -> Maybe String -> E.Value
scheduled seed slot watch last =
    let
        choice : Float
        choice =
            hash01 seed (slot + 1100)

        holidayWatch : Bool
        holidayWatch =
            case watch.holiday of
                Just "christmas" ->
                    18 <= watch.hour && watch.hour < 23

                Just "new-year" ->
                    7 <= watch.hour && watch.hour < 23

                _ ->
                    False
    in
    E.object
        [ ( "holiday"
          , if holidayWatch && watch.holidayQuiet && hash01 seed (slot + 19372) < 0.065 then
                E.string
                    (if watch.holiday == Just "christmas" then
                        "merry-christmas"

                     else
                        "happy-new-year"
                    )

            else
                E.null
          )
        , ( "meal"
          , if not watch.alert && choice < 0.72 then
                mess watch.period (hash01 seed (slot + 1150)) last

            else
                E.null
          )
        , ( "breathing"
          , if watch.sleeping && choice < 0.12 then
                E.float (choice / 0.12)

            else
                E.null
          )
        , ( "radio", E.bool (not watch.alert && watch.period == Just "music" && choice < 0.37) )
        ]


type alias Change =
    { before : Float, after : Float, allowedAt : Float }


change : D.Decoder Change
change =
    D.map3 Change (D.field "before" D.float) (D.field "after" D.float) (D.field "allowedAt" D.float)


damage : Float -> Float -> Bool -> Change -> Change -> E.Value
damage time seed quiet hull flood =
    let
        alternative : Bool
        alternative =
            hash01 seed (toFloat (floor (time * 4)) + 1800) < 0.5

        allowed : Change -> Bool
        allowed course =
            course.allowedAt < time || course.allowedAt == time
    in
    E.object
        [ ( "hit"
          , if hull.after < hull.before - 1 && allowed hull then
                report "hit" quiet alternative 0.34 0.29 (time + 16)

            else
                E.null
          )
        , ( "leak"
          , if flood.after > flood.before + 0.15 && allowed flood then
                report "leak" quiet alternative 0.32 0.26 (time + 20)

            else
                E.null
          )
        ]


report : String -> Bool -> Bool -> Float -> Float -> Float -> E.Value
report root quiet alternate hushed usual next =
    if quiet then
        clip (root ++ "-quiet") hushed next

    else if alternate then
        clip (root ++ "-alt") usual next

    else
        clip root usual next


clip : String -> Float -> Float -> E.Value
clip line volume next =
    E.object [ ( "line", E.string line ), ( "volume", E.float volume ), ( "next", E.float next ) ]


snoreSetup : Float -> Float -> E.Value
snoreSetup rate seed =
    E.object
        [ ( "length", E.int (ceiling (rate * 2.6)) )
        , ( "playbackRate", E.float (0.9 + 0.18 * seed) )
        ]


type alias Breath =
    { index : Int, phase : Float, air : Float, noise : Int }


initialBreath : Breath
initialBreath =
    Breath 0 0 0 41


breathState : D.Decoder Breath
breathState =
    D.map4 Breath
        (D.field "index" D.int)
        (D.field "phase" D.float)
        (D.field "air" D.float)
        (D.field "noise" D.int)


snoreSamples : Float -> Int -> Maybe Breath -> E.Value
snoreSamples rate count prior =
    let
        ( after, samples ) =
            synthesize (\_ sample samplesSoFar -> sample :: samplesSoFar) rate count (Maybe.withDefault initialBreath prior) []
    in
    E.object
        [ ( "samples", E.list E.float (List.reverse samples) )
        , ( "state"
          , E.object
                [ ( "index", E.int after.index ), ( "phase", E.float after.phase ), ( "air", E.float after.air ), ( "noise", E.int after.noise ) ]
          )
        ]


synthesize : (Int -> Float -> a -> a) -> Float -> Int -> Breath -> a -> ( Breath, a )
synthesize collect rate count prior samples =
    draw collect rate count prior.index prior.phase prior.air prior.noise samples


draw : (Int -> Float -> a -> a) -> Float -> Int -> Int -> Float -> Float -> Int -> a -> ( Breath, a )
draw collect rate remaining index priorPhase priorAir priorNoise samples =
    if remaining <= 0 then
        ( Breath index priorPhase priorAir priorNoise, samples )

    else
        let
            time : Float
            time =
                toFloat index / rate

            inhaling : Bool
            inhaling =
                time < 1.4

            progress : Float
            progress =
                if inhaling then
                    time / 1.4

                else
                    (time - 1.4) / 1.2

            curve : Float
            curve =
                sin (pi * progress)

            envelope : Float
            envelope =
                curve * curve

            noise : Int
            noise =
                Bitwise.shiftRightZfBy 0 (M.imul priorNoise 1664525 + 1013904223)

            air : Float
            air =
                0.88 * priorAir + 0.12 * (toFloat noise / 2147483648 - 1)

            frequency : Float
            frequency =
                if inhaling then
                    42 + 13 * envelope

                else
                    34

            phase : Float
            phase =
                priorPhase + 2 * pi * frequency / rate

            sample : Float
            sample =
                envelope
                    * (if inhaling then
                        0.6

                       else
                        0.2
                      )
                    * (air * 1.3 + 0.18 * sin (phase * 3) + 0.12 * sin (phase * 6))
                    * (0.65 + 0.35 * sin phase)
        in
        draw collect rate (remaining - 1) (index + 1) phase air noise (collect index sample samples)
