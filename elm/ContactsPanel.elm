port module ContactsPanel exposing (Contact, Display, Fix, Model, Msg, Observation, Order, Reading, Torpedo, Track, describe, main)

{-| The contacts panel: how many contacts the boat holds, each as a row the
captain can select (its symbol, its label and name, what is known of it and
its range, its bearing from the bow), a word while the list is empty, and
the enemy torpedoes heard in the water. Elm formats the observations
and sends the player's selection to the page.
-}

import Browser
import Html exposing (Html, br, button, div, section, small, span, strong, text)
import Html.Attributes exposing (attribute, class, classList, id)
import Html.Events exposing (onClick)
import Html.Keyed as Keyed
import Sim.Text exposing (toFixed)
import UiText exposing (compass, wrapHeading)


type alias Contact =
    { id : String, selected : Bool, icon : String, title : String, detail : String, bearing : String }


type alias Track =
    { id : String, text : String }


type alias Reading =
    { time : Float
    , heading : Float
    , lampContact : Maybe String
    , selected : Maybe String
    , contacts : List Observation
    , tracks : List Torpedo
    , handled : Int
    }


type alias Fix =
    { source : String, time : Float }


type alias Observation =
    { id : String
    , label : String
    , name : Maybe String
    , kind : String
    , identified : Bool
    , fix : Maybe Fix
    , affiliation : String
    , bearing : Float
    , range : Maybe Float
    }


type alias Torpedo =
    { id : Float, distance : Float, depth : Float, speed : Float, course : Maybe Float, heardAt : Float }


type alias Display =
    { count : String, contacts : List Contact, tracks : List Track, handled : Int }


contactMark : Observation -> String
contactMark c =
    if c.identified then
        case c.kind of
            "escort" ->
                "⌁"

            "fishing" ->
                "△"

            "sailboat" ->
                "△"

            _ ->
                "◇"

    else if c.kind == "sub" then
        "◆"

    else
        "◌"


nonLampDetail : Reading -> Observation -> String
nonLampDetail r c =
    if r.lampContact == Just c.id then
        "POSSIBLE SUB · LAMP + PASSIVE"

    else if not (String.isEmpty c.affiliation) then
        c.affiliation

    else if c.kind == "sub" then
        "SUBMARINE"

    else
        "UNCLASSIFIED"


contactDetail : Reading -> Observation -> String
contactDetail r c =
    case c.fix of
        Just fix ->
            if fix.source == "lamp" then
                "LAMP FIX · " ++ String.fromInt (round (r.time - fix.time)) ++ " s old"

            else
                nonLampDetail r c

        Nothing ->
            nonLampDetail r c


describeContact : Reading -> Observation -> Contact
describeContact r c =
    { id = c.id
    , selected = r.selected == Just c.id
    , icon = contactMark c
    , title =
        case ( c.identified, c.name ) of
            ( True, Just name ) ->
                c.label ++ " · " ++ name

            _ ->
                c.label
    , detail =
        contactDetail r c
            ++ " · "
            ++ Maybe.withDefault "RANGE ?" (Maybe.map (\n -> toFixed 1 (n / 1000) ++ " KM") c.range)
    , bearing = compass (wrapHeading (c.bearing - r.heading)) ++ "° R"
    }


describeTrack : Float -> Torpedo -> Track
describeTrack time t =
    { id = String.fromFloat t.id
    , text =
        "T"
            ++ String.fromFloat t.id
            ++ " · Torpedo · "
            ++ String.fromInt (round t.distance)
            ++ " m range · "
            ++ String.fromFloat t.depth
            ++ " m depth · "
            ++ String.fromFloat t.speed
            ++ " kn · "
            ++ Maybe.withDefault "Ping again for course" (Maybe.map (\n -> compass n ++ "° true") t.course)
            ++ (if time - t.heardAt > 8 then
                    " · Last heard"

                else
                    ""
               )
    }


describe : Reading -> Display
describe r =
    { count = String.padLeft 2 '0' (String.fromInt (List.length r.contacts))
    , contacts = List.map (describeContact r) r.contacts
    , tracks = List.map (describeTrack r.time) r.tracks
    , handled = r.handled
    }


type alias Order =
    { id : String, seq : Int }


port contactsReading : (Reading -> msg) -> Sub msg


port contactOrder : Order -> Cmd msg


{-| A contact the player has selected is held until a reading reports that
order handled, so a reading sent before it cannot move the selection back.
-}
type alias Model =
    { reading : Maybe Display, seq : Int, pending : Maybe String }


type Msg
    = Read Reading
    | Select String


choosing : String -> Display -> Display
choosing chosen reading =
    { reading | contacts = List.map (\c -> { c | selected = c.id == chosen }) reading.contacts }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Read r ->
            acceptReading (describe r) model

        Select chosen ->
            ( { model | seq = model.seq + 1, pending = Just chosen, reading = Maybe.map (choosing chosen) model.reading }
            , contactOrder { id = chosen, seq = model.seq + 1 }
            )


acceptReading : Display -> Model -> ( Model, Cmd Msg )
acceptReading reading model =
    case model.pending of
        Just chosen ->
            if reading.handled >= model.seq then
                ( { model | reading = Just reading, pending = Nothing }, Cmd.none )

            else
                ( { model | reading = Just (choosing chosen reading) }, Cmd.none )

        Nothing ->
            ( { model | reading = Just reading }, Cmd.none )


row : Contact -> ( String, Html Msg )
row c =
    ( c.id
    , button
        [ class "contact-row"
        , classList [ ( "active", c.selected ) ]
        , attribute "data-contact" c.id
        , attribute "aria-pressed"
            (if c.selected then
                "true"

             else
                "false"
            )
        , onClick (Select c.id)
        ]
        [ span [ class "contact-icon" ] [ text c.icon ]
        , span [ class "contact-summary" ] [ strong [] [ text c.title ], small [] [ text c.detail ] ]
        , span [ class "contact-bearing" ] [ text c.bearing ]
        ]
    )


view : Model -> Html Msg
view model =
    let
        r : Display
        r =
            Maybe.withDefault { count = "00", contacts = [], tracks = [], handled = 0 } model.reading
    in
    section [ class "contacts-panel" ]
        [ div [ class "section-heading" ] [ text "CONTACTS ", span [ id "contacts-count" ] [ text r.count ] ]
        , if List.isEmpty r.contacts then
            div [ id "contacts" ] [ div [ class "empty-contacts" ] [ text "Listening to the dark.", br [] [], text "Contacts will appear as you hear them." ] ]

          else
            Keyed.node "div" [ id "contacts" ] (List.map row r.contacts)
        , Keyed.node "div" [ id "torpedo-tracks" ] (List.map (\t -> ( t.id, div [] [ text t.text ] )) r.tracks)
        ]


main : Program () Model Msg
main =
    Browser.element
        { init = \_ -> ( { reading = Nothing, seq = 0, pending = Nothing }, Cmd.none )
        , update = update
        , view = view
        , subscriptions = \_ -> contactsReading Read
        }
