# Jellyfin Web – Tuner-Tags

Weboberfläche zu **[Jellyfin Tuner-Tags](https://github.com/tbreitha/jellyfin-tuner-tags)** (eigene Variante von
Jellyfin 12.4). Installation, Funktionsliste und Pakete (`.deb`, Docker) stehen dort:
**https://github.com/tbreitha/jellyfin-tuner-tags** · [Releases](https://github.com/tbreitha/jellyfin-tuner-tags/releases)

## Änderungen in diesem Repo (Zweig `tuner-tags`)

- Live TV: Senderliste nach Tuner-Tags wählen (wird gemerkt, Umschalter unten rechts), Filter in Sendungen, Guide, Kanälen
- Tuner-Dialog: Feld „Tags“ und Schalter „Senderlogos aus den EPG-Daten bevorzugen“
- Seitenleiste im Emby-Stil: ein-/ausklappbar, Reihenfolge per Drag & Drop, dezente Symbole, ohne Startseite-Eintrag
- Wischgeste für das Menü mit Android-Gestensteuerung
- Zuletzt gewählte Bibliotheksansicht wird gemerkt; Benutzereinstellungen gehen zwischen Geräten nicht mehr verloren
- Fortschrittsbalken der laufenden Sendung auf Kanal-Kacheln

## Bauen

Normalerweise über das Paket-Skript im Server-Repo (`packaging/tuner-tags-deb/baue-deb.sh`, mit `WEB_NEU=1`).
Einzeln:

```sh
npm ci
npm run build:production   # Ergebnis in dist/
```

## Grundlage und Lizenz

Basiert auf [jellyfin-web](https://github.com/jellyfin/jellyfin-web) 12.4 – keine offizielle Jellyfin-Version.
Lizenz: GPL-2.0 wie das Original, siehe [LICENSE](LICENSE).
