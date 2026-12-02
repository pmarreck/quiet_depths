module ImageData exposing (valid)

{-| The image formats accepted from canvas capture and saved files.
-}


base64 : Char -> Bool
base64 c =
    ('A' <= c && c <= 'Z')
        || ('a' <= c && c <= 'z')
        || ('0' <= c && c <= '9')
        || (c == '+' || c == '/' || c == '=')


valid : String -> Bool
valid value =
    let
        plate : String -> Bool
        plate mime =
            let
                prefix : String
                prefix =
                    "data:image/" ++ mime ++ ";base64,"

                width : Int
                width =
                    String.length prefix
            in
            String.startsWith prefix value
                && (String.length value > width)
                && String.all base64 (String.dropLeft width value)
    in
    List.any plate [ "jpeg", "png", "webp" ]
