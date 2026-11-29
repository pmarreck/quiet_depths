port module CurrentPatrol exposing (Model, Msg, Reading, main)

{-| The current patrol in the briefing, shown when there is one: its
captain and mission, its seed (pressing it copies the seed), reusing its
setup for a new patrol, continuing it when it can be resumed, and the
status of the last of those. The page words it and acts on each order.
-}

import Browser
import Html exposing (Html, b, button, div, section, small, span, text)
import Html.Attributes exposing (attribute, class, classList, hidden, id, title, type_)
import Html.Events exposing (onClick)


type alias Reading =
    { shown : Bool, mission : String, seed : String, status : String, resumable : Bool }


port currentPatrolReading : (Reading -> msg) -> Sub msg


{-| copy (the seed), reuse (the setup) or resume.
-}
port currentPatrolOrder : String -> Cmd msg


type alias Model =
    Reading


type Msg
    = Read Reading
    | Give String


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( r, Cmd.none )

        Give kind ->
            ( model, currentPatrolOrder kind )


view : Model -> Html Msg
view r =
    section [ id "current-patrol", hidden (not r.shown), attribute "aria-label" "Current patrol" ]
        [ span [ class "eyebrow" ] [ text "CURRENT PATROL" ]
        , b [ id "current-mission" ] [ text r.mission ]
        , div [ class "seed-actions" ]
            [ button [ type_ "button", id "current-seed", title "Copy current patrol seed", attribute "aria-label" ("Copy patrol seed " ++ r.seed), onClick (Give "copy") ] [ text ("Seed " ++ r.seed) ]
            , button [ type_ "button", id "reuse-patrol", onClick (Give "reuse") ] [ text "Use this setup" ]
            ]
        , button [ id "resume", class "resume-button", classList [ ( "hidden", not r.resumable ) ], onClick (Give "resume") ] [ text "CONTINUE SAVED PATROL" ]
        , small [ id "current-seed-status", attribute "role" "status" ] [ text r.status ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { shown = False, mission = "", seed = "", status = "", resumable = False }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> currentPatrolReading Read
        }
