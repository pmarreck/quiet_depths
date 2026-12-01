module Sim.LampReadings exposing (encode)

{-| The selected signal, its optical readings and the chart's coarse bearing
association, computed with the patrol rather than reconstructed by the page.
-}

import Json.Encode as E
import Sim.Contact exposing (Contact)
import Sim.ConvoySaves as ConvoySaves exposing (StationMessage(..))
import Sim.ConvoyWatch as ConvoyWatch
import Sim.Environment exposing (Environment)
import Sim.SignalLamp as SignalLamp
import Sim.Vessel as Vessel
import Sim.World exposing (World)


encode : Environment -> World -> E.Value
encode environment s =
    let
        range : Float
        range =
            SignalLamp.lampRange environment

        messageFields : String -> SignalLamp.Transmission { e | text : String, sender : String } -> List ( String, E.Value )
        messageFields source message =
            let
                hail : E.Value
                hail =
                    s.ships
                        |> List.filter (\ship -> ship.id == message.estimate.sender)
                        |> List.head
                        |> Maybe.map (\ship -> E.string (ConvoyWatch.signalHail ship range))
                        |> Maybe.withDefault E.null
            in
            [ ( "selected", E.string source )
            , ( "lit", E.bool (SignalLamp.lampLit message) )
            , ( "copyPercent", E.int (SignalLamp.copyPercent message) )
            , ( "hail", hail )
            ]

        selected : List ( String, E.Value )
        selected =
            case ConvoySaves.stationLamp s of
                Just (AlliedSignal message) ->
                    messageFields "allied" message

                Just (ConvoySignal message) ->
                    messageFields "convoy" message

                Nothing ->
                    [ ( "selected", E.null ), ( "lit", E.bool False ), ( "copyPercent", E.int 0 ), ( "hail", E.null ) ]

        pin : E.Value
        pin =
            s.convoy
                |> Maybe.andThen .pin
                |> Maybe.map
                    (\estimate ->
                        E.object
                            [ ( "radius", E.float (SignalLamp.reportRadius estimate s.time) )
                            , ( "contact"
                              , SignalLamp.matchingBearing (Just estimate) s s.time (List.map bearing s.contacts)
                                    |> Maybe.map E.string
                                    |> Maybe.withDefault E.null
                              )
                            ]
                    )
                |> Maybe.withDefault E.null
    in
    E.object (( "range", E.float range ) :: ( "pin", pin ) :: selected)


bearing : Contact -> SignalLamp.Bearing
bearing contact =
    { id = contact.id
    , passiveBearing = contact.passiveBearing
    , passiveAt = contact.passiveAt
    , passiveX = contact.passiveX
    , passiveY = contact.passiveY
    , identified = contact.identified == Just True
    , kind = Maybe.map Vessel.kindName contact.kind
    , side = Maybe.map Vessel.sideName contact.side
    }
