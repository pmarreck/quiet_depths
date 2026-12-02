port module ToastHarness exposing (main)

{-| A test-only worker that runs the toast's own init, update and
subscriptions without a page, so Node can drive them under a fake clock
(tests/toast-timing.test.mjs). It is never part of the site. After every
update it reports what the toast's view would draw: the words, whether they
are shown, and the message's number.
-}

import Toast


port toastDrawn : { text : String, shown : Bool, seq : Int } -> Cmd msg


main : Program (Maybe String) Toast.Model Toast.Msg
main =
    Platform.worker
        { init = \override -> reported (Toast.init override)
        , update = \msg model -> reported (Toast.update msg model)
        , subscriptions = Toast.subscriptions
        }


reported : ( Toast.Model, Cmd Toast.Msg ) -> ( Toast.Model, Cmd Toast.Msg )
reported ( model, cmd ) =
    ( model, Cmd.batch [ cmd, toastDrawn { text = model.text, shown = model.shown, seq = model.seq } ] )
