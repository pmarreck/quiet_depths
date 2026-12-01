module Sim.ViewMessages exposing (encode)

{-| Offline station explanations. Shortcut labels remain on the page.
-}

import Json.Encode as E
import Sim.Drone as Drone
import Sim.DroneOrders as Orders
import Sim.Equipment as Equipment
import Sim.Math as M
import Sim.World exposing (World)


type alias Message =
    { headline : String, detail : String, mastHint : Bool, touchHint : String }


plain : String -> String -> Message
plain headline detail =
    { headline = headline, detail = detail, mastHint = False, touchHint = "" }


scopeMessage : World -> Message
scopeMessage s =
    if M.isZero (Equipment.operatingFraction s.systems.periscope) then
        plain "PERISCOPE OFFLINE" "Flooded optics. The scope needs 20% condition to operate."

    else if 15 < s.depth then
        plain "PERISCOPE OFFLINE" "Rise to 15 meters or less to look."

    else
        { headline = "PERISCOPE OFFLINE", detail = "The mast is lowered. ", mastHint = True, touchHint = "Choose Raise Scope to raise it." }


droneMessage : World -> Message
droneMessage s =
    case s.drone.mode of
        Drone.Lost ->
            plain "DRONE LOST" s.drone.lostReason

        Drone.Remote ->
            plain "ROV CAMERA OFFLINE" "Remote helm and recall remain available."

        Drone.Returning ->
            plain "ROV CAMERA OFFLINE" "Remote helm and recall remain available."

        Drone.Stowed ->
            let
                reason : String
                reason =
                    Orders.droneDeployReason s
            in
            plain "DRONE STOWED"
                (if reason == "" then
                    "Deploy at ≤3 knots, down to 280 meters. Keep within 100 m."

                 else
                    reason
                )


message : Message -> E.Value
message m =
    E.object [ ( "headline", E.string m.headline ), ( "detail", E.string m.detail ), ( "mastHint", E.bool m.mastHint ), ( "touchHint", E.string m.touchHint ) ]


encode : World -> E.Value
encode s =
    E.object
        [ ( "scope", message (scopeMessage s) )
        , ( "gun", message (plain "DECK GUN OFFLINE" "Surface fully to aim and fire the deck gun.") )
        , ( "tower", message (plain "CONNING TOWER OFFLINE" "Surface to view from the top of the conning tower.") )
        , ( "drone", message (droneMessage s) )
        ]
