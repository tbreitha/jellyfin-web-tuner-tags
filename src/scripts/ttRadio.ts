/**
 * Tuner-Tags: Internetradio in der Weboberfläche.
 *
 * Senderdatenbank radio-browser.info (direkt aus dem Browser), Favoriten im Benutzerprofil auf dem Server
 * (userSettings, gelten auf allen Geräten mit diesem Benutzer). Abspielen im Browser über ein <audio>-Element,
 * das beim Seitenwechsel weiterläuft; http-Streams auf einer https-Seite und der laufende Titel (ICY) kommen über
 * den Server (TtRadio/Stream, TtRadio/NowPlaying), TuneIn-Logos über TtRadio/Logo. Cover: iTunes-Suche, Lyrics:
 * lrclib.net. In der Android-App (Watchify) spielt der native Player (Benachrichtigung, Widget, Bluetooth-Tasten).
 */
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { currentSettings as userSettings } from 'scripts/settings/userSettings';
import Events from 'utils/events';

export interface RadioStation {
    uuid: string
    name: string
    url: string
    logo?: string | null
    tags: string[]
    country?: string | null
    codec?: string | null
    bitrate: number
    homepage?: string | null
}

export interface RadioLyrics { lines: string[]; times: number[] | null; durationMs: number }

export interface RadioState {
    station: RadioStation | null
    logo: string | null
    title: string | null
    titleAt: number
    cover: string | null
    lyrics: RadioLyrics | null
    playing: boolean
    buffering: boolean
    error: string | null
}

export const FAVORITES_SETTING = 'tt-radio-favorites';
export const RADIO_CHANGE = 'change';

export const GENRES: [string, string][] = [
    [ 'Pop', 'pop' ], [ 'Rock', 'rock' ], [ 'Nachrichten', 'news' ], [ 'Schlager', 'schlager' ], [ 'Charts & Hits', 'hits' ],
    [ '80er', '80s' ], [ '90er', '90s' ], [ 'Oldies', 'oldies' ], [ 'Dance & Electro', 'dance' ], [ 'Hip-Hop', 'hip hop' ],
    [ 'Jazz', 'jazz' ], [ 'Klassik', 'classical' ], [ 'Chillout & Lounge', 'chillout' ], [ 'Metal', 'metal' ],
    [ 'Country', 'country' ], [ 'Kinder', 'kinder' ], [ 'Sport', 'sport' ], [ 'Comedy', 'comedy' ]
];

const SERVERS = [ 'de1', 'de2', 'fi1', 'at1' ].map(s => `https://${s}.api.radio-browser.info`);
let server = 0;

const COUNTRIES: Record<string, string> = {
    'Germany': 'Deutschland', 'Austria': 'Österreich', 'Switzerland': 'Schweiz', 'The Netherlands': 'Niederlande',
    'The United States Of America': 'USA', 'The United Kingdom Of Great Britain And Northern Ireland': 'UK',
    'France': 'Frankreich', 'Italy': 'Italien', 'Spain': 'Spanien', 'Turkey': 'Türkei', 'Türkiye': 'Türkei'
};

const BRACKETS = /[([][^)\]]{0,40}[)\]]/g;
const TECH = /mp3|aac|ogg|kbps|kbit|high|low|hq|lq|stream|\dk\b|\d k\b/i;
const REGIONAL = / vom (hr|sr|swr|br|ndr|wdr|mdr|rbb)\b/i;

/** „YOU FM (mp3/high)“ -> „YOU FM“, „DLF | MP3 128k“ -> „DLF“, „Dasding vom hr“ -> „Dasding“. */
export const cleanName = (name: string) => {
    let n = name.replace(BRACKETS, part => (TECH.test(part) ? '' : part));
    const pipe = n.indexOf('|');
    if (pipe > 0 && TECH.test(n.slice(pipe))) n = n.slice(0, pipe);
    const dash = n.toLowerCase().search(/ - (mp3|aac)\b/);
    if (dash > 0) n = n.slice(0, dash);
    const regional = n.search(REGIONAL);
    if (regional > 0) n = n.slice(0, regional);
    return n.trim() || name.trim();
};

export const details = (s: RadioStation) => {
    const quality = [ s.codec && s.codec !== 'UNKNOWN' ? s.codec : null, s.bitrate > 0 ? `${s.bitrate} kbit/s` : null ].filter(Boolean).join(' ');
    return [ ...s.tags.slice(0, 3).map(t => t.charAt(0).toUpperCase() + t.slice(1)), s.country, quality ].filter(Boolean).join(' · ');
};

// ---------- Senderdatenbank ----------

