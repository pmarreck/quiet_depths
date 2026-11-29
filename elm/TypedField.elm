module TypedField exposing (Field, blur, focus, init, read, shown, typed)

{-| A text field whose text the page holds, as the briefing's seed and
captain's name are. Elm writes an input's value whenever it differs from
the live field, and an order can reach the page a timer after it is sent,
so the field shows exactly what the player typed while they type, and
keeps showing it until a reading reports that edit handled; an older
reading never puts back the old text. Each edit carries a sequence
number; readings report the last one handled.
-}


type alias Field =
    { seq : Int, typed : Maybe String, focused : Bool }


init : Field
init =
    { seq = 0, typed = Nothing, focused = False }


{-| A reading arrived, reporting the page has handled the edits up to
`handled`: once the field has lost focus and the page has every edit, it
shows the page's text again.
-}
read : Int -> Field -> Field
read handled field =
    if not field.focused && handled >= field.seq then
        { field | typed = Nothing }

    else
        field


focus : Field -> Field
focus field =
    { field | focused = True }


blur : Int -> Field -> Field
blur handled field =
    read handled { field | focused = False }


{-| The player typed `text`; the field's new `seq` goes with the order.
-}
typed : String -> Field -> Field
typed text field =
    { field | seq = field.seq + 1, typed = Just text }


{-| What the field shows, given the page's text.
-}
shown : String -> Field -> String
shown pageText field =
    Maybe.withDefault pageText field.typed
