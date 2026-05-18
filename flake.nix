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
          version = "0.1.0";

          src = pkgs.lib.cleanSourceWith {
            src = ./.;
            # Exclude build artefacts and local state from the Nix store path
            filter = name: type:
              let base = builtins.baseNameOf name;
              in !(builtins.elem base [ "node_modules" "release" ".git" "dist" ]);
          };

          npmDepsHash = "sha256-SaJTmcUsVKpk84eqeWh4Fxd90ttC41nVgFDFoBhWPp4=";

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

          # Let pkg-config find X11 headers for @nut-tree-fork/nut-js compilation,
          # and skip downloading the Electron binary (not needed for headless nix run).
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

            # Wrapper sets LD_LIBRARY_PATH so the compiled nut.js .node file finds
            # its system libraries, and ensures ydotool is on PATH for Wayland.
            makeWrapper ${pkgs.nodejs_22}/bin/node $out/bin/proxi \
              --add-flags "$out/lib/proxi/server/index.js" \
              --add-flags "--no-gui" \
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