/* eslint-disable @typescript-eslint/naming-convention -- Feldnamen der radio-browser.info-API */
interface DbStation {
    stationuuid: string
    name: string
    url: string
    url_resolved: string
    favicon: string
    tags: string
    country: string
    codec: string
    bitrate: number
    homepage: string
    lastcheckok: number
}
/* eslint-enable @typescript-eslint/naming-convention */

const query = async (path: string): Promise<RadioStation[]> => {
    let lastError: unknown;
    for (let attempt = 0; attempt < SERVERS.length; attempt++) {
        try {
            const res = await fetch(SERVERS[(server + attempt) % SERVERS.length] + path);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const list = await res.json() as DbStation[];
            // funktionierenden Spiegel für künftige Anfragen merken
            server = (server + attempt) % SERVERS.length;
            const seen = new Set<string>();
            return list.flatMap(o => {
                const url = (o.url_resolved || o.url || '').trim();
                if (!url || !o.name?.trim() || seen.has(url) || o.lastcheckok === 0) return [];
                seen.add(url);
                return [ {
                    uuid: o.stationuuid,
                    name: cleanName(o.name.trim()),
                    url,
                    logo: o.favicon?.startsWith('http') ? o.favicon.trim() : null,
                    tags: [ ...new Set((o.tags || '').split(',').map(t => t.trim()).filter(t => t && t.length < 24)) ],
                    country: o.country ? (COUNTRIES[o.country.trim()] ?? o.country.trim()) : null,
                    codec: o.codec?.trim().toUpperCase() || null,
                    bitrate: o.bitrate || 0,
                    homepage: o.homepage?.startsWith('http') ? o.homepage.trim() : null
                } ];
            });
        } catch (e) {
            // nächster Spiegel
            lastError = e;
        }
    }
    throw lastError instanceof Error ? lastError : new Error('Radio-Datenbank nicht erreichbar');
};

const enc = encodeURIComponent;
export const search = (text: string) => query(`/json/stations/search?name=${enc(text.trim())}&hidebroken=true&order=clickcount&reverse=true&limit=150`);
export const top = () => query('/json/stations/search?countrycode=DE&hidebroken=true&order=clickcount&reverse=true&limit=150');
export const genre = async (tag: string) => {
    const de = await query(`/json/stations/search?tag=${enc(tag)}&countrycode=DE&hidebroken=true&order=clickcount&reverse=true&limit=80`);
    if (de.length >= 40) return de;
    const all = await query(`/json/stations/search?tag=${enc(tag)}&hidebroken=true&order=clickcount&reverse=true&limit=150`);
    const urls = new Set(de.map(s => s.url));
    return [ ...de, ...all.filter(s => !urls.has(s.url)) ];
};

// ---------- Favoriten (Benutzerprofil auf dem Server) ----------

export const favorites = (): RadioStation[] => {
    try {
        const list = JSON.parse(userSettings.get(FAVORITES_SETTING) || '[]');
        return Array.isArray(list) ? list.filter(s => s && typeof s.url === 'string') : [];
    } catch {
        return [];
    }
};

const saveFavorites = (list: RadioStation[]) => {
    userSettings.set(FAVORITES_SETTING, JSON.stringify(list));
    Events.trigger(radioEvents, RADIO_CHANGE);
};

export const isFavorite = (s: RadioStation) => favorites().some(f => f.url === s.url);

export const toggleFavorite = (s: RadioStation) => {
    const list = favorites();
    saveFavorites(list.some(f => f.url === s.url) ? list.filter(f => f.url !== s.url) : [ ...list, s ]);
};

export const moveFavorite = (url: string, step: number) => {
    const list = favorites();
    const i = list.findIndex(f => f.url === url);
    const j = i + step;
    if (i < 0 || j < 0 || j >= list.length) return;
    list.splice(j, 0, list.splice(i, 1)[0]);
    saveFavorites(list);
};

// ---------- Logos ----------

const logoCache = new Map<string, Promise<string | null>>();

/** Quadratisches Logo von TuneIn (über den Server), sonst das aus der Datenbank. */
export const logoFor = (s: RadioStation): Promise<string | null> => {
    let p = logoCache.get(s.url);
    if (!p) {
        const apiClient = ServerConnections.currentApiClient();
        p = apiClient ?
            apiClient.getJSON(apiClient.getUrl('TtRadio/Logo', { name: s.name }))
                .then((r: { url?: string | null }) => r?.url || s.logo || null)
                .catch(() => s.logo || null) :
            Promise.resolve(s.logo || null);
        logoCache.set(s.url, p);
    }
    return p;
};

