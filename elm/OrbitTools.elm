port module OrbitTools exposing (Display, Follow, Group, Model, Msg, Order, Reading, Shot, describe, main)

{-| The orbit camera's controls. JavaScript starts this view once per group,
naming it in its flags: the top bar's ORBIT toggle (Open), and the tools
shown in orbit (Tools): the transmission readout while an imaging sonar
transmits, TorpedoCam's follow buttons (the sub, then each torpedo in the
water, the one followed pressed), leaving, pausing and zooming. Elm derives
the controls from patrol and browser facts. The host applies camera effects.
-}

import Browser
import Html exposing (Html, button, div, kbd, span, text)
import Html.Attributes exposing (attribute, class, classList, hidden, id, title, type_)
import Html.Events exposing (onClick)
import TorpedoCamera exposing (Choice(..))


type Group
    = Open
    | Tools


type alias Follow =
    { digit : Int, label : String, pressed : Bool }


type alias Shot =
    { id : Int, owner : String }


type alias Reading =
    { orbitAllowed : Bool
    , torpedoCamAllowed : Bool
    , sceneAvailable : Bool
    , inOrbit : Bool
    , paused : Bool
    , follow : Maybe Int
    , shots : List Shot
    , toggleKey : String
    , transmission : String
    }


type alias Display =
    { available : Bool, openTitle : String, shown : Bool, paused : Bool, transmission : String, followShown : Bool, follows : List Follow }


{-| toggle, pause, zoomIn, zoomOut, or follow (with the follow button's digit).
-}
type alias Order =
    { kind : String, digit : Int }


type alias FollowRequest =
    { id : Int, digit : Int, shots : List Shot }


type alias FollowDecision =
    { id : Int, change : Bool, target : Maybe Int }


type alias FocusRequest =
    { id : Int, track : TorpedoCamera.Track, shots : List TorpedoCamera.TrackingShot, time : Float }


type alias TrackedFocus =
    { id : Int, result : TorpedoCamera.Focus }


port orbitReading : (Reading -> msg) -> Sub msg


port orbitOrder : Order -> Cmd msg


port chooseOrbitFollow : (FollowRequest -> msg) -> Sub msg


port orbitFollowChosen : FollowDecision -> Cmd msg


port trackOrbitFocus : (FocusRequest -> msg) -> Sub msg


port orbitFocusTracked : TrackedFocus -> Cmd msg


type alias Model =
    { group : Result String Group, reading : Display }


type Msg
    = Read Reading
    | Give String Int
    | ChooseFollow FollowRequest
    | TrackFocus FocusRequest


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = describe r }, Cmd.none )

        Give kind digit ->
            ( model, orbitOrder { kind = kind, digit = digit } )

        ChooseFollow request ->
            case TorpedoCamera.choose request.digit request.shots of
                Unchanged ->
                    ( model, orbitFollowChosen { id = request.id, change = False, target = Nothing } )

                Submarine ->
                    ( model, orbitFollowChosen { id = request.id, change = True, target = Nothing } )

                Torpedo target ->
                    ( model, orbitFollowChosen { id = request.id, change = True, target = Just target } )

        TrackFocus request ->
            ( model, orbitFocusTracked { id = request.id, result = TorpedoCamera.focus request.track request.shots request.time } )


describe : Reading -> Display
describe r =
    let
        shots : List Shot
        shots =
            if r.inOrbit && TorpedoCamera.enabled r.orbitAllowed r.torpedoCamAllowed then
                TorpedoCamera.playerShots r.shots

            else
                []

        buttonForShot : Int -> Shot -> Follow
        buttonForShot index shot =
            { digit = index + 1, label = "T" ++ String.fromInt (index + 1), pressed = r.follow == Just shot.id }
    in
    { available = r.orbitAllowed && r.sceneAvailable
    , openTitle = "Toggle external camera [" ++ r.toggleKey ++ "]"
    , shown = r.inOrbit
    , paused = r.paused
    , transmission = r.transmission
    , followShown = not (List.isEmpty shots) || r.follow /= Nothing
    , follows = { digit = 0, label = "SUB", pressed = r.follow == Nothing } :: List.indexedMap buttonForShot (List.take 9 shots)
    }


groupNamed : String -> Result String Group
groupNamed name =
    case name of
        "open" ->
            Ok Open

        "tools" ->
            Ok Tools

        _ ->
            Err name


followButton : Follow -> Html Msg
followButton f =
    button
        [ type_ "button"
        , attribute "data-follow" (String.fromInt f.digit)
        , attribute "aria-pressed"
            (if f.pressed then
                "true"

             else
                "false"
            )
        , onClick (Give "follow" f.digit)
        ]
        [ text (f.label ++ " "), kbd [] [ text (String.fromInt f.digit) ] ]


view : Model -> Html Msg
view { group, reading } =
    case group of
        Err name ->
            div [ class "orbit-tools-error" ] [ text ("No orbit group is named " ++ name) ]

        Ok Open ->
            button [ id "open-orbit", classList [ ( "hidden", not reading.available ) ], title reading.openTitle, onClick (Give "toggle" 0) ] [ text "ORBIT" ]

        Ok Tools ->
            div [ id "orbit-tools", hidden (not reading.shown) ]
                [ span [ id "orbit-transmission", attribute "role" "status", hidden (reading.transmission == "") ] [ text reading.transmission ]
                , span [ id "torpedo-cam", class "torpedo-cam", attribute "role" "group", attribute "aria-label" "Camera follows", hidden (not reading.followShown) ]
                    (List.map followButton reading.follows)
                , button [ id "orbit-exit", onClick (Give "toggle" 0) ] [ text "Exit view" ]
                , button [ id "orbit-pause", onClick (Give "pause" 0) ]
                    [ text
                        (if reading.paused then
                            "Resume"

                         else
                            "Pause"
                        )
                    ]
                , button [ id "orbit-out", attribute "aria-label" "Zoom out", onClick (Give "zoomOut" 0) ] [ text "−" ]
                , button [ id "orbit-in", attribute "aria-label" "Zoom in", onClick (Give "zoomIn" 0) ] [ text "+" ]
                ]


main : Program String Model Msg
main =
    Browser.element
        { init =
            \name ->
                ( { group = groupNamed name
                  , reading = { available = False, openTitle = "", shown = False, paused = False, transmission = "", followShown = False, follows = [] }
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> Sub.batch [ orbitReading Read, chooseOrbitFollow ChooseFollow, trackOrbitFocus TrackFocus ]
        }
