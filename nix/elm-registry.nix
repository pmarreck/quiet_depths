# Writes registry.dat, the Elm compiler's package index, listing exactly the
# packages and versions given ({ "author/project" = "X.Y.Z"; }), so the
# compiler finds every pinned package offline. The game builds with the
# elm-compiler fork (0.19.4), whose index has a binary layout different from
# Elm 0.19.1's, which elm2nix and nixpkgs write; so the fork's own writer
# builds it, from the pinned fork's source, with the GHC the fork's compiler
# is built with (no second Haskell toolchain).
{ elm-compiler, system }:
packages:
let
  forkPkgs = elm-compiler.inputs.nixpkgs.legacyPackages.${system};
  inherit (forkPkgs) lib;
in
forkPkgs.runCommand "elm-registry.dat"
  {
    nativeBuildInputs = [ forkPkgs.haskell.packages.ghc98.ghc ];
    packages = lib.concatStrings (lib.mapAttrsToList (name: version: "${name} ${version}\n") packages);
    passAsFile = [ "packages" ];
  }
  ''
    ghc -O0 -XHaskell2010 -i${elm-compiler}/src/utils -outputdir build -o registry-dat \
      ${elm-compiler}/nix/registry-dat/Main.hs
    ./registry-dat < "$packagesPath" > "$out"
  ''