// ---------- Cover und Lyrics ----------

const coverCache = new Map<string, string | null>();
export const coverFor = async (title: string): Promise<string | null> => {
    const key = title.trim().toLowerCase();
    if (key.length < 4 || !key.includes(' - ')) return null;
    if (coverCache.has(key)) return coverCache.get(key) ?? null;
    let url: string | null = null;
    try {
        const res = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=1&term=${enc(title.trim())}`);
        const json = await res.json() as { results?: { artworkUrl100?: string }[] };
        url = json.results?.[0]?.artworkUrl100?.replace('100x100bb', '600x600bb') ?? null;
    } catch { /* kein Cover */ }
    coverCache.set(key, url);
    return url;
};

const LRC = /^\[(\d{1,3}):(\d{1,2}(?:\.\d{1,3})?)\] ?(.*)$/;
export const lyricsFor = async (title: string): Promise<RadioLyrics | null> => {
    const parts = title.split(' - ');
    if (parts.length < 2) return null;
    const artist = parts[0].trim();
    const track = parts.slice(1).join(' - ').trim();
    try {
        const res = await fetch(`https://lrclib.net/api/search?artist_name=${enc(artist)}&track_name=${enc(track)}`);
        const items = (await res.json() as { instrumental?: boolean; syncedLyrics?: string; plainLyrics?: string; duration?: number }[])
            .filter(i => !i.instrumental);
        const best = items.find(i => i.syncedLyrics) ?? items.find(i => i.plainLyrics);
        if (!best) return null;
        const durationMs = (best.duration ?? 0) * 1000;
        if (best.syncedLyrics) {
            const rows = best.syncedLyrics.split('\n').flatMap(l => {
                const m = LRC.exec(l.trim());
                return m && m[3].trim() ? [ [ Number(m[1]) * 60000 + Number(m[2]) * 1000, m[3].trim() ] as [number, string] ] : [];
            });
            if (rows.length) return { lines: rows.map(r => r[1]), times: rows.map(r => r[0]), durationMs };
        }
        const lines = (best.plainLyrics ?? '').split('\n').map(l => l.trim()).filter(Boolean);
        return lines.length ? { lines, times: null, durationMs } : null;
    } catch {
        return null;
    }
};

/** Aktuelle Zeile der Lyrics zur Zeit [elapsed] (ms seit Titelwechsel). */
export const lyricIndex = (l: RadioLyrics, elapsed: number) => {
    if (l.times) {
        let i = -1;
        l.times.forEach((t, k) => {
            if (t <= elapsed) i = k;
        });
        return i;
    }
    const total = l.durationMs > 30000 ? l.durationMs : l.lines.length * 4000;
    return Math.min(l.lines.length - 1, Math.floor((elapsed * l.lines.length) / total));
};

// ---------- Wiedergabe ----------

interface NativeRadio {
    ttRadioPlay?: (json: string) => void
    ttRadioToggle?: () => void
    ttRadioStop?: () => void
    ttRadioState?: () => string
}
const native = (): NativeRadio | null => {
    const n = (window as unknown as { NativeInterface?: NativeRadio }).NativeInterface;
    return n?.ttRadioPlay ? n : null;
};

export const radioEvents = {};
let state: RadioState = { station: null, logo: null, title: null, titleAt: 0, cover: null, lyrics: null, playing: false, buffering: false, error: null };
export const getState = () => state;

const setState = (patch: Partial<RadioState>) => {
    state = { ...state, ...patch };
    Events.trigger(radioEvents, RADIO_CHANGE);
    updateMediaSession();
};

let audio: HTMLAudioElement | null = null;
let titleTimer: number | undefined;
let nativeTimer: number | undefined;
let pausedAt = 0;

const streamUrl = (url: string) => {
    const apiClient = ServerConnections.currentApiClient();
    if (window.location.protocol === 'https:' && url.startsWith('http:') && apiClient) {
        return apiClient.getUrl('TtRadio/Stream', { url, ApiKey: apiClient.accessToken() });
    }
    return url;
};

const newTitle = (title: string | null) => {
    if (title === state.title) return;
    setState({ title, titleAt: Date.now(), cover: null, lyrics: null });
    if (!title) return;
    void coverFor(title).then(cover => {
        if (state.title === title) setState({ cover });
    });
    void lyricsFor(title).then(lyrics => {
        if (state.title === title) setState({ lyrics });
    });
};

