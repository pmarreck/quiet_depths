# The publisher passes a complete Git history's yolo tip and both green
# store paths. Refuse a different derivation, even for the same commit.
{ source, commit, count, sitePath, elmPath }:
let
  game = builtins.getFlake source;
  system = "x86_64-linux";
  pkgs = game.inputs.nixpkgs.legacyPackages.${system};
  inherit (game.checks.${system}) site elm;
in
assert game.rev == commit;
assert site.outPath == sitePath && elm.outPath == elmPath;
assert builtins.match "[1-9][0-9]*" count != null;
pkgs.runCommand "quiet-depths-pages-r${count}" {
  nativeBuildInputs = [ pkgs.nodejs ];
  inherit (site) QD_ACORN;
} ''
  cd ${game}
  node ${../scripts}/stamp-pages.mjs ${site} "$out" ${commit} ${count}
  node scripts/build-offline.mjs "$out" worker/service-worker.js
  node tests/site-artifact.mjs "$out"
''
