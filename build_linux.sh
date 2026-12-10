#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
#  Thea – builds the Linux package  dist/thea_<version>_amd64.deb  (+ a .tar.gz)
#  Needs: Python 3, pip, dpkg-deb.  The package uses the system VLC (installed with it).
# ─────────────────────────────────────────────────────────────
set -euo pipefail
cd "$(dirname "$0")"
VERSION=$(grep -oP 'versionName\s+"\K[^"]+' android/app/build.gradle)
echo "Thea $VERSION"

python3 -m pip install -q -r requirements_pc.txt pyinstaller
python3 -m PyInstaller --noconfirm --clean --windowed --name thea --icon www/icon.png --add-data "www:www" run_pc.py

PKG=build/deb/thea_${VERSION}_amd64
rm -rf "$PKG"
mkdir -p "$PKG/DEBIAN" "$PKG/opt/thea" "$PKG/usr/bin" "$PKG/usr/share/applications" "$PKG/usr/share/icons/hicolor/512x512/apps"
cp -a dist/thea/. "$PKG/opt/thea/"
cp www/icon.png "$PKG/usr/share/icons/hicolor/512x512/apps/thea.png"
cat > "$PKG/usr/bin/thea" <<'SH'
#!/bin/sh
exec /opt/thea/thea "$@"
SH
chmod 755 "$PKG/usr/bin/thea"
cat > "$PKG/usr/share/applications/thea.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Thea
GenericName=IPTV Player
Comment=Free IPTV player for Xtream Codes and M3U playlists
Exec=thea
Icon=thea
Terminal=false
Categories=AudioVideo;Video;Player;TV;
Keywords=IPTV;TV;M3U;Xtream;
DESK
SIZE=$(du -sk "$PKG/opt" | cut -f1)
cat > "$PKG/DEBIAN/control" <<CTRL
Package: thea
Version: $VERSION
Section: video
Priority: optional
Architecture: amd64
Depends: vlc, libxcb-cursor0
Installed-Size: $SIZE
Maintainer: Alexandros Tsapournias <noreply@github.com>
Homepage: https://github.com/alexTsapi/Free-IPTV
Description: Thea – free IPTV player
 Plays your own Xtream Codes and M3U playlists: live TV with TV guide,
 movies, series, catch-up, favourites and subtitles.
CTRL
dpkg-deb --build --root-owner-group "$PKG" "dist/thea_${VERSION}_amd64.deb"
tar -C dist -czf "dist/thea_${VERSION}_linux_x64.tar.gz" thea
ls -la dist
