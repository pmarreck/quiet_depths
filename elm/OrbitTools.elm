port module OrbitTools exposing (Follow, Group, Model, Msg, Order, Reading, main)

{-| The orbit camera's controls. JavaScript starts this view once per group,
naming it in its flags: the top bar's ORBIT toggle (Open), and the tools
shown in orbit (Tools): the transmission readout while an imaging sonar
transmits, TorpedoCam's follow buttons (the sub, then each torpedo in the
water, the one followed pressed), leaving, pausing and zooming. The page
words them and acts on each order.
-}

import Browser
import Html exposing (Html, button, div, kbd, span, text)
import Html.Attributes exposing (attribute, class, classList, hidden, id, title, type_)
import Html.Events exposing (onClick)


type Group
    = Open
    | Tools


type alias Follow =
    { digit : Int, label : String, pressed : Bool }


type alias Reading =
    { available : Bool, openTitle : String, shown : Bool, paused : Bool, transmission : String, followShown : Bool, follows : List Follow }


{-| toggle, pause, zoomIn, zoomOut, or follow (with the follow button's digit).
-}
type alias Order =
    { kind : String, digit : Int }


port orbitReading : (Reading -> msg) -> Sub msg


port orbitOrder : Order -> Cmd msg


type alias Model =
    { group : Result String Group, reading : Reading }


type Msg
    = Read Reading
    | Give String Int


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        Give kind digit ->
            ( model, orbitOrder { kind = kind, digit = digit } )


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
        , subscriptions = \_ -> orbitReading Read
        }