const pollTitle = () => {
    window.clearInterval(titleTimer);
    const check = () => {
        const s = state.station;
        const apiClient = ServerConnections.currentApiClient();
        if (!s || !apiClient || !state.playing) return;
        apiClient.getJSON(apiClient.getUrl('TtRadio/NowPlaying', { url: s.url }))
            .then((r: { title?: string | null }) => {
                if (state.station?.url !== s.url) return;
                const t = r?.title && r.title.toLowerCase() !== s.name.toLowerCase() ? r.title : null;
                newTitle(t);
            })
            .catch(() => { /* Titel bleibt */ });
    };
    check();
    titleTimer = window.setInterval(check, 15000);
};

/** Android-App: Zustand des nativen Players übernehmen (Titel, Cover, Lyrics kommen von dort bzw. hier). */
const pollNative = () => {
    window.clearInterval(nativeTimer);
    nativeTimer = window.setInterval(() => {
        const n = native();
        if (!n?.ttRadioState) return;
        try {
            const s = JSON.parse(n.ttRadioState()) as { url?: string; title?: string | null; playing?: boolean; buffering?: boolean; logo?: string | null; cover?: string | null };
            if (!s.url) {
                if (state.playing || state.buffering) setState({ playing: false, buffering: false });
                return;
            }
            if (state.station?.url !== s.url) {
                const st = favorites().find(f => f.url === s.url) ?? state.station;
                if (st) setState({ station: st });
            }
            setState({ playing: !!s.playing, buffering: !!s.buffering, logo: s.logo ?? state.logo });
            newTitle(s.title ?? null);
        } catch { /* nächster Versuch */ }
    }, 1500);
};

const ensureAudio = () => {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'none';
    audio.addEventListener('playing', () => {
        setState({ playing: true, buffering: false, error: null });
        pollTitle();
    });
    audio.addEventListener('pause', () => setState({ playing: false }));
    audio.addEventListener('waiting', () => setState({ buffering: true }));
    audio.addEventListener('error', () => setState({ playing: false, buffering: false, error: 'Sender gerade nicht erreichbar' }));
    return audio;
};

export const play = (s: RadioStation) => {
    setState({ station: s, logo: s.logo ?? null, title: null, cover: null, lyrics: null, buffering: true, playing: false, error: null });
    void logoFor(s).then(logo => {
        if (state.station?.url === s.url && logo) setState({ logo });
    });
    void fetch(`${SERVERS[server % SERVERS.length]}/json/url/${s.uuid}`).catch(() => { /* Zähler egal */ });
    const n = native();
    if (n?.ttRadioPlay) {
        n.ttRadioPlay(JSON.stringify(s));
        pollNative();
        return;
    }
    const a = ensureAudio();
    a.src = streamUrl(s.url);
    pausedAt = 0;
    a.play().catch(() => setState({ buffering: false, error: 'Abspielen nicht möglich' }));
};

export const toggle = () => {
    const n = native();
    if (n?.ttRadioToggle) {
        n.ttRadioToggle();
        return;
    }
    const a = audio;
    if (!a || !state.station) return;
    if (!a.paused) {
        a.pause();
        pausedAt = Date.now();
        return;
    }
    // nach mehr als 5 s Pause wieder live
    if (pausedAt && Date.now() - pausedAt > 5000) a.src = streamUrl(state.station.url);
    pausedAt = 0;
    a.play().catch(() => { /* Fehler meldet das Element */ });
};

export const stop = () => {
    native()?.ttRadioStop?.();
    if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
    }
    window.clearInterval(titleTimer);
    setState({ playing: false, buffering: false, title: null, cover: null, lyrics: null });
};

/** Nächster/vorheriger Favorit. */
export const skip = (step: number) => {
    const list = favorites();
    if (!list.length) return;
    const i = list.findIndex(f => f.url === state.station?.url);
    let next = (i + step + list.length) % list.length;
    if (i < 0) next = step > 0 ? 0 : list.length - 1;
    play(list[next]);
};

/** Medientasten von Betriebssystem/Browser (Tastatur, Kopfhörer, Sperrbildschirm). */
/* eslint-disable compat/compat -- nur genutzt, wenn der Browser es kann ('mediaSession' in navigator) */
const updateMediaSession = () => {
    if (native() || !('mediaSession' in navigator) || !state.station) return;
    const parts = state.title?.split(' - ') ?? [];
    const title = parts.length > 1 ? parts.slice(1).join(' - ') : state.title;
    const art = state.cover ?? state.logo;
    navigator.mediaSession.metadata = new MediaMetadata({
        title: title ?? cleanName(state.station.name),
        artist: parts.length > 1 ? parts[0] : 'Radio',
        album: cleanName(state.station.name),
        artwork: art ? [ { src: art, sizes: '512x512' } ] : []
    });
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
};
/* eslint-enable compat/compat */
