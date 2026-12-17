module NoRawPartialOperations exposing (rule)

{-| Prevent bypassing checked arithmetic in modules already converted to it.
The remaining simulation modules join this scope as their partial operations
are converted. Sim.Math and Sim.Finite implement the underlying operations.
-}

import Elm.Syntax.Expression as Expression exposing (Expression)
import Elm.Syntax.ModuleName exposing (ModuleName)
import Elm.Syntax.Node as Node exposing (Node)
import Review.ModuleNameLookupTable as Lookup exposing (ModuleNameLookupTable)
import Review.Rule as Rule exposing (Error, Rule)


type alias Context =
    { enforce : Bool, lookup : ModuleNameLookupTable }


rule : Rule
rule =
    Rule.newModuleRuleSchemaUsingContextCreator "NoRawPartialOperations" context
        |> Rule.withExpressionEnterVisitor expressionVisitor
        |> Rule.fromModuleRuleSchema


context : Rule.ContextCreator () Context
context =
    Rule.initContextCreator
        (\lookup moduleName () ->
            { enforce = List.member moduleName converted
            , lookup = lookup
            }
        )
        |> Rule.withModuleNameLookupTable
        |> Rule.withModuleName


converted : List ModuleName
converted =
    [ [ "Sim", "CapsuleGeometry" ]
    , [ "Sim", "CombatGeometry" ]
    , [ "Sim", "Cooldown" ]
    , [ "Sim", "DroneFlight" ]
    , [ "Sim", "DroneLine" ]
    , [ "Sim", "DroneReturn" ]
    , [ "Sim", "HullGeometry" ]
    , [ "Sim", "HunterReports" ]
    , [ "Sim", "LampBearingGeometry" ]
    , [ "Sim", "Periscope" ]
    , [ "Sim", "RescueOperation" ]
    , [ "Sim", "SavedNumbers" ]
    , [ "Sim", "SeabedRest" ]
    , [ "Sim", "Shock" ]
    , [ "Sim", "SurfaceWake" ]
    , [ "Sim", "TorpedoRun" ]
    ]


expressionVisitor : Node Expression -> Context -> ( List (Error {}), Context )
expressionVisitor node state =
    let
        operation : Maybe String
        operation =
            case Node.value node of
                Expression.FunctionOrValue _ name ->
                    Just name

                Expression.OperatorApplication name _ _ _ ->
                    Just name

                Expression.PrefixOperator name ->
                    Just name

                _ ->
                    Nothing
    in
    if state.enforce && Lookup.moduleNameFor state.lookup node == Just [ "Basics" ] && Maybe.withDefault False (Maybe.map (\name -> List.member name [ "/", "^", "sqrt", "acos", "asin", "logBase" ]) operation) then
        ( [ Rule.error
                { message = "Use the checked partial-operation API"
                , details = [ "Refine the argument's domain through Sim.Finite and handle the result in context. Ordinary sums, differences and products stay on Float." ]
                }
                (Node.range node)
          ]
        , state
        )

    else
        ( [], state )
