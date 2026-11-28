port module MobileHelm exposing (Axis, Model, Msg, Order, Reading, Slider, main)

{-| The phone's fixed helm: heading, depth and speed, each its actual and
requested figure on a button that opens the order sheet; steps to port,
starboard, up and down that act while held; the speed lever; and the
ROV's all-stop. JavaScript words every figure, says which controls may be
used and which steps are held, and checks each order as a command when it
arrives. The page's own listeners work the held steps, which capture the
pointer as a player's thumb slides off them.
-}

import Browser
import Html exposing (Html, b, button, div, i, input, section, small, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id, step, title, type_, value)
import Html.Events exposing (on, onClick)
import Json.Decode as D


type alias Axis =
    { actual : String, requested : String }


type alias Slider =
    { min : Float, max : Float, value : Float, valueText : String, label : String, vertical : Bool, actual : Float, title : String }


type alias Reading =
    { heading : Axis
    , depth : Axis
    , speed : Axis
    , speedOrderLabel : String
    , slider : Slider
    , stepsEnabled : Bool
    , held : List String
    , rovStop : Bool
    }


{-| An order: open the sheet for an axis, set the lever (snapping to its
detents when dragged rather than keyed), or stop the ROV.
-}
type alias Order =
    { kind : String, axis : String, value : Float, detent : Bool, seq : Int }


port helmReading : (Reading -> msg) -> Sub msg


port helmOrder : Order -> Cmd msg


type alias Model =
    { reading : Reading, seq : Int, detent : Bool }


type Msg
    = Read Reading
    | OpenSheet String
    | Lever Float
    | Dragging Bool
    | RovStop


order : Model -> Order -> ( Model, Cmd Msg )
order model o =
    ( { model | seq = model.seq + 1 }, helmOrder { o | seq = model.seq + 1 } )


none : Order
none =
    { kind = "", axis = "", value = 0, detent = False, seq = 0 }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            ( { model | reading = r }, Cmd.none )

        OpenSheet axis ->
            order model { none | kind = "order", axis = axis }

        Lever v ->
            order model { none | kind = "speed", axis = "speed", value = v, detent = model.detent }

        Dragging detent ->
            ( { model | detent = detent }, Cmd.none )

        RovStop ->
            order model { none | kind = "rovStop" }


{-| A step that acts while held; the page's listeners work it.
-}
stepButton : Reading -> String -> String -> String -> Html Msg
stepButton r key label aria =
    button [ attribute "data-key" key, attribute "aria-label" aria, disabled (not r.stepsEnabled), classList [ ( "held", r.stepsEnabled && List.member key r.held ) ] ] [ text label ]


axisButton : String -> String -> String -> Axis -> Html Msg
axisButton axis caption aria figures =
    button [ class "mobile-order", attribute "data-order" axis, attribute "aria-label" aria, onClick (OpenSheet axis) ]
        [ small [] [ text caption ], b [ id ("mobile-" ++ axis ++ "-actual") ] [ text figures.actual ], span [ id ("mobile-" ++ axis ++ "-requested") ] [ text figures.requested ] ]


view : Model -> Html Msg
view { reading } =
    let
        s : Slider
        s =
            reading.slider
    in
    section [ id "mobile-fixed-helm", class "mobile-fixed-helm", attribute "aria-label" "Fixed vehicle helm" ]
        [ div [ class "mobile-axis" ]
            [ axisButton "heading" "HEADING" "Set requested heading" reading.heading
            , div [ class "mobile-step-pair" ] [ stepButton reading "KeyA" "PORT" "Request heading to port", stepButton reading "KeyD" "STBD" "Request heading to starboard" ]
            ]
        , div [ class "mobile-axis" ]
            [ axisButton "depth" "DEPTH" "Set requested depth" reading.depth
            , div [ class "mobile-step-pair" ] [ stepButton reading "Space" "RISE" "Request shallower depth", stepButton reading "KeyC" "DIVE" "Request deeper depth" ]
            ]
        , div [ class "mobile-axis mobile-speed-axis" ]
            [ axisButton "speed" "SPEED ▾" reading.speedOrderLabel reading.speed
            , div [ id "mobile-speed-track", class "mobile-speed-track", title s.title ]
                [ span [] [ text "FAST" ]
                , div [ class "mobile-speed-rail", attribute "style" ("--actual:" ++ String.fromFloat s.actual ++ "%") ]
                    [ input
                        [ id "mobile-speed"
                        , type_ "range"
                        , attribute "aria-label" s.label
                        , attribute "aria-orientation"
                            (if s.vertical then
                                "vertical"

                             else
                                "horizontal"
                            )
                        , attribute "aria-valuetext" s.valueText
                        , Html.Attributes.min (String.fromFloat s.min)
                        , Html.Attributes.max (String.fromFloat s.max)
                        , step "0.1"
                        , value (String.fromFloat s.value)
                        , on "input" (D.at [ "target", "valueAsNumber" ] D.float |> D.map Lever)
                        , on "pointerdown" (D.succeed (Dragging True))
                        , on "keydown" (D.succeed (Dragging False))
                        ]
                        []
                    , i [ class "mobile-speed-tick", attribute "aria-hidden" "true" ] []
                    ]
                , span [] [ text "ASTERN" ]
                ]
            , button [ id "rov-stop", attribute "aria-label" "ROV all stop", hidden (not reading.rovStop), onClick RovStop ] [ text "ALL STOP" ]
            ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init =
            \_ ->
                ( { reading =
                        { heading = { actual = "", requested = "" }
                        , depth = { actual = "", requested = "" }
                        , speed = { actual = "", requested = "" }
                        , speedOrderLabel = "Set requested speed"
                        , slider = { min = -4, max = 17, value = 4, valueText = "", label = "Submarine throttle", vertical = True, actual = 0, title = "" }
                        , stepsEnabled = False
                        , held = []
                        , rovStop = False
                        }
                  , seq = 0
                  , detent = True
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> helmReading Read
        }
