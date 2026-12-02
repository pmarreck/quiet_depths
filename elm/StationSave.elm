module StationSave exposing (problem)

{-| Validate the page settings saved with a patrol. The browser uses the
original snapshot after validation so its file format stays stable.
-}

import Json.Decode as D
import UiNavigation exposing (View(..))
import UiStation exposing (Station(..))


require : D.Decoder b -> D.Decoder a -> D.Decoder a
require field decoder =
    D.map2 always decoder field


checked : (a -> Bool) -> D.Decoder a -> D.Decoder a
checked predicate decoder =
    D.andThen
        (\value ->
            if predicate value then
                D.succeed value

            else
                D.fail "Value outside the saved station contract"
        )
        decoder


finite : D.Decoder Float
finite =
    checked (\n -> not (isNaN n || isInfinite n)) D.float


object : D.Decoder (List ( String, D.Value ))
object =
    D.keyValuePairs D.value


within : Float -> Float -> D.Decoder Float
within lo hi =
    checked (\n -> lo <= n && n <= hi) finite


oneOf : List a -> D.Decoder a -> D.Decoder a
oneOf choices =
    checked (\value -> List.member value choices)


chart : D.Decoder Bool
chart =
    D.field "follow" D.bool
        |> require object
        |> require (D.field "x" finite)
        |> require (D.field "y" finite)
        |> require (D.field "zoom" (within 0.25 128))


zoomLimit : View -> Float
zoomLimit active =
    case active of
        StationView Tower ->
            48

        StationView Scope ->
            4

        StationView Gun ->
            5

        _ ->
            1


validZoom : ( String, Float ) -> Bool
validZoom ( key, zoom ) =
    case UiNavigation.fromKey key of
        Just active ->
            1 <= zoom && zoom <= zoomLimit active

        Nothing ->
            False


view : D.Decoder View
view =
    D.string
        |> D.andThen
            (\key ->
                case UiNavigation.fromKey key of
                    Just active ->
                        D.succeed active

                    Nothing ->
                        D.fail "Unknown station"
            )


profile : D.Decoder String
profile =
    oneOf [ "survey", "detail" ] D.string


settings : D.Decoder View
settings =
    D.field "view" view
        |> require object
        |> require (D.field "previousView" (checked (\name -> UiStation.fromKey name /= Nothing) D.string))
        |> require (D.field "rate" (oneOf [ 1, 5, 20 ] finite))
        |> require (D.field "paused" D.bool)
        |> require (D.field "sound" D.bool)
        |> require (D.field "selected" (D.nullable D.string))
        |> require (D.field "chart" chart)
        |> require (D.field "zooms" (checked (List.all validZoom) (D.keyValuePairs finite)))
        |> require (D.field "instrument" (oneOf [ "bearings", "scribbler", "painter" ] D.string))
        |> require (D.field "sonarRange" (oneOf [ 1500, 3000, 6000 ] finite))
        |> require (D.field "profiles" object)
        |> require (D.at [ "profiles", "scribbler" ] profile)
        |> require (D.at [ "profiles", "painter" ] profile)
        |> require (D.field "papers" (checked (\papers -> List.length papers <= 4) (D.list D.value)))


orbit : View -> D.Decoder (Maybe Float)
orbit active =
    let
        camera : D.Decoder Float
        camera =
            D.field "yaw" finite
                |> require object
                |> require (D.field "pitch" (within -1.28 1.28))
                |> require (D.field "distance" (within 8 120))
    in
    D.field "orbit" (checked (\saved -> active /= Orbit || saved /= Nothing) (D.nullable camera))


area : D.Decoder (Maybe Float)
area =
    D.at [ "chart", "reconArea" ]
        (D.nullable
            (D.field "x" finite
                |> require object
                |> require (D.field "y" finite)
                |> require (D.field "size" finite)
            )
        )


problem : D.Value -> Maybe String
problem snapshot =
    case D.decodeValue settings snapshot of
        Err _ ->
            Just "station settings"

        Ok active ->
            case D.decodeValue (orbit active) snapshot of
                Err _ ->
                    Just "orbit camera"

                Ok _ ->
                    case D.decodeValue area snapshot of
                        Err _ ->
                            Just "chart area"

                        Ok _ ->
                            Nothing
