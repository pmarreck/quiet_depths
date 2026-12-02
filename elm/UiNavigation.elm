module UiNavigation exposing (Availability, Decision, Effect(..), Intent(..), State, View(..), fromKey, initial, key, update)

{-| Station and orbit transitions. The page applies their camera, input,
focus and zoom effects after receiving the decision.
-}

import UiStation exposing (Station(..))


type View
    = StationView Station
    | Orbit


type alias State =
    { active : View, previous : Station, paused : Bool }


type alias Availability =
    { scope : Bool, rov : Bool, scene : Bool, canOrbit : Bool }


type Intent
    = Select View
    | Begin Bool
    | Restore View Station
    | ToggleOrbit
    | ScopeLost
    | TogglePause
    | SetPause Bool


type Effect
    = Stay
    | Switch View
    | EnterOrbit
    | LeaveOrbit (Maybe View)
    | Fallback
    | PauseChanged


type alias Decision =
    { state : State, effect : Effect }


initial : Bool -> State
initial scene =
    { active =
        StationView
            (if scene then
                Scope

             else
                Sonar
            )
    , previous = Scope
    , paused = False
    }


key : View -> String
key view =
    case view of
        StationView station ->
            UiStation.key station

        Orbit ->
            "orbit"


fromKey : String -> Maybe View
fromKey name =
    if name == "orbit" then
        Just Orbit

    else
        Maybe.map StationView (UiStation.fromKey name)


select : Availability -> View -> State -> Decision
select availability requested state =
    if requested == StationView Rov && not availability.rov then
        { state = state, effect = Stay }

    else
        { state =
            { state
                | active =
                    if requested == StationView Scope && not availability.scope then
                        StationView Tower

                    else
                        requested
            }
        , effect = Switch requested
        }


restoreView : Bool -> View -> View
restoreView scene view =
    if scene || List.member view [ StationView Sonar, StationView Chart, StationView Photos ] then
        view

    else
        StationView Sonar


update : Availability -> Intent -> State -> Decision
update availability intent state =
    case intent of
        Select requested ->
            select availability requested state

        Begin surfaced ->
            let
                preferred : View
                preferred =
                    if surfaced then
                        StationView Tower

                    else
                        StationView Scope
            in
            select availability (restoreView availability.scene preferred) state

        Restore saved previous ->
            select availability (restoreView availability.scene saved) { state | previous = previous }

        ToggleOrbit ->
            case state.active of
                Orbit ->
                    let
                        preferred : View
                        preferred =
                            StationView state.previous

                        next : Decision
                        next =
                            select availability preferred state
                    in
                    { state = next.state
                    , effect =
                        if next.effect == Stay then
                            LeaveOrbit Nothing

                        else
                            LeaveOrbit (Just preferred)
                    }

                StationView station ->
                    if availability.scene && availability.canOrbit then
                        { state = { state | active = Orbit, previous = station }, effect = EnterOrbit }

                    else
                        { state = state, effect = Stay }

        ScopeLost ->
            if state.active == StationView Scope && not availability.scope then
                { state = { state | active = StationView Tower }, effect = Fallback }

            else
                { state = state, effect = Stay }

        TogglePause ->
            { state = { state | paused = not state.paused }, effect = PauseChanged }

        SetPause paused ->
            { state = { state | paused = paused }, effect = PauseChanged }
