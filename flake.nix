{
  description = "Quiet Depths browser submarine game";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  inputs.core-math-wasm.url = "github:pmarreck/core_math_wasm/f9f1b3a6c72b053cfe2ead698417a7559bdd5126";
  inputs.performance-profile.url = "github:pmarreck/performance_profiling/ecf713b81a74a51f76719bf9debc44fe23a0b331";
  # The Elm compiler: the elm-compiler fork, upstream's 0.19.4 beta with its fixes (solver crashes
  # reported as type errors, the extensible-record unification that ran out of memory on this
  # game, recursive functions generated again, robust build caches, parameterized function aliases
  # in annotations that crashed the type checker, an import of a type and of an alias to it taken
  # as ambiguous). It reports 0.19.4.
  inputs.elm-compiler.url = "github:pmarreck/elm-compiler/6da8e0e1e528584a528f1a143fadfb4a6a601c61";
  outputs = { self, nixpkgs, core-math-wasm, performance-profile, elm-compiler }: let
    systems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
    each = nixpkgs.lib.genAttrs systems;
    releaseVersion = (builtins.fromJSON (builtins.readFile ./package.json)).version;
    elmConfig = builtins.fromJSON (builtins.readFile ./elm.json);
    elmHashes = {
      "elm/browser" = "0nagb9ajacxbbg985r4k9h0jadqpp0gp84nm94kcgbr5sf8i9x13";
      "elm/core" = "19w0iisdd66ywjayyga4kv2p1v9rxzqjaxhckp8ni6n8i0fb2dvf";
      "elm/html" = "1n3gpzmpqqdsldys4ipgyl1zacn0kbpc3g4v3hdpiyfjlgh8bf3k";
      "elm/json" = "0kjwrz195z84kwywaxhhlnpl3p251qlbm5iz6byd6jky2crmyqyh";
      "elm/time" = "0vch7i86vn0x8b850w1p69vplll1bnbkp8s383z7pinyg94cm2z1";
      "elm/url" = "0av8x5syid40sgpl5vd7pry2rq0q4pga28b4yykn9gd9v12rs3l4";
      "elm/virtual-dom" = "0q1v5gi4g336bzz1lgwpn5b1639lrn63d8y6k6pimcyismp2i1yg";
    };
    elmDependencyVersions = elmConfig.dependencies.direct // elmConfig.dependencies.indirect;
    elmDependencies = builtins.mapAttrs (name: version: {
      inherit version;
      sha256 = elmHashes.${name};
    }) elmDependencyVersions;
    installElmLicenses = nixpkgs.lib.concatStringsSep "\n" (nixpkgs.lib.mapAttrsToList (name: version: ''
      install -D "$ELM_HOME/${elmConfig.elm-version}/packages/${name}/${version}/LICENSE" "$out/licenses/${name}.txt"
    '') elmDependencyVersions);
  in {
    packages = each (system: let
      pkgs = nixpkgs.legacyPackages.${system};
      elm = elm-compiler.packages.${system}.elm;
      elmRegistry = import ./nix/elm-registry.nix { inherit elm-compiler system; };
      elmInputs = pkgs.elmPackages.fetchElmDeps {
        elmPackages = elmDependencies;
        elmVersion = elmConfig.elm-version;
        registryDat = elmRegistry elmDependencyVersions;
      };
      # elm-format and elm-review over every Elm module, offline. The site
      # build names this derivation in its check phase, so ./test runs it.
      elmChecks = pkgs.stdenvNoCC.mkDerivation {
        name = "quiet-depths-elm-checks";
        src = pkgs.lib.fileset.toSource {
          root = ./.;
          fileset = pkgs.lib.fileset.unions [ ./elm.json ./elm ./review/elm.json ./review/src ./scripts/check-numeric-review.mjs ];
        };
        nativeBuildInputs = [ elm pkgs.elmPackages.elm-format pkgs.elmPackages.elm-review pkgs.nodejs ];
        buildPhase = import ./nix/elm-home.nix {
          inherit pkgs elm;
          registry = elmRegistry;
          projects = [
            { elmJson = ./elm.json; sources = elmDependencies; }
            { elmJson = ./review/elm.json; sources = import ./review/elm-srcs.nix; }
          ];
        } + ''
          export HOME="$TMPDIR"
          elm-format --validate elm review/src
          # Compiling every program builds the game's dependencies, whose
          # docs elm-review reads offline, and type-checks every module.
          elm make $(grep -rl --include='*.elm' '^main :' elm) --output=/dev/null
          elm-review --offline --compiler "$(command -v elm)"
          node scripts/check-numeric-review.mjs "$TMPDIR"
        '';
        installPhase = "touch $out";
      };
      patrolCatalog = pkgs.runCommand "quiet-depths-patrol-catalog.js" {
        nativeBuildInputs = [ elm pkgs.nodejs ];
      } ''
        ${elmInputs}
        mkdir elm
        cp ${./elm.json} elm.json
        cp ${./elm/PatrolMission.elm} elm/PatrolMission.elm
        cp ${./elm/PatrolCriteria.elm} elm/PatrolCriteria.elm
        cp ${./elm/ExportPatrolMissions.elm} elm/ExportPatrolMissions.elm
        elm make elm/ExportPatrolMissions.elm --optimize --output=export-missions.js
        node ${./scripts/export-patrol-missions.mjs} export-missions.js > "$out"
      '';
      pageCatalog = pkgs.runCommand "quiet-depths-page-catalog.js" {
        nativeBuildInputs = [ elm pkgs.nodejs ];
      } ''
        ${elmInputs}
        cp ${./elm.json} elm.json
        cp -R ${./elm} elm
        elm make elm/ExportPageCatalog.elm --optimize --output=export-page-catalog.js
        node ${./scripts/export-page-catalog.mjs} export-page-catalog.js > "$out"
      '';
      profilingHarness = pkgs.runCommand "quiet-depths-profiling-harness" {
        nativeBuildInputs = [ elm ];
      } ''
        ${elmInputs}
        cp ${./elm.json} elm.json
        cp -R ${./elm} elm
        mkdir -p "$out"
        elm make elm/SimHarness.elm --optimize --output="$out/SimHarness.js"
        elm make elm/ToastHarness.elm --optimize --output="$out/ToastHarness.js"
      '';
      coreMathPackage = core-math-wasm.lib.mkBatch {
        inherit system;
        preset = "3d-essentials";
        directArithmetic = "stacks";
      };
      acorn = pkgs.runCommand "acorn-8.19.0.mjs" { } ''
        tar -xOf ${pkgs.fetchurl {
          url = "https://registry.npmjs.org/acorn/-/acorn-8.19.0.tgz";
          hash = "sha256-xvrSH/ofK6IDOL8d3h3pEcIJPBqvezrxfEd2Yb07+q8=";
        }} package/dist/acorn.mjs > "$out"
      '';
      build = {
        firstParentBase ? null,
        baseCommitCount ? null,
        mutationTests ? null,
        tooling ? false,
        missionCatalog ? patrolCatalog,
        browserCatalog ? pageCatalog,
      }: let
        hasRevision = self ? rev && firstParentBase != null && baseCommitCount != null;
        testEnvironment = ''
          export HOME="$TMPDIR/test-home" XDG_RUNTIME_DIR="$TMPDIR/test-runtime"
          export XDG_CONFIG_HOME="$HOME/config" XDG_DATA_HOME="$HOME/data"
          export XDG_CACHE_HOME="$HOME/cache" XDG_STATE_HOME="$HOME/state"
          export QUIET_DEPTHS_COMPILED_ELM="$TMPDIR/test-elm"
        '';
        buildProvenance = {
          inherit releaseVersion firstParentBase baseCommitCount;
          status = if hasRevision then "verified" else if self ? dirtyRev then "dirty" else "unavailable";
          commit = self.rev or null;
          revision = if hasRevision then "r${toString baseCommitCount}-${builtins.substring 0 6 self.rev}" else null;
        };
      in assert mutationTests == null || (!tooling && mutationTests != [ ]); pkgs.stdenvNoCC.mkDerivation {
        pname = if tooling then "quiet-depths-tools" else if mutationTests == null then "quiet-depths" else "quiet-depths-mutation";
        version = releaseVersion;
        src = self;
        strictDeps = true;
        nativeBuildInputs = [ pkgs.nodejs elm ];
        QD_ACORN = acorn;
        preBuild = elmInputs;
        buildPhase = ''
          runHook preBuild
          diff -u src/mission-catalog.js ${missionCatalog} || {
            echo "Refresh src/mission-catalog.js from nix build .#patrol-catalog" >&2
            exit 1
          }
          diff -u src/page-catalog.js ${browserCatalog} || {
            echo "Refresh src/page-catalog.js from nix build .#page-catalog" >&2
            exit 1
          }
          typedSources=$(find . -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.mts' -o -name '*.cts' \) -print)
          if [ -n "$typedSources" ]; then
            printf 'TypeScript sources are no longer part of the build.\n%s\n' "$typedSources" >&2
            exit 1
          fi
          node scripts/elm-port-contracts.mjs --check
          elm make elm/MissionPicker.elm elm/SonarTabs.elm elm/EngineTelegraph.elm elm/HelmCompass.elm elm/HelmPropulsion.elm elm/HelmAxis.elm elm/Soundings.elm elm/BoatCondition.elm elm/DroneBay.elm elm/StationNav.elm elm/StationStrip.elm elm/HelmCaption.elm elm/CaptainsLog.elm elm/MissionBlock.elm elm/OperationCard.elm elm/FooterStatus.elm elm/ResourcePanel.elm elm/TorpedoControl.elm elm/GunControl.elm elm/ContactsPanel.elm elm/ViewHeader.elm elm/ViewHints.elm elm/TimeControls.elm elm/RedBeacon.elm elm/StatusTicker.elm elm/PressureWarning.elm elm/Toast.elm elm/LossLayer.elm elm/MobileVitals.elm elm/MobileHelm.elm elm/MobileFooter.elm elm/MobileBoatActions.elm elm/PatrolReport.elm elm/WatchStrip.elm elm/PeriscopeTools.elm elm/SonarTools.elm elm/RovTools.elm elm/GunTools.elm elm/ChartTools.elm elm/OrderSheet.elm elm/SettingsPanel.elm elm/SoundToggle.elm elm/SeedEntry.elm elm/CaptainEntry.elm elm/CurrentPatrol.elm elm/TransferPrompt.elm elm/OrbitTools.elm elm/ReconPanel.elm elm/PhotoGallery.elm elm/PhotoDialog.elm elm/StatusLines.elm elm/PingButton.elm elm/EndMission.elm elm/DeviceProfile.elm --optimize --output=mission-picker.js
          node scripts/check-elm-port-surface.mjs mission-picker.js
          node scripts/build-sim-worker.mjs sim-worker.js
          node scripts/build-render-math.mjs src/render-math-elm.js "$TMPDIR/render-math.stock.js" "$TMPDIR/render-math-core.js"
          runHook postBuild
        '';
        doCheck = !tooling;
        nativeCheckInputs = [ pkgs.gitMinimal ];
        checkPhase = ''
          runHook preCheck
          patchShebangs --build build test run
          (
            ${testEnvironment}
            mkdir -p -m 700 "$HOME" "$XDG_RUNTIME_DIR"
            echo "Elm formatting and review passed: ${elmChecks}"
            # Each Elm program the tests run, compiled once here (the worker's raw output is the
            # build's own), so parallel test processes never queue behind a lock to compile.
            mkdir -p "$TMPDIR/test-elm"
            ln -s ${profilingHarness}/SimHarness.js "$TMPDIR/test-elm/SimHarness.js"
            ln -s ${profilingHarness}/ToastHarness.js "$TMPDIR/test-elm/ToastHarness.js"
            cp sim-worker.stock.js "$TMPDIR/test-elm/SimWorker.js"
            node scripts/check-number-types.mjs "$TMPDIR"
            ${pkgs.lib.optionalString (mutationTests != null) ''
              node --test --test-reporter=spec --test-reporter-destination=stdout \
                --test-reporter=./scripts/mutation-reporter.mjs --test-reporter-destination=stdout \
                ${pkgs.lib.escapeShellArgs mutationTests}
            ''}
          )
          runHook postCheck
        '';
        installPhase = if tooling then ''
          runHook preInstall
          mkdir -p "$out/compiled-elm"
          cp -R src scripts tests vendor "$out/"
          ln -s ../vendor "$out/src/vendor"
          cp package.json mission-picker.js sim-worker.js sim-worker.stock.js "$out/"
          ln -s ${profilingHarness}/SimHarness.js "$out/compiled-elm/SimHarness.js"
          cp sim-worker.stock.js "$out/compiled-elm/SimWorker.js"
          ln -s ${profilingHarness}/ToastHarness.js "$out/compiled-elm/ToastHarness.js"
          runHook postInstall
        '' else ''
          runHook preInstall
          node scripts/build.mjs "$out" ${nixpkgs.lib.escapeShellArg (builtins.toJSON buildProvenance)}
          install -m 0644 LICENSE "$out/LICENSE"
          cp mission-picker.js "$out/mission-picker.js"
          ${installElmLicenses}
          node scripts/package-core-math.mjs "$out" ${coreMathPackage} sim-worker.stock.js "$TMPDIR/render-math-core.js"
          node scripts/build-offline.mjs "$out" worker/service-worker.js
          runHook postInstall
        '';
        doInstallCheck = !tooling && mutationTests == null;
        # The browser checks play the built site in headless Chromium (scripts/browser-checks.mjs).
        # nixpkgs has Chromium only for Linux; elsewhere the build says they did not run.
        installCheckPhase = ''
          runHook preInstallCheck
          node tests/site-artifact.mjs "$out"
          # Both suites read the same completed build. Only Chromium
          # needs the installed site. Each has a private home and runtime.
          checkPatrols() (
            ${testEnvironment}
            node --test tests/*.test.mjs
          )
          checkBrowser() (
            ${if pkgs.stdenv.hostPlatform.isLinux then ''
              export HOME="$TMPDIR/browser-home" FONTCONFIG_FILE=${pkgs.makeFontsConf { fontDirectories = [ pkgs.dejavu_fonts ]; }}
              export XDG_RUNTIME_DIR="$TMPDIR/browser-runtime"
              export XDG_CONFIG_HOME="$HOME/config" XDG_DATA_HOME="$HOME/data"
              export XDG_CACHE_HOME="$HOME/cache" XDG_STATE_HOME="$HOME/state"
              mkdir -p -m 700 "$HOME" "$XDG_RUNTIME_DIR"
              BROWSER_CHECK_LOGS="$TMPDIR/browser-logs" CHROMIUM=${pkgs.chromium}/bin/chromium node scripts/browser-checks.mjs "$out"
            '' else ''
              echo "Browser checks: NOT RUN on ${system}, which has no Chromium in nixpkgs; run node scripts/browser-checks.mjs SITE_DIR on Linux."
            ''}
          )
          source nix/site-checks.bash
          runSiteChecks
          runHook postInstallCheck
        '';
      };
    in {
      default = pkgs.lib.makeOverridable build { };
      patrol-catalog = patrolCatalog;
      page-catalog = pageCatalog;
      profiling-harness = profilingHarness;
      tooling = build { tooling = true; };
      elm-checks = elmChecks;
      # The user service runs a reviewed snapshot, never a script from the
      # incoming checkout. GitHub and CI credentials stay outside the build.
      pages-publisher = let
        publisher = pkgs.lib.fileset.toSource {
          root = ./.;
          fileset = pkgs.lib.fileset.unions [
            ./nix/pages-release.nix ./scripts/publish-pages.mjs
            ./scripts/pages-publisher.mjs ./scripts/stamp-pages.mjs
            ./scripts/site-revision.mjs
          ];
        };
      in pkgs.writeShellScriptBin "quiet-depths-pages" ''
        exec ${pkgs.nodejs}/bin/node ${publisher}/scripts/publish-pages.mjs "$@"
      '';
    });
    # Keep these lazy so ordinary flake checks can evaluate without the
    # experimental feature. Only the two generated catalogs float.
    legacyPackages = each (system: let
      ordinary = self.packages.${system};
      floating = catalog: catalog.overrideAttrs {
        __contentAddressed = true;
        outputHashMode = "recursive";
        outputHashAlgo = "sha256";
      };
      missionCatalog = floating ordinary.patrol-catalog;
      browserCatalog = floating ordinary.page-catalog;
    in {
      patrol-catalog-ca = missionCatalog;
      page-catalog-ca = browserCatalog;
      site-ca = ordinary.default.override { inherit missionCatalog browserCatalog; };
    });
    checks = each (system: { site = self.packages.${system}.default; elm = self.packages.${system}.elm-checks; });
    devShells = each (system: let pkgs = nixpkgs.legacyPackages.${system}; in {
      default = pkgs.mkShell { packages = [ pkgs.nodejs elm-compiler.packages.${system}.elm pkgs.elmPackages.elm-format pkgs.elmPackages.elm-review pkgs.elm2nix ]; };
      profiling = pkgs.mkShell { packages = [ pkgs.nodejs performance-profile.packages.${system}.default ]; };
    });
  };
}
