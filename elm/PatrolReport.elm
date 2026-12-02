port module PatrolReport exposing (Model, Msg, Reading, Stamp, Stat, main)

{-| The report shown when a patrol ends: its title, the captain's line,
what happened, a commendation, a disciplinary stamp, the debrief and the
figures. Elm supplies the patrol and captain's report. This view shows it
inside the result dialog, which the page opens, with the button for
another patrol.
-}

import Browser
import CaptainService
import Html exposing (Html, br, button, div, h2, h3, li, ol, p, section, span, strong, text)
import Html.Attributes exposing (attribute, autofocus, class, hidden, id, tabindex)
import Html.Events exposing (onClick)


type alias Stamp =
    { title : String, angle : Float }


type alias Stat =
    { label : String, value : String }


type alias Reading =
    { title : String, captain : String, captainOutcomes : List CaptainService.Outcome, body : String, medal : Maybe String, stamp : Maybe Stamp, debrief : List String, stats : List Stat }


port reportReading : (Reading -> msg) -> Sub msg


{-| The player asks for another patrol.
-}
port reportOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | AnotherPatrol


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        AnotherPatrol ->
            ( model, reportOrder "another" )


{-| The stamp is always there, hidden without a finding: the heading makes
room for it only while it shows.
-}
stamp : Maybe Stamp -> Html Msg
stamp found =
    case found of
        Just s ->
            strong [ id "discipline-stamp", attribute "style" ("--stamp-angle:" ++ String.fromFloat s.angle ++ "deg") ] [ text s.title ]

        Nothing ->
            strong [ id "discipline-stamp", hidden True ] []


view : Model -> Html Msg
view r =
    div [ class "patrol-report" ]
        [ div [ class "report-heading", tabindex -1, autofocus True ]
            [ span [ class "eyebrow", id "result-type" ] [ text "PATROL REPORT" ], h2 [ id "result-title" ] [ text r.title ], stamp r.stamp ]
        , p [ id "result-captain" ] [ text (CaptainService.caption r.captain r.captainOutcomes) ]
        , p [ id "result-body" ] [ text r.body ]
        , section [ id "patrol-medals", hidden (r.medal == Nothing), attribute "aria-label" "Commendations" ] [ text (Maybe.withDefault "" r.medal) ]
        , section [ id "patrol-debrief", hidden (List.isEmpty r.debrief) ]
            [ h3 [] [ text "Patrol debrief" ], ol [ id "debrief-entries" ] (List.map (\entry -> li [] [ text entry ]) r.debrief) ]
        , div [ id "result-stats" ] (List.map (\s -> span [] [ text s.label, br [] [], text s.value ]) r.stats)
        , button [ id "another-patrol", class "start-button", onClick AnotherPatrol ] [ text "ANOTHER PATROL " ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { title = "", captain = "", captainOutcomes = [], body = "", medal = Nothing, stamp = Nothing, debrief = [], stats = [] }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> reportReading Read
        }
