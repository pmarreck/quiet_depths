module Sim.HoneypotState exposing (Operation, Shot, Wing, decoder, encode, initial)

import Json.Decode as D
import Json.Encode as E
import Sim.Ordnance exposing (Aloft)
import Sim.SaveCodec exposing (andMap)


type alias Operation =
    { launched : Bool
    , arrival : Maybe Float
    , wings : List Wing
    , shots : List Shot
    , clearAt : Maybe Float
    }


type alias Wing =
    { id : String
    , position : Aloft
    , heading : Float
    , fighter : Bool
    , stores : Int
    , nextPass : Float
    , passes : Int
    }


type alias Shot =
    { fighter : Bool
    , target : String
    , origin : Aloft
    , aim : Aloft
    , launched : Float
    , impact : Float
    , hit : Bool
    }


initial : Operation
initial =
    Operation False Nothing [] [] Nothing


decoder : D.Decoder Operation
decoder =
    D.map5 Operation
        (D.field "launched" D.bool)
        (D.field "arrival" (D.nullable D.float))
        (D.field "wings" (D.list decodeWing))
        (D.field "shots" (D.list decodeShot))
        (D.field "clearAt" (D.nullable D.float))


decodeWing : D.Decoder Wing
decodeWing =
    D.succeed Wing
        |> andMap (D.field "id" D.string)
        |> andMap (D.field "position" decodeAloft)
        |> andMap (D.field "heading" D.float)
        |> andMap (D.field "fighter" D.bool)
        |> andMap (D.field "stores" D.int)
        |> andMap (D.field "nextPass" D.float)
        |> andMap (D.field "passes" D.int)


decodeShot : D.Decoder Shot
decodeShot =
    D.succeed Shot
        |> andMap (D.field "fighter" D.bool)
        |> andMap (D.field "target" D.string)
        |> andMap (D.field "origin" decodeAloft)
        |> andMap (D.field "aim" decodeAloft)
        |> andMap (D.field "launched" D.float)
        |> andMap (D.field "impact" D.float)
        |> andMap (D.field "hit" D.bool)


decodeAloft : D.Decoder Aloft
decodeAloft =
    D.map3 Aloft (D.field "x" D.float) (D.field "y" D.float) (D.field "altitude" D.float)


encodeAloft : Aloft -> E.Value
encodeAloft p =
    E.object [ ( "x", E.float p.x ), ( "y", E.float p.y ), ( "altitude", E.float p.altitude ) ]


encode : Operation -> E.Value
encode state =
    E.object
        [ ( "launched", E.bool state.launched )
        , ( "arrival", Maybe.map E.float state.arrival |> Maybe.withDefault E.null )
        , ( "wings", E.list encodeWing state.wings )
        , ( "shots", E.list encodeShot state.shots )
        , ( "clearAt", Maybe.map E.float state.clearAt |> Maybe.withDefault E.null )
        ]


encodeWing : Wing -> E.Value
encodeWing wing =
    E.object
        [ ( "id", E.string wing.id )
        , ( "position", encodeAloft wing.position )
        , ( "heading", E.float wing.heading )
        , ( "fighter", E.bool wing.fighter )
        , ( "stores", E.int wing.stores )
        , ( "nextPass", E.float wing.nextPass )
        , ( "passes", E.int wing.passes )
        ]


encodeShot : Shot -> E.Value
encodeShot shot =
    E.object
        [ ( "fighter", E.bool shot.fighter )
        , ( "target", E.string shot.target )
        , ( "origin", encodeAloft shot.origin )
        , ( "aim", encodeAloft shot.aim )
        , ( "launched", E.float shot.launched )
        , ( "impact", E.float shot.impact )
        , ( "hit", E.bool shot.hit )
        ]
