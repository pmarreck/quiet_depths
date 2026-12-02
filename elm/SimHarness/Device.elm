module SimHarness.Device exposing (function)

import DeviceProfile
import Json.Decode as D
import Json.Encode as E
import SimHarness.Codec exposing (call1, call2, call3)


function : String -> Maybe (D.Decoder E.Value)
function name =
    case name of
        "deviceProfile.offersInstall" ->
            Just (call1 (D.map3 DeviceProfile.InstallTraits (D.field "standalone" D.bool) (D.field "touchFirst" D.bool) (D.field "appleTouch" D.bool)) E.bool DeviceProfile.offersInstall)

        "deviceProfile.appleTouchDevice" ->
            Just (call3 D.string D.string D.int E.bool DeviceProfile.appleTouchDevice)

        "deviceProfile.showsKeyboardHints" ->
            Just (call2 D.bool D.bool E.bool DeviceProfile.showsKeyboardHints)

        "deviceProfile.isHardwareShortcut" ->
            let
                target : D.Decoder DeviceProfile.KeyTarget
                target =
                    D.map2 DeviceProfile.KeyTarget (D.field "tagName" D.string) (D.field "editable" D.bool)
            in
            Just (call1 (D.map3 DeviceProfile.HardwareKey (D.field "trusted" D.bool) (D.field "key" D.string) (D.field "target" (D.nullable target))) E.bool DeviceProfile.isHardwareShortcut)

        "deviceProfile.updateDue" ->
            let
                observation : D.Decoder DeviceProfile.UpdateObservation
                observation =
                    D.map4 DeviceProfile.UpdateObservation (D.field "visible" D.bool) (D.field "online" D.bool) (D.field "active" D.bool) (D.field "now" D.float)
            in
            Just (call2 (D.nullable D.float) observation E.bool DeviceProfile.updateDue)

        _ ->
            Nothing
