# Control A for the exact artifact's stamp: nix/build-provenance.nix accepts a valid primary record
# and an unavailable one, and throws for every other record. Evaluated by the site derivation, so
# every runner checks it before building.
{ lib, sourceNarHash }:
let
  decode = record: import ./build-provenance.nix { inherit record sourceNarHash; };
  accepts = record: (builtins.tryEval (builtins.deepSeq (decode record) true)).success;
  commit = "0123456789abcdef0123456789abcdef01234567";
  other = "89abcdef0123456789abcdef0123456789abcdef";
  valid = {
    schema = "build-provenance/v1"; available = true; source_commit = commit; primary_ref = "refs/heads/yolo";
    primary_tip = commit; primary_base = commit; primary_count = 42; source_nar_hash = sourceNarHash; dirty = false; revision = "r42-012345";
  };
  unavailable = { schema = "build-provenance/v1"; available = false; reason = "not-captured"; };
  wrongValues = [ null "" "wrong" 0 (-1) 42.0 [ ] { } false true ];
  # Every field of a valid record, set to every wrong value, and each field left out.
  mutations = lib.concatMap (field: map (value: valid // { ${field} = value; })
    (builtins.filter (value: value != valid.${field}) wrongValues)) (builtins.attrNames valid);
  omissions = map (field: builtins.removeAttrs valid [ field ]) (builtins.attrNames valid);
  invalid = mutations ++ omissions ++ [
    (valid // { extra = 1; })
    (valid // { primary_ref = "yolo"; })
    (valid // { primary_ref = "refs/heads/main"; })
    (valid // { primary_tip = other; })
    (valid // { primary_base = other; })
    (valid // { primary_tip = other; primary_base = other; })
    (valid // { dirty = true; })
    (valid // { source_commit = lib.toUpper commit; primary_tip = lib.toUpper commit; primary_base = lib.toUpper commit; })
    (valid // { source_nar_hash = "sha256-" + lib.concatStrings (builtins.genList (_: "A") 43) + "="; })
    (valid // { revision = "r41-012345"; })
    (valid // { revision = "r42-012346"; })
    (valid // { primary_count = 0; revision = "r0-012345"; })
    # Nix compares 42.0 equal to 42, so the sweep above skips it.
    (valid // { primary_count = 42.0; })
    (unavailable // { reason = ""; })
    (unavailable // { reason = "Not Captured"; })
    (unavailable // { extra = 1; })
    (builtins.removeAttrs unavailable [ "reason" ])
    (valid // { schema = "build-provenance/v2"; })
    "not a record"
  ];
  rejected = builtins.filter accepts invalid;
in
assert decode valid == { inherit commit; base = commit; count = 42; };
assert decode unavailable == null;
assert lib.assertMsg (rejected == [ ]) "build provenance accepted ${toString (builtins.length rejected)} invalid records";
true
