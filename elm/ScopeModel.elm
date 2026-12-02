module ScopeModel exposing (decoder)

{-| The three-dimensional mast follows the canonical periscope travel and
the current condition of the optics.
-}

import Json.Decode as D
import Json.Encode as E
import RenderSurface
import Sim.BoatSensors as Sensors
import Sim.HullDesign exposing (design)
import Sim.Periscope as Periscope


decoder : D.Decoder E.Value
decoder =
    D.field "kind" D.string
        |> D.andThen
            (\kind ->
                let
                    reading : D.Decoder (Periscope.Scope {})
                    reading =
                        D.field "reading"
                            (D.map2 (\scope travel -> { scope = scope, scopeTravel = travel })
                                (D.field "scope" D.bool)
                                (D.maybe (D.field "scopeTravel" D.float))
                            )
                in
                case kind of
                    "extension" ->
                        D.map (Periscope.scopeExtension >> E.float) reading

                    "eye" ->
                        D.map (Periscope.scopeEyeHeight >> E.float) reading

                    "position" ->
                        D.map2 (\pose scope -> Sensors.scopePosition pose scope |> RenderSurface.encodePoint)
                            (D.field "pose" RenderSurface.poseDecoder)
                            reading

                    "mast" ->
                        D.map2 mast reading (D.at [ "reading", "systems", "periscope" ] D.float)

                    _ ->
                        D.fail ("Unknown periscope geometry " ++ kind)
            )


mast : Periscope.Scope a -> Float -> E.Value
mast reading condition =
    E.object
        [ ( "height", E.float (Periscope.scopeEyeHeight reading - design.scopeEye) )
        , ( "visible", E.bool (Periscope.scopeExtension reading > 0 && condition > 0) )
        ]
