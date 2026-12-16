module ReplayEnvironment exposing (decoder)

{-| Weather seen between two recorded frames. Continuous light and weather
change with the picture. Discrete conditions stay as the previous frame
recorded them until the next frame.
-}

import Json.Decode as D
import Json.Encode as E
import Sim.Environment as Env
import Sim.EnvironmentReadings as Readings
import Sim.Math as M


type alias Clock =
    { time : Float, wavePhase : Maybe Float }


blend : Float -> Float -> Float -> Float
blend f a b =
    a + (b - a) * f


cyclic : Float -> Float -> Float -> Float -> Float
cyclic period f a b =
    M.remainder (M.remainder (a + (M.remainder (b - a + period * 1.5) period - period / 2) * f) period + period) period


direction : Float -> Env.Direction -> Env.Direction -> Env.Direction
direction f a b =
    { x = blend f a.x b.x, y = blend f a.y b.y, z = blend f a.z b.z }


interpolate : Env.Environment -> Env.Environment -> Clock -> Float -> Env.Environment
interpolate a b clock f =
    { cloud = blend f a.cloud b.cloud
    , rain = blend f a.rain b.rain
    , storm = blend f a.storm b.storm
    , waveScale = blend f a.waveScale b.waveScale
    , waveSpeed = blend f a.waveSpeed b.waveSpeed
    , wind = blend f a.wind b.wind
    , visibility = blend f a.visibility b.visibility
    , wake = a.wake
    , sampledAt = Maybe.map (\_ -> clock.time) clock.wavePhase
    , wavePhase = clock.wavePhase
    , weather = a.weather
    , weatherId = a.weatherId
    , hour = cyclic 24 f a.hour b.hour
    , sunAltitude = blend f a.sunAltitude b.sunAltitude
    , daylight = blend f a.daylight b.daylight
    , twilight = blend f a.twilight b.twilight
    , phase = a.phase
    , fog = blend f a.fog b.fog
    , date = a.date
    , holiday = a.holiday
    , day = a.day
    , cycle = cyclic 1 f a.cycle b.cycle
    , illumination = blend f a.illumination b.illumination
    , moonDirection = direction f a.moonDirection b.moonDirection
    , clearLight = blend f a.clearLight b.clearLight
    , moonLight = blend f a.moonLight b.moonLight
    , sunDirection = direction f a.sunDirection b.sunDirection
    , opticalRange = blend f a.opticalRange b.opticalRange
    , subVisualRange = blend f a.subVisualRange b.subVisualRange
    , lightRange = blend f a.lightRange b.lightRange
    , navigationLights = a.navigationLights
    , seaState = a.seaState
    , flash = a.flash
    }


decoder : D.Decoder E.Value
decoder =
    D.map4 (\left right clock f -> interpolate left right clock f |> Readings.encode)
        (D.field "left" Readings.decoder)
        (D.field "right" Readings.decoder)
        (D.field "clock" (D.map2 Clock (D.field "time" D.float) (D.maybe (D.field "wavePhase" D.float))))
        (D.field "fraction" D.float)
