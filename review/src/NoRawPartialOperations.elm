module NoRawPartialOperations exposing (rule)

{-| Check every simulation module, including new files. Only the two
arithmetic modules can implement partial operations directly. Each
primitive must match its entry in RemainingPartialOperations.
-}

import Dict
import Elm.Syntax.Declaration as Declaration exposing (Declaration)
import Elm.Syntax.Expression as Expression exposing (Expression)
import Elm.Syntax.Node as Node exposing (Node)
import Elm.Syntax.Range as Range exposing (Range)
import RemainingPartialOperations
import Review.ModuleNameLookupTable as Lookup exposing (ModuleNameLookupTable)
import Review.Rule as Rule exposing (Error, Rule)


type alias Context =
    { enforce : Bool
    , lookup : ModuleNameLookupTable
    , source : Range -> String
    , binding : String
    , remaining : List ( String, String )
    }


rule : Rule
rule =
    Rule.newModuleRuleSchemaUsingContextCreator "NoRawPartialOperations" context
        |> Rule.withDeclarationEnterVisitor declaration
        |> Rule.withExpressionEnterVisitor expressionVisitor
        |> Rule.withFinalModuleEvaluation unclaimed
        |> Rule.fromModuleRuleSchema


context : Rule.ContextCreator () Context
context =
    Rule.initContextCreator
        (\lookup moduleName source () ->
            { enforce = List.head moduleName == Just "Sim"
            , lookup = lookup
            , source = source
            , binding = ""
            , remaining =
                case moduleName of
                    [ "Sim", name ] ->
                        if name == "Finite" || name == "Math" then
                            Dict.get name RemainingPartialOperations.byModule |> Maybe.withDefault []

                        else
                            []

                    _ ->
                        []
            }
        )
        |> Rule.withModuleNameLookupTable
        |> Rule.withModuleName
        |> Rule.withSourceCodeExtractor


declaration : Node Declaration -> Context -> ( List (Error {}), Context )
declaration node state =
    case Node.value node of
        Declaration.FunctionDeclaration fn ->
            ( [], { state | binding = Node.value (Node.value fn.declaration).name } )

        _ ->
            ( [], { state | binding = "" } )


consume : ( String, String ) -> List ( String, String ) -> Maybe (List ( String, String ))
consume entry entries =
    case entries of
        [] ->
            Nothing

        first :: rest ->
            if entry == first then
                Just rest

            else
                Maybe.map ((::) first) (consume entry rest)


unclaimed : Context -> List (Error {})
unclaimed state =
    case state.remaining of
        [] ->
            []

        rest ->
            [ Rule.error
                { message = "Retire unused partial operations from RemainingPartialOperations"
                , details = List.map (\( binding, source ) -> binding ++ "  " ++ source) rest
                }
                Range.emptyRange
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
    if state.enforce && Maybe.withDefault False (Maybe.map (\name -> List.member name [ "/", "^", "sqrt", "acos", "asin", "logBase" ]) operation) && Lookup.moduleNameFor state.lookup node == Just [ "Basics" ] then
        let
            source : String
            source =
                state.source (Node.range node) |> String.words |> String.join " "
        in
        case consume ( state.binding, source ) state.remaining of
            Just rest ->
                ( [], { state | remaining = rest } )

            Nothing ->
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
