# Jellyfin Web – Tuner-Tags

Weboberfläche zu **[Jellyfin Tuner-Tags](https://github.com/tbreitha/jellyfin-tuner-tags)** (eigene Variante von
Jellyfin 12.4). Installation, Funktionsliste und Pakete (`.deb`, Docker) stehen dort:
**https://github.com/tbreitha/jellyfin-tuner-tags** · [Releases](https://github.com/tbreitha/jellyfin-tuner-tags/releases)

## Änderungen in diesem Repo (Zweig `tuner-tags`)

Dieses Repo enthält den **Quellcode der Weboberfläche**, die in den Paketen von
[jellyfin-tuner-tags](https://github.com/tbreitha/jellyfin-tuner-tags/releases) (`.deb` und Docker-Image) steckt.
Server-Code, Paketbau und Releases liegen dort; Stand dieses Zweigs = neuestes Release dort.

**Live TV**
- Senderliste nach Tuner-Tags wählen (pro Gerät gemerkt), gewählte Liste als Chip in der Kopfzeile; Filter in
  Kanälen, Programmen und Guide; Feld „Tags“ im Tuner-Dialog, Listen pro Benutzer im Dashboard
- Schalter „Senderlogos aus den EPG-Daten bevorzugen“ im Tuner-Dialog
- **Multiview:** mehrere Sender gleichzeitig, je Kachel eigene Senderliste, Logos und laufende Sendung
- **Kanalansicht:** 5:3-Karten mit transparenten Logos, Fortschrittsbalken der laufenden Sendung, bis zu 8 Karten pro Reihe
- **Live-TV-Player:** Infoleiste wie beim Sat-Receiver (Logo, Nummer, jetzt/danach, Restlaufzeit, Senderliste, Uhr),
  Senderleiste links, Umschalten per Wischen, Bild auf/ab und Kanal +/−, Zifferneingabe, letzter Sender
- Ausweichsender bei Wiedergabefehler

**Musik**
- **Playlist-Werkstatt** als eigene Seite (Oberfläche nach dem Add-on von Chello, MIT), Knöpfe „Neue Playlist“ und
  „Playlist bearbeiten“

**Allgemein**
- Seitenleiste im Emby-Stil: ein-/ausklappbar, Reihenfolge per Drag & Drop (geräteübergreifend), dezente Symbole
- Wischgeste vom linken Rand für Android-Gestensteuerung
- Zuletzt gewählte Bibliotheksansicht wird gemerkt
- Fix Benutzereinstellungen: immer frisch vom Server laden und nur geänderte Werte speichern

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
