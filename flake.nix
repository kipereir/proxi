{
  description = "Proxi — local web-based PC remote control";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};

        # Shared native libraries required by @nut-tree-fork/nut-js
        nutLibs = with pkgs; [
          libX11
          libXtst
          libXi
          libXext
          libxcb
          libpng
          libjpeg
          stdenv.cc.cc
          zlib
        ];

        proxi = pkgs.buildNpmPackage {
          pname = "proxi";
          version = "1.1.0";

          src = pkgs.lib.cleanSourceWith {
            src = ./.;
            # Exclude build artefacts and local state from the Nix store path
            filter = name: type:
              let base = builtins.baseNameOf name;
              in !(builtins.elem base [ "node_modules" "release" ".git" "dist" ]);
          };

          npmDepsHash = "sha256-ylwdNJfcz6Cx7Ikf4Su2bVPJnQsZgNG8moPZya0rzJ8=";

          nativeBuildInputs = with pkgs; [
            python3
            gcc
            gnumake
            pkg-config
            makeWrapper
          ];

          buildInputs = with pkgs; [
            libX11
            libXtst
            libpng
            libjpeg
          ];

          # Let pkg-config find X11 headers for @nut-tree-fork/nut-js compilation.
          # Skip downloading the npm-bundled Electron binary at install time — we use
          # pkgs.electron from nixpkgs at runtime instead.
          env = {
            PKG_CONFIG_PATH = "${pkgs.libX11}/lib/pkgconfig:${pkgs.libXtst}/lib/pkgconfig";
            ELECTRON_SKIP_BINARY_DOWNLOAD = "1";
          };

          # buildNpmPackage calls `npm run build` by default (npmBuildScript = "build"),
          # which runs the Vite build and produces dist/.
          npmBuildScript = "build";

          installPhase = ''
            runHook preInstall

            mkdir -p $out/lib/proxi
            cp -r server dist package.json node_modules $out/lib/proxi/

            # Use the nixpkgs Electron binary so the QR window opens by default.
            # Pass --no-gui to suppress the window (headless mode).
            # LD_LIBRARY_PATH lets the compiled nut.js .node file find system libs.
            makeWrapper ${pkgs.electron}/bin/electron $out/bin/proxi \
              --add-flags "$out/lib/proxi/server/electron.cjs" \
              --set NODE_ENV production \
              --prefix LD_LIBRARY_PATH : "${pkgs.lib.makeLibraryPath nutLibs}" \
              --prefix PATH : "${pkgs.lib.makeBinPath [ pkgs.ydotool ]}"

            runHook postInstall
          '';
        };

      in {
        packages.default = proxi;

        apps.default = {
          type = "app";
          program = "${proxi}/bin/proxi";
        };

        devShells.default = pkgs.mkShell {
          nativeBuildInputs = with pkgs; [
            nodejs_22
            python3        # required by node-gyp for native module compilation
            gcc
            gnumake
            pkg-config
          ];

          buildInputs = with pkgs; [
            ydotool
            qrencode
          ] ++ nutLibs;

          shellHook = ''
            echo "proxi dev shell"
            echo "node $(node --version)  npm $(npm --version)"

            export PKG_CONFIG_PATH="${pkgs.libX11}/lib/pkgconfig:${pkgs.libXtst}/lib/pkgconfig:$PKG_CONFIG_PATH"
            export LD_LIBRARY_PATH="${pkgs.lib.makeLibraryPath nutLibs}:$LD_LIBRARY_PATH"
          '';
        };
      });
}
