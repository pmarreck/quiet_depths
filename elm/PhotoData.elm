module PhotoData exposing (decoder)

{-| Metadata the archive stores and the gallery reads. The host supplies
JavaScript string and number coercions for old saved photographs.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.SaveFields as Fields


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "caption" ->
                        D.map (Maybe.withDefault "Photograph" >> String.left 200 >> E.string)
                            (D.field "caption" (D.nullable D.string))

                    "gallery" ->
                        D.map4
                            (\id image caption meta ->
                                E.object
                                    [ ( "id", E.string id )
                                    , ( "image", image )
                                    , ( "caption", E.string caption )
                                    , ( "meta", meta )
                                    ]
                            )
                            (D.field "id" D.string)
                            (D.field "image" D.value)
                            (D.field "caption" D.string)
                            metadata

                    _ ->
                        D.fail ("Unknown photograph metadata " ++ kind)
            )


metadata : D.Decoder E.Value
metadata =
    D.map7
        (\source taken received bearing depth coverage night ->
            E.object
                [ ( "source", source )
                , ( "takenAt", taken )
                , ( "receivedAt", Maybe.map E.float received |> Maybe.withDefault E.null )
                , ( "bearing", E.float (Maybe.withDefault 0 bearing) )
                , ( "depth", E.float (Maybe.withDefault 0 depth) )
                , ( "coverage", Maybe.map E.float coverage |> Maybe.withDefault E.null )
                , ( "night", E.bool night )
                ]
        )
        (D.field "source" D.value)
        (D.field "takenAt" D.value)
        (D.maybe (D.field "receivedAt" Fields.finite))
        (D.maybe (D.field "bearing" Fields.finite))
        (D.maybe (D.field "depth" Fields.finite))
        (D.maybe (D.field "coverage" Fields.finite))
        (D.field "night" D.bool)
