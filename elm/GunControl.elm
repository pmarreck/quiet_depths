port module GunControl exposing (Model, Msg, Order, Reading, Target, main, targetLabel)

{-| The deck gun and the noisemaker: rounds aboard, how to use the gun, the
visual target the gun sight's aim command will use, the order opening the
gun sight, and the noisemakers left with the order to deploy one.
The patrol supplies the targets in sight and the page says which orders may
be given now. This view shows them and sends the orders back.
-}

import Browser
import Html exposing (Html, button, div, label, option, p, section, span, text)
import Html.Attributes exposing (attribute, class, disabled, for, id, selected, value)
import Html.Events exposing (on, onClick, targetValue)
import Html.Keyed as Keyed
import Json.Decode as Decode
import Sim.Text exposing (toFixed)


type alias Target =
    { id : String, name : String, meters : Float, aircraft : Bool }


targetLabel : Target -> String
targetLabel target =
    target.name
        ++ " · "
        ++ (if target.aircraft then
                String.fromInt (round target.meters) ++ " M ALT"

            else
                toFixed 1 (target.meters / 1000) ++ " KM"
           )


type alias Reading =
    { ammo : Int
    , decoys : Int
    , targets : List Target
    , target : String
    , openEnabled : Bool
    , decoyEnabled : Bool
    , handled : Int
    }


type alias Order =
    { kind : String, target : String, seq : Int }


port gunReading : (Reading -> msg) -> Sub msg


port gunOrder : Order -> Cmd msg


{-| As with the torpedo run, a target the player has chosen is held until a
reading reports that order handled, so a reading sent before it cannot
snap the choice back.
-}
type alias Model =
    { reading : Maybe Reading, seq : Int, pending : Maybe String }


type Msg
    = Read Reading
    | Choose String
    | OpenSight
    | Deploy


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read reading ->
            case model.pending of
                Just chosen ->
                    if reading.handled >= model.seq then
                        ( { model | reading = Just reading, pending = Nothing }, Cmd.none )

                    else
                        ( { model | reading = Just { reading | target = chosen } }, Cmd.none )

                Nothing ->
                    ( { model | reading = Just reading }, Cmd.none )

        Choose chosen ->
            ( { model | seq = model.seq + 1, pending = Just chosen, reading = Maybe.map (\r -> { r | target = chosen }) model.reading }
            , gunOrder { kind = "target", target = chosen, seq = model.seq + 1 }
            )

        OpenSight ->
            ( model, gunOrder { kind = "open", target = "", seq = model.seq } )

        Deploy ->
            ( model, gunOrder { kind = "decoy", target = "", seq = model.seq } )


{-| Until the first reading, manual aim alone and both orders withheld.
-}
before : Reading
before =
    { ammo = 0, decoys = 0, targets = [], target = "", openEnabled = False, decoyEnabled = False, handled = 0 }


view : Model -> Html Msg
view model =
    let
        r : Reading
        r =
            Maybe.withDefault before model.reading

        visible : (Reading -> String) -> String
        visible show =
            model.reading |> Maybe.map show |> Maybe.withDefault ""

        choice : String -> String -> ( String, Html Msg )
        choice key caption =
            ( key, option [ value key, selected (key == r.target) ] [ text caption ] )

        unavailable : List ( String, Html Msg )
        unavailable =
            if r.target /= "" && not (List.any (\target -> target.id == r.target) r.targets) then
                [ choice r.target "TARGET OUT OF SIGHT OR RANGE" ]

            else
                []
    in
    div [ class "gun-panel" ]
        [ section [ class "countermeasures", attribute "aria-label" "Countermeasures" ]
            [ div [ class "section-heading" ] [ text "COUNTERMEASURES" ]
            , button [ id "decoy", class "text-button", disabled (not r.decoyEnabled), onClick Deploy ]
                [ text "DEPLOY NOISEMAKER ", span [ id "decoy-count" ] [ text (visible (\reading -> String.fromInt reading.decoys ++ " LEFT")) ] ]
            ]
        , div [ class "gun-control" ]
            [ div [ class "section-heading" ] [ text "DECK GUN ", span [ id "gun-ammo" ] [ text (visible (.ammo >> String.fromInt)) ] ]
            , p [] [ text "Surface and open Gun. Select a visual contact for automatic aim, or drag to aim manually. Hold FIRE. Every fifth round is a tracer." ]
            , label [ for "gun-target" ] [ text "VISUAL TARGET" ]
            , Keyed.node "select"
                [ id "gun-target", attribute "aria-label" "Deck gun visual target", on "change" (Decode.map Choose targetValue) ]
                (choice "" "MANUAL AIM" :: (List.map (\t -> choice t.id (targetLabel t)) r.targets ++ unavailable))
            , button [ id "open-gun", disabled (not r.openEnabled), onClick OpenSight ] [ text "OPEN GUN SIGHT" ]
            ]
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { reading = Nothing, seq = 0, pending = Nothing }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> gunReading Read
        }
