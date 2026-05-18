{
  description = "Mobile Remote — local web-based PC remote control";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachDefaultSystem (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
      in {
        devShells.default = pkgs.mkShell {
          nativeBuildInputs = with pkgs; [
            nodejs_22
            python3        # required by node-gyp for native module compilation
            gcc
            gnumake
            pkg-config
          ];

          buildInputs = with pkgs; [
            # nut.js native bindings (Linux X11 path)
            libX11
            libXtst  # XTest extension — synthetic input on X11
            libpng
            libjpeg        # used by nut.js screen capture

            # Wayland input injection (compositor-agnostic via uinput)
            ydotool

            # Optional: CLI QR code renderer for terminal pairing display
            qrencode
          ];

          shellHook = ''
            echo "mobile-remote dev shell"
            echo "node $(node --version)  npm $(npm --version)"

            # nut.js needs pkg-config to find X11 at build time
            export PKG_CONFIG_PATH="${pkgs.libX11}/lib/pkgconfig:${pkgs.libXtst}/lib/pkgconfig:$PKG_CONFIG_PATH"
            export LD_LIBRARY_PATH="${
              pkgs.lib.makeLibraryPath [
                pkgs.libX11
                pkgs.libXtst
                pkgs.libXi
                pkgs.libXext
                pkgs.libxcb
                pkgs.libpng
                pkgs.libjpeg
                pkgs.stdenv.cc.cc
                pkgs.zlib
              ]
            }:$LD_LIBRARY_PATH"
          '';
        };
      });
}
