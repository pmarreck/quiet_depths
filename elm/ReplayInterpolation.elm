module ReplayInterpolation exposing (decoder)

{-| Interpolate the current replay picture between recorded snapshots.
Elements that have no later sample retain their exact recorded state.
-}

import Dict exposing (Dict)
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M


type alias Frame =
    { time : Float, value : D.Value }


type Choice
    = Original D.Value
    | Between Frame Frame Float


next : Float -> Frame -> List Frame -> Choice
next time left rest =
    case rest of
        right :: remaining ->
            if right.time > time then
                Between left right ((time - left.time) / (right.time - left.time))

            else
                next time right remaining

        [] ->
            Original left.value


choose : Float -> List Frame -> Choice
choose time frames =
    case frames of
        first :: rest ->
            if first.time > time then
                Original first.value

            else
                next time first rest

        [] ->
            Original E.null


number : String -> D.Value -> Maybe Float
number name value =
    D.decodeValue (D.field name D.float) value |> Result.toMaybe


blend : Float -> Float -> Float -> Float
blend f a b =
    a + (b - a) * f


angle : Float -> Float -> Float -> Float
angle f a b =
    a + (M.remainder (b - a + 540) 360 - 180) * f


numericFields : List String
numericFields =
    [ "x", "y", "wavePhase", "scopeTravel", "depth", "pitch", "altitude", "age", "sinkDepth", "propAngle", "pingAge", "bank" ]


edits : Float -> D.Value -> D.Value -> List ( String, E.Value )
edits fraction left right =
    List.filterMap
        (\key ->
            Maybe.map2 (\a b -> ( key, E.float (blend fraction a b) )) (number key left) (number key right)
        )
        numericFields
        ++ (Maybe.map2 (\a b -> ( "heading", E.float (angle fraction a b) )) (number "heading" left) (number "heading" right)
                |> Maybe.map List.singleton
                |> Maybe.withDefault []
           )


overlay : List ( String, E.Value ) -> D.Value -> E.Value
overlay updates original =
    let
        fields : List ( String, D.Value )
        fields =
            D.decodeValue (D.keyValuePairs D.value) original |> Result.withDefault []

        changes : Dict String E.Value
        changes =
            Dict.fromList updates

        patched : List ( String, E.Value )
        patched =
            List.map (\( name, value ) -> ( name, Dict.get name changes |> Maybe.withDefault value )) fields

        names : List String
        names =
            List.map Tuple.first fields
    in
    E.object (patched ++ List.filter (\( name, _ ) -> not (List.member name names)) updates)


idDecoder : D.Decoder ( Int, String )
idDecoder =
    D.field "id"
        (D.oneOf
            [ D.map (Tuple.pair 0) D.string
            , D.float
                |> D.andThen
                    (\id ->
                        if isNaN id then
                            D.fail "An undefined actor number never matches"

                        else
                            D.succeed ( 1, String.fromFloat id )
                    )
            ]
        )


actors : Float -> List D.Value -> List D.Value -> E.Value
actors f left right =
    let
        byId : Dict ( Int, String ) D.Value
        byId =
            List.foldr
                (\value found ->
                    case D.decodeValue idDecoder value of
                        Ok id ->
                            Dict.insert id value found

                        Err _ ->
                            found
                )
                Dict.empty
                right
    in
    E.list
        (\value ->
            case D.decodeValue idDecoder value |> Result.toMaybe |> Maybe.andThen (\id -> Dict.get id byId) of
                Just later ->
                    overlay (edits f value later) value

                Nothing ->
                    value
        )
        left


field : String -> D.Decoder a -> D.Value -> Maybe a
field name read value =
    D.decodeValue (D.field name read) value |> Result.toMaybe


actorFields : Float -> D.Value -> D.Value -> List ( String, E.Value )
actorFields f left right =
    List.filterMap
        (\name ->
            let
                items : D.Value -> Maybe (List D.Value)
                items =
                    field name (D.list D.value)
            in
            Maybe.map2 (\before after -> ( name, actors f before after )) (items left) (items right)
        )
        [ "ships", "projectiles", "aircraft" ]


combine : Float -> Float -> D.Value -> D.Value -> E.Value
combine time f left right =
    let
        drone : List ( String, E.Value )
        drone =
            Maybe.map2 (\before after -> ( "drone", overlay (edits f before after) before )) (field "drone" D.value left) (field "drone" D.value right)
                |> Maybe.map List.singleton
                |> Maybe.withDefault []
    in
    overlay (( "time", E.float time ) :: edits f left right ++ actorFields f left right ++ drone) left


picture : Float -> Choice -> E.Value
picture time choice =
    case choice of
        Original value ->
            E.object [ ( "picture", value ) ]

        Between left right fraction ->
            E.object
                [ ( "picture", combine time fraction left.value right.value )
                , ( "left", left.value )
                , ( "right", right.value )
                , ( "fraction", E.float fraction )
                ]


decoder : D.Decoder E.Value
decoder =
    D.map2 (\time frames -> picture time (choose time frames))
        (D.field "time" D.float)
        (D.field "frames" (D.list (D.map2 Frame (D.field "time" D.float) D.value)))
