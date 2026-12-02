module UiStation exposing (Station(..), all, fromKey, key)

{-| Stations with tabs in the browser. Orbit has its own controls.
-}


type Station
    = Scope
    | Sonar
    | Chart
    | Rov
    | Tower
    | Gun
    | Photos


all : List Station
all =
    [ Scope, Sonar, Chart, Rov, Tower, Gun, Photos ]


key : Station -> String
key station =
    case station of
        Scope ->
            "scope"

        Sonar ->
            "sonar"

        Chart ->
            "chart"

        Rov ->
            "drone"

        Tower ->
            "tower"

        Gun ->
            "gun"

        Photos ->
            "photos"


fromKey : String -> Maybe Station
fromKey name =
    List.head (List.filter (\station -> key station == name) all)
