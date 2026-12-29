# Jellyfin Web – Tuner-Tags

**[English](#english)** · **[Deutsch](#deutsch)**

## English

Web interface for **[Jellyfin Tuner-Tags](https://github.com/tbreitha/jellyfin-tuner-tags)** (a custom variant of
Jellyfin 12.4). Installation, feature list and packages (`.deb`, Docker) are there:
**https://github.com/tbreitha/jellyfin-tuner-tags** · [Releases](https://github.com/tbreitha/jellyfin-tuner-tags/releases)

### Changes in this repository (branch `tuner-tags`)

This repository contains the **source code of the web interface** included in the packages of
[jellyfin-tuner-tags](https://github.com/tbreitha/jellyfin-tuner-tags/releases) (`.deb` and Docker image).
Server code, packaging and releases are there; this branch matches the latest release there.

**Live TV**
- Choose a channel list by tuner tag (remembered per device), selected list shown as a chip in the header; filters in
  channels, programmes and guide; “Tags” field in the tuner dialog, lists per user in the dashboard
- “Prefer channel images from guide data” switch in the tuner dialog
- **Multiview:** several channels at once, each tile with its own channel list, logos and current programme
- **Channel view:** 5:3 cards with transparent logos, progress bar of the current programme, up to 8 cards per row
- **Live TV player:** info bar like on a satellite receiver (logo, number, now/next, remaining time, channel list,
  clock), channel bar on the left, switching by swipe, page up/down and channel +/−, channel number entry, last channel
- Fallback channel on playback errors

**Music**
- **Playlist workshop** as a separate page (interface based on the add-on by Chello, MIT), “New playlist” and “Edit
  playlist” buttons

**General**
- Emby-style sidebar: collapsible, order by drag and drop (across devices), subtle icons
- Swipe gesture from the left edge for Android gesture navigation
- The last selected library view is remembered
- User settings fix: always load them fresh from the server and only save changed values

### Building

Normally done with the packaging script in the server repository (`packaging/tuner-tags-deb/baue-deb.sh`, with
`WEB_NEU=1`). On its own:

```sh
npm ci
npm run build:production   # result in dist/
```

### Origin and licence

Based on [jellyfin-web](https://github.com/jellyfin/jellyfin-web) 12.4 – not an official Jellyfin version.
Licence: GPL-2.0 like the original, see [LICENSE](LICENSE).

---

## Deutsch

Weboberfläche zu **[Jellyfin Tuner-Tags](https://github.com/tbreitha/jellyfin-tuner-tags)** (eigene Variante von
Jellyfin 12.4). Installation, Funktionsliste und Pakete (`.deb`, Docker) stehen dort:
**https://github.com/tbreitha/jellyfin-tuner-tags** · [Releases](https://github.com/tbreitha/jellyfin-tuner-tags/releases)

### Änderungen in diesem Repo (Zweig `tuner-tags`)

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

### Bauen

Normalerweise über das Paket-Skript im Server-Repo (`packaging/tuner-tags-deb/baue-deb.sh`, mit `WEB_NEU=1`).
Einzeln:

```sh
npm ci
npm run build:production   # Ergebnis in dist/
```

### Grundlage und Lizenz

Basiert auf [jellyfin-web](https://github.com/jellyfin/jellyfin-web) 12.4 – keine offizielle Jellyfin-Version.
Lizenz: GPL-2.0 wie das Original, siehe [LICENSE](LICENSE).
