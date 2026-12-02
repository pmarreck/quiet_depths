module PageContracts exposing (decoder)

{-| The patrol and readings contracts and their diagnostic coverage. The
browser holds each compiled schema handle across worker replies.
-}

import Json.Decode as D
import Json.Encode as E
import PageSchema as Schema exposing (Shape)
import PatrolViewSchema
import WorkerReadingSchema


resolve : String -> D.Value -> Maybe Shape
resolve name source =
    case name of
        "patrol" ->
            Just PatrolViewSchema.shape

        "readings" ->
            Just WorkerReadingSchema.shape

        "custom" ->
            Schema.parse source

        _ ->
            Nothing


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "words" ->
                        D.succeed
                            (E.object
                                [ ( "sides", E.list E.string PatrolViewSchema.sideWords )
                                , ( "kinds", E.list E.string PatrolViewSchema.vesselWords )
                                , ( "sightings", E.list E.string PatrolViewSchema.sightingWords )
                                , ( "droneModes", E.list E.string PatrolViewSchema.droneModeWords )
                                , ( "statuses", E.list E.string PatrolViewSchema.statusWords )
                                ]
                            )

                    "validate" ->
                        D.map4
                            (\schema path collect value ->
                                case schema of
                                    Just shape ->
                                        E.object
                                            [ ( "report", Schema.validate Schema.jsonKind Schema.jsonField collect shape path value )
                                            , ( "coverage", E.list E.string (Schema.coverage shape path) )
                                            ]

                                    Nothing ->
                                        E.null
                            )
                            (D.map2 resolve (D.field "name" D.string) (D.field "shape" D.value))
                            (D.field "path" D.string)
                            (D.field "collect" D.bool)
                            (D.field "value" D.value)

                    _ ->
                        D.fail ("Unknown page contract " ++ kind)
            )
