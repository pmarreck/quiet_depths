port module LossLayer exposing (Bubble, bubble, main, visible)

{-| The pressure-hull failure overlay. The CSS animates the same bubbles
around the cracks regardless of which station the player was using.
-}

import Browser
import Html exposing (Html, div, i)
import Html.Attributes exposing (attribute, class, classList, id, style)
import Sim.Math as Math


port lossStatus : (String -> msg) -> Sub msg


visible : String -> Bool
visible status =
    status == "lost"


type alias Bubble =
    { x : Float, size : Int, duration : Float, delay : Float }


bubbleCount : Int
bubbleCount =
    36


bubble : Int -> Bubble
bubble index =
    { x = Math.remainder (toFloat index * 61.803) 100
    , size = 7 + modBy 8 index * 4
    , duration = 5 + toFloat (modBy 7 index) * 0.7
    , delay = toFloat (negate (modBy 13 index)) * 0.47
    }


bubbleView : Int -> Html String
bubbleView index =
    let
        geometry : Bubble
        geometry =
            bubble index
    in
    i
        [ style "--x" (String.fromFloat geometry.x ++ "%")
        , style "--size" (String.fromInt geometry.size ++ "px")
        , style "--duration" (String.fromFloat geometry.duration ++ "s")
        , style "--delay" (String.fromFloat geometry.delay ++ "s")
        ]
        []


view : Bool -> Html String
view shown =
    div [ id "loss-layer", classList [ ( "loss-layer", True ), ( "hidden", not shown ) ], attribute "aria-hidden" "true" ]
        [ div [ class "loss-cracks" ] []
        , div [ id "loss-bubbles", class "loss-bubbles" ] (List.map bubbleView (List.range 0 (bubbleCount - 1)))
        ]


main : Program () Bool String
main =
    Browser.element
        { init = \() -> ( False, Cmd.none )
        , update = \status _ -> ( visible status, Cmd.none )
        , subscriptions = \_ -> lossStatus identity
        , view = view
        }
