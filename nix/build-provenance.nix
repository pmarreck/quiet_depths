# The exact artifact's stamp, from a build-provenance/v1 record (the schema Mechatron Prime's
# collector writes; scripts/exact-artifact writes the same for Pages and ./build). The collector
# establishes Git history and binds its export to the source; this pure check binds the record to
# the source Nix actually evaluates and admits only a primary tip that is its own base. It returns
# null for an unavailable record, the stamp's values for a valid one, and throws otherwise.
# Only the values returned here reach a derivation, re-serialized by builtins.toJSON, so the
# record's byte layout (key order, spacing) never changes a derivation.
{ record, sourceNarHash }:
let
  check = condition: message: if condition then true else throw "quiet_depths build provenance: ${message}";
  commitHash = value: builtins.isString value && builtins.match "[0-9a-f]{40}" value != null;
  narHash = value: builtins.isString value && builtins.match "sha256-[A-Za-z0-9+/]{43}=" value != null;
  availableFields = [ "available" "dirty" "primary_base" "primary_count" "primary_ref" "primary_tip" "revision" "schema" "source_commit" "source_nar_hash" ];
  unavailableFields = [ "available" "reason" "schema" ];
in
assert check (narHash sourceNarHash) "the evaluated source's NAR hash is required";
assert check (builtins.isAttrs record && (record.schema or null) == "build-provenance/v1" && builtins.isBool (record.available or null)) "unsupported record schema or availability";
assert check (builtins.attrNames record == (if record.available then availableFields else unavailableFields)) "missing or unknown record fields";
if !record.available then
  assert check (builtins.isString record.reason && builtins.match "[a-z0-9][a-z0-9-]*" record.reason != null) "an unavailable record names its reason";
  null
else
  assert check (commitHash record.source_commit) "source_commit must be 40 lowercase hex digits";
  assert check (record.primary_ref == "refs/heads/yolo") "only refs/heads/yolo is primary";
  assert check (record.primary_tip == record.source_commit && record.primary_base == record.source_commit) "the exact artifact is only for a primary tip that is its own base";
  assert check (builtins.isInt record.primary_count && record.primary_count > 0) "primary_count must be a positive integer";
  assert check (record.dirty == false) "a dirty record cannot stamp the exact artifact";
  assert check (narHash record.source_nar_hash && record.source_nar_hash == sourceNarHash) "the record describes a different source";
  assert check (record.revision == "r${toString record.primary_count}-${builtins.substring 0 6 record.source_commit}") "revision disagrees with the count and commit";
  { commit = record.source_commit; base = record.primary_base; count = record.primary_count; }
