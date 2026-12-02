module PanelPresentation exposing (decoder)

{-| Presentation facts from the last patrol snapshot. The host applies these
to native element styles and forwards readings to the station views.
-}

import InstrumentDamage
import Json.Decode as D
import Json.Encode as E
import Sim.Math as M
import Sim.Text as Text


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                case kind of
                    "display" ->
                        D.map display displayFacts

                    "engineHint" ->
                        D.map6 engineHint
                            (D.field "drone" D.bool)
                            (D.field "status" D.string)
                            (D.field "silent" D.bool)
                            (D.field "ahead" D.float)
                            (D.field "engine" D.string)
                            (D.field "depth" D.float)

                    "gunSelection" ->
                        D.map3 gunSelection
                            (D.field "target" D.string)
                            (D.field "selected" (D.nullable D.string))
                            (D.field "targets" (D.list (D.field "id" D.string)))

                    _ ->
                        D.fail ("Unknown panel presentation " ++ kind)
            )


type alias DisplayFacts =
    { view : String
    , instrument : String
    , status : String
    , blackout : Bool
    , active : Bool
    , scopeHealth : Float
    , cameraHealth : Float
    , shock : Float
    , sonar : Float
    }


displayFacts : D.Decoder DisplayFacts
displayFacts =
    D.map8
        (\view instrument status blackout active scopeHealth cameraHealth ( shock, sonar ) ->
            DisplayFacts view instrument status blackout active scopeHealth cameraHealth shock sonar
        )
        (D.field "view" D.string)
        (D.field "instrument" D.string)
        (D.field "status" D.string)
        (D.field "blackout" D.bool)
        (D.field "active" D.bool)
        (D.field "scopeHealth" D.float)
        (D.field "cameraHealth" D.float)
        (D.map2 Tuple.pair (D.field "shock" D.float) (D.field "sonar" D.float))


display : DisplayFacts -> E.Value
display facts =
    let
        scope : Bool
        scope =
            facts.view == "scope"

        drone : Bool
        drone =
            facts.view == "drone"

        gun : Bool
        gun =
            facts.view == "gun"

        sonar : Bool
        sonar =
            facts.view == "sonar"

        lens : Float
        lens =
            if scope then
                facts.scopeHealth

            else if drone then
                facts.cameraHealth

            else
                100

        fractured : Bool
        fractured =
            facts.active
                && (if drone then
                        facts.cameraHealth < 65

                    else
                        scope && (facts.scopeHealth < 45 || facts.scopeHealth == 45)
                   )
    in
    E.object
        [ ( "optical", E.bool (scope || drone || gun || facts.view == "tower") )
        , ( "world", visible facts.active )
        , ( "scope", visible (facts.active && (scope || gun)) )
        , ( "tactical", visible (sonar || facts.view == "chart") )
        , ( "filter"
          , E.string
                (if facts.active then
                    InstrumentDamage.lensFilter lens

                 else
                    ""
                )
          )
        , ( "lensWater"
          , E.float
                (if facts.active && scope then
                    1 - lens / 100

                 else
                    0
                )
          )
        , ( "damageFlash"
          , E.float
                (if M.truthy facts.shock then
                    facts.shock * 0.2

                 else
                    0
                )
          )
        , ( "hideCracks", E.bool (not fractured) )
        , ( "hideEmergency", E.bool (not facts.blackout || facts.status /= "patrol") )
        , ( "hideHydrophones", E.bool (facts.blackout || not sonar || facts.instrument /= "bearings" || not (M.truthy facts.sonar)) )
        ]


visible : Bool -> E.Value
visible shown =
    E.string
        (if shown then
            "block"

         else
            "none"
        )


engineHint : Bool -> String -> Bool -> Float -> String -> Float -> E.Value
engineHint drone status silent ahead engine depth =
    E.string
        (if drone then
            "Sub holds its own helm orders."

         else
            status
                ++ " · "
                ++ Text.toFixed 1
                    (if silent then
                        M.min 3 ahead

                     else
                        ahead
                    )
                ++ " kn available"
                ++ (if depth > 14 && engine == "diesel" then
                        " · Rise to 14 m or select electric."

                    else
                        ""
                   )
        )


gunSelection : String -> Maybe String -> List String -> E.Value
gunSelection target selected targets =
    let
        wanted : String
        wanted =
            if String.isEmpty target then
                Maybe.withDefault "" selected

            else
                target
    in
    E.string
        (if List.member wanted targets then
            wanted

         else
            ""
        )
