port module OrderSheet exposing (Display, Model, Msg, Order, Reading, describe, main)

{-| The exact helm order sheet the phone's helm opens: the requested value
as a number to type and a slider, the actual figure, and, for speed, the
presets the page places in it. The page checks each order as a command when
it arrives.

While the number field has focus, the view shows exactly what the field
last reported, never the reading: Elm sets an input's value whenever it
differs from the live field, so showing the reading would overwrite the
player's typing. A number field reports a half-typed `12.` as empty, and
the view, holding that same empty value, leaves the field alone. The
reading shows again once the field loses focus. The slider's orders
carry sequence numbers, as the helm's own sliders do, and it shows the
value it set until a reading reports that order handled.

-}

import Browser
import HelmReadout exposing (Axis(..))
import Html exposing (Html, b, button, div, input, label, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, hidden, id, step, type_, value)
import Html.Events exposing (on, onBlur, onClick, onFocus, onInput)
import Json.Decode as D
import Sim.PowerPlant exposing (throttleDetent, throttleOrder, throttlePercent)
import Sim.Text exposing (toFixed)


type alias Reading =
    { axis : Maybe String, helm : HelmReadout.Helm, drone : Bool, enabled : Bool, handled : Int }


type alias Display =
    { open : Bool, axis : String, title : String, min : Float, max : Float, step : Float, requested : Float, actual : String, enabled : Bool, presets : Bool, handled : Int }


closed : Bool -> Int -> Display
closed enabled handled =
    { open = False, axis = "", title = "HELM ORDER", min = 0, max = 0, step = 1, requested = 0, actual = "", enabled = enabled, presets = False, handled = handled }


describe : Reading -> Display
describe r =
    case r.axis |> Maybe.andThen (\name -> Maybe.map (Tuple.pair name) (HelmReadout.axis name)) of
        Nothing ->
            closed r.enabled r.handled

        Just ( name, which ) ->
            let
                ( actual, requested ) =
                    HelmReadout.positions which r.helm

                actualText : String
                actualText =
                    "ACTUAL " ++ toFixed 1 actual
            in
            if which == Speed && not r.drone then
                let
                    throttle : Int
                    throttle =
                        round (throttlePercent requested)
                in
                { open = True
                , axis = name
                , title = "SUB THROTTLE (%)"
                , min = -100
                , max = 100
                , step = 1
                , requested = toFloat throttle
                , actual = actualText ++ " kn · THROTTLE " ++ String.fromInt throttle ++ "%"
                , enabled = r.enabled
                , presets = True
                , handled = r.handled
                }

            else
                let
                    range : HelmReadout.Limits
                    range =
                        HelmReadout.limits which r.drone

                    vehicle : String
                    vehicle =
                        if r.drone then
                            "ROV "

                        else
                            "SUB "
                in
                { open = True
                , axis = name
                , title = vehicle ++ String.toUpper name ++ " ORDER"
                , min = range.min
                , max = range.max
                , step = range.step
                , requested = requested
                , actual = actualText ++ " · REQUESTED " ++ toFixed 1 requested
                , enabled = r.enabled
                , presets = which == Speed
                , handled = r.handled
                }


{-| set (from the field or the slider; a dragged slider snaps the sub's
throttle to its detents) or close.
-}
type alias Order =
    { kind : String, axis : String, drone : Bool, value : Float, seq : Int }


port orderSheetReading : (Reading -> msg) -> Sub msg


port orderSheetOrder : Order -> Cmd msg


type alias Model =
    { reading : Display, drone : Bool, seq : Int, pending : Maybe Float, editing : Maybe String, detent : Bool }


type Msg
    = Read Reading
    | Focused
    | Blurred
    | Typed String
    | Slide Float
    | Dragging Bool
    | Close


requestedText : Model -> String
requestedText model =
    String.fromFloat (Maybe.withDefault model.reading.requested model.pending)


set : Bool -> Float -> Model -> ( Model, Cmd Msg )
set snap amount model =
    let
        axis : String
        axis =
            model.reading.axis

        order : Float
        order =
            if axis == "speed" then
                let
                    speed : Float
                    speed =
                        if model.drone then
                            amount

                        else
                            throttleOrder amount
                in
                if snap then
                    throttleDetent speed

                else
                    speed

            else
                amount
    in
    ( { model | seq = model.seq + 1, pending = Just amount }
    , orderSheetOrder { kind = "set", axis = axis, drone = model.drone, value = order, seq = model.seq + 1 }
    )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read raw ->
            let
                r : Display
                r =
                    describe raw

                sameOrder : Bool
                sameOrder =
                    r.open && r.axis == model.reading.axis && raw.drone == model.drone
            in
            ( { model
                | reading = r
                , drone = raw.drone
                , pending =
                    if not sameOrder || r.handled >= model.seq then
                        Nothing

                    else
                        model.pending
                , editing =
                    if sameOrder then
                        model.editing

                    else
                        Nothing
              }
            , Cmd.none
            )

        Focused ->
            ( { model | editing = Just (requestedText model) }, Cmd.none )

        Blurred ->
            ( { model | editing = Nothing }, Cmd.none )

        Typed typed ->
            let
                typing : Model
                typing =
                    { model | editing = Just typed }
            in
            case String.toFloat typed of
                Just amount ->
                    set False amount typing

                Nothing ->
                    ( typing, Cmd.none )

        Slide amount ->
            set model.detent amount model

        Dragging pointer ->
            ( { model | detent = pointer }, Cmd.none )

        Close ->
            ( model, orderSheetOrder { kind = "close", axis = model.reading.axis, drone = model.drone, value = 0, seq = model.seq } )


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            model.reading

        limits : List (Html.Attribute Msg)
        limits =
            [ Html.Attributes.min (String.fromFloat r.min), Html.Attributes.max (String.fromFloat r.max), step (String.fromFloat r.step), disabled (not r.enabled) ]
    in
    div [ id "order-sheet", class "order-sheet", classList [ ( "hidden", not r.open ) ] ]
        [ div [] [ b [ id "order-title" ] [ text r.title ], button [ id "close-order", attribute "aria-label" "Close exact helm order", onClick Close ] [ text "CLOSE" ] ]
        , label []
            [ text "REQUESTED "
            , input
                ([ id "order-number"
                 , type_ "number"
                 , attribute "inputmode" "decimal"
                 , attribute "aria-label" "Exact requested helm value"
                 , value (Maybe.withDefault (requestedText model) model.editing)
                 , onFocus Focused
                 , onBlur Blurred
                 , onInput Typed
                 ]
                    ++ limits
                )
                []
            ]
        , input
            ([ id "order-slider"
             , type_ "range"
             , attribute "aria-label" "Requested helm value slider"
             , value (requestedText model)
             , on "input" (D.at [ "target", "valueAsNumber" ] D.float |> D.map Slide)
             , on "pointerdown" (D.succeed (Dragging True))
             , on "keydown" (D.succeed (Dragging False))
             ]
                ++ limits
            )
            []
        , span [ id "order-actual" ] [ text r.actual ]
        , div [ id "speed-sheet-presets", hidden (not r.presets) ] []
        ]


main : Program () Model Msg
main =
    Browser.element
        { init =
            \_ ->
                ( { reading = closed False 0
                  , drone = False
                  , seq = 0
                  , pending = Nothing
                  , editing = Nothing
                  , detent = True
                  }
                , Cmd.none
                )
        , update = update
        , view = view
        , subscriptions = \_ -> orderSheetReading Read
        }
