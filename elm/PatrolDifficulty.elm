module PatrolDifficulty exposing (Msg, update, view)

import Html exposing (Html, details, div, input, label, output, small, summary, text)
import Html.Attributes exposing (attribute, checked, class, disabled, id, type_, value)
import Html.Events exposing (onCheck, onInput)
import Sim.Difficulty as Settings exposing (Difficulty)


type alias Slider =
    { range : Settings.Range, label : String, value : Float, low : String, high : String, set : Float -> Difficulty -> Difficulty }


type alias Switch =
    { id : String, label : String, value : Bool, enabled : Difficulty -> Bool, set : Bool -> Difficulty -> Difficulty }


type Msg
    = Slide Slider String
    | Toggle Switch Bool


longPatrolId : String
longPatrolId =
    "longPatrol"


update : Msg -> Difficulty -> Maybe Difficulty
update msg model =
    case msg of
        Toggle switch on ->
            if switch.enabled model then
                Just (switch.set on model)

            else
                Nothing

        Slide slider raw ->
            String.toFloat raw |> Maybe.map (\parsed -> slider.set (Settings.limit slider.range parsed) model)


sliders : Difficulty -> List Slider
sliders model =
    [ Slider Settings.damageRange "Damage advantage" model.damage "Enemy advantage" "Player advantage" (\n settings -> { settings | damage = n })
    , Slider Settings.detectionRange "Enemy detection sensitivity" model.detection "Hard to detect" "Easy to detect" (\n settings -> { settings | detection = n })
    , Slider Settings.pingDetectionRange "Chance either side hears a ping" model.pingDetection "Never" "Likely nearby" (\n settings -> { settings | pingDetection = n })
    , Slider Settings.depthStealthRange "Depth protection from detection" model.depthStealth "Weak" "Strong" (\n settings -> { settings | depthStealth = n })
    , Slider Settings.pursuitRange "Enemy pursuit persistence" model.pursuit "Careless" "Relentless" (\n settings -> { settings | pursuit = n })
    ]


switches : Difficulty -> List Switch
switches model =
    [ Switch "showSuspicion" "Show enemy suspicion and detection" model.showSuspicion (always True) (\on settings -> { settings | showSuspicion = on })
    , Switch "airSupport" "Enemy air support" model.airSupport (always True) (\on settings -> { settings | airSupport = on })
    , Switch longPatrolId "Longer mission (contacts start out of sonar range)" model.longPatrol (always True) (\on settings -> { settings | longPatrol = on })
    , Switch "satellite" "Classified satellite photography" model.satellite (always True) (\on settings -> { settings | satellite = on })
    , Switch "drone" "External ROV" model.drone (always True) (\on settings -> { settings | drone = on })
    , Switch "omniscientChart" "Exact enemy positions on chart" model.omniscientChart (always True) (\on settings -> { settings | omniscientChart = on })
    , Switch "orbitCamera" "External orbit camera (Turn off for more realism)" model.orbitCamera (always True) (\on settings -> { settings | orbitCamera = on })
    , Switch "instantReplay" "Instant replay" model.instantReplay (always True) (\on settings -> { settings | instantReplay = on })
    , Switch "enemyReplay" "Also instant-replay enemy events (even less realism)" model.enemyReplay .instantReplay (\on settings -> { settings | enemyReplay = on })
    , Switch "torpedoCam" "TorpedoCam: follow your torpedoes in Orbit (even less realism)" model.torpedoCam .orbitCamera (\on settings -> { settings | torpedoCam = on })
    ]


view : String -> Difficulty -> Html Msg
view playtime model =
    let
        range : Slider -> Html Msg
        range slider =
            label []
                [ text slider.label
                , output [] [ text (String.fromFloat slider.value) ]
                , input
                    [ type_ "range"
                    , attribute "data-difficulty" slider.range.id
                    , Html.Attributes.min (String.fromFloat slider.range.minimum)
                    , Html.Attributes.max (String.fromFloat slider.range.maximum)
                    , Html.Attributes.step (String.fromFloat slider.range.step)
                    , value (String.fromFloat slider.value)
                    , onInput (Slide slider)
                    ]
                    []
                , small [] [ text (slider.low ++ " ↔ " ++ slider.high) ]
                ]

        checkbox : Switch -> Html Msg
        checkbox switch =
            label [] <|
                [ text switch.label
                , input
                    [ type_ "checkbox"
                    , attribute "data-difficulty" switch.id
                    , checked switch.value
                    , disabled (not (switch.enabled model))
                    , onCheck (Toggle switch)
                    ]
                    []
                ]
                    ++ (if switch.id == longPatrolId then
                            [ small [ attribute "role" "status" ] [ text ("Estimated play time · " ++ String.toLower playtime) ] ]

                        else
                            []
                       )
    in
    details [ class "patrol-difficulty" ]
        [ summary [] [ text "Difficulty and realism" ]
        , div [ id "difficulty-options" ] (List.map range (sliders model) ++ List.map checkbox (switches model))
        ]
