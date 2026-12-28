/**
 * Tuner-Tags: Live-TV-Erweiterungen für den Video-Player (Touch, Maus und Tastatur).
 *
 * - Infoleiste wie bei einem Sat-Receiver nach jedem Senderwechsel: Logo, Nummer und Name, laufende Sendung mit
 *   Fortschritt, nächste Sendung mit Startzeit, gewählte Senderliste und Uhrzeit.
 * - Senderleiste links (halbtransparent) über den Knopf in der Steuerleiste: Logo, jetzt/danach; Tippen schaltet um.
 * - Wischen nach oben/unten über das Bild = nächster/vorheriger Sender der gewählten Liste.
 * - Knopf „Letzter Sender“ bzw. Taste 0 springt hin und her; Bild auf/ab (Kanal +/-) schaltet um;
 *   Ziffern wählen die Sendernummer.
 * - Zurück (Browser, Android-Zurück, Rücktaste) öffnet bei Live TV zuerst die Senderleiste; ein zweites Zurück
 *   verlässt den Player (wie in der Fernseher-App).
 */
import escapeHtml from 'escape-html';

import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { history } from 'RootAppRouter';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import { addTagFilter, getSelectedTagLabel } from 'scripts/liveTvChannelList';

import './ttLiveTv.scss';

const INFO_MS = 6000;
const DIGIT_MS = 2000;
const RELOAD_MS = 60000;

function uhr(date) {
    if (!date) return '';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleTimeString(globalize.getCurrentDateTimeLocale?.() || undefined, { hour: '2-digit', minute: '2-digit' });
}

function anteil(start, end) {
    if (!start || !end) return 0;
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    return Math.max(0, Math.min(1, (Date.now() - s) / Math.max(1, e - s)));
}

/** Restlaufzeit der laufenden Sendung, z. B. „noch 23 Min.“ / „noch 1 Std. 5 Min.“ */
function rest(end) {
    if (!end) return '';
    const min = Math.max(0, Math.ceil((new Date(end).getTime() - Date.now()) / 60000));
    if (min < 60) return globalize.translate('TtRemainingMin', min);
    return globalize.translate('TtRemainingHourMin', Math.floor(min / 60), min % 60);
}

function nummer(c) {
    return (c?.ChannelNumber || '').trim().replace(/^0+(?=\d)/, '');
}

export function createLiveTvExtras(view) {
    let channels = null;
    let next = {};
    let loadedAt = 0;
    let loading = null;
    let current = null; // laufender Sender (Item)
    let previousId = null;
    let digits = '';
    let digitTimer = null;
    let infoTimer = null;
    let clockTimer = null;
    let touchStart = null;

    const root = document.createElement('div');
    root.className = 'ttLiveTv';
    root.innerHTML = `
        <div class="ttInfoBar hide"></div>
        <div class="ttDigits hide"></div>
        <div class="ttPanelBackdrop hide"></div>
        <div class="ttPanel hide">
            <div class="ttPanelHead"><div class="ttPanelTitle"></div><button type="button" class="ttPanelClose" aria-label="close"><span class="material-icons close" aria-hidden="true"></span></button></div>
            <div class="ttPanelList"></div>
        </div>`;
    view.appendChild(root);
    const infoBar = root.querySelector('.ttInfoBar');
    const digitBox = root.querySelector('.ttDigits');
    const panel = root.querySelector('.ttPanel');
    const backdrop = root.querySelector('.ttPanelBackdrop');
    const list = root.querySelector('.ttPanelList');

    // Knöpfe in der Steuerleiste (nur bei Live TV sichtbar)
    const buttonRow = view.querySelector('.videoOsdBottom .buttons > div');
    const btnPanel = document.createElement('button');
    btnPanel.setAttribute('is', 'paper-icon-button-light');
    btnPanel.className = 'btnTtChannels autoSize hide paper-icon-button-light';
    btnPanel.title = globalize.translate('TtChannelPanel');
    btnPanel.innerHTML = '<span class="xlargePaperIconButton material-icons view_list" aria-hidden="true"></span>';
    const btnPrevious = document.createElement('button');
    btnPrevious.setAttribute('is', 'paper-icon-button-light');
    btnPrevious.className = 'btnTtPrevious autoSize hide paper-icon-button-light';
    btnPrevious.title = globalize.translate('TtPreviousChannel') + ' (0)';
    btnPrevious.innerHTML = '<span class="xlargePaperIconButton material-icons history" aria-hidden="true"></span>';
    if (buttonRow) {
        buttonRow.insertBefore(btnPrevious, buttonRow.firstChild);
        buttonRow.insertBefore(btnPanel, buttonRow.firstChild);
    }
    btnPanel.addEventListener('click', () => openPanel());
    btnPrevious.addEventListener('click', () => previousId && switchTo(previousId));
    backdrop.addEventListener('click', () => closePanel());
    root.querySelector('.ttPanelClose').addEventListener('click', () => closePanel());
    list.addEventListener('click', e => {
        const row = e.target.closest('.ttRow');
        if (row) {
            closePanel();
            switchTo(row.dataset.id);
        }
    });

    function apiClient() {
        return ServerConnections.getApiClient(current?.ServerId) || ServerConnections.currentApiClient();
    }

    function isLive() {
        return current?.Type === 'TvChannel';
    }

    function imageUrl(c, height) {
        const tag = c?.ImageTags?.Primary;
        return tag ? apiClient().getScaledImageUrl(c.Id, { type: 'Primary', maxHeight: height, tag }) : '';
    }

    async function load(force) {
        if (loading) return loading;
        if (!force && channels && Date.now() - loadedAt < RELOAD_MS) return channels;
        const client = apiClient();
        loading = (async () => {
            try {
                const result = await client.getLiveTvChannels(addTagFilter({
                    UserId: client.getCurrentUserId(),
                    AddCurrentProgram: true,
                    EnableImageTypes: 'Primary',
                    ImageTypeLimit: 1,
                    EnableUserData: false
                }, client));
                channels = result?.Items || [];
                loadedAt = Date.now();
                loadNext(client);
            } catch (err) {
                console.warn('[ttLiveTv] channels', err);
                channels = channels || [];
            }
            loading = null;
            return channels;
        })();
        return loading;
    }

    async function loadNext(client) {
        if (!channels?.length) return;
        const now = new Date();
        try {
            const result = await client.ajax({
                type: 'POST',
                url: client.getUrl('LiveTv/Programs'),
                data: JSON.stringify({
                    ChannelIds: channels.map(c => c.Id),
                    UserId: client.getCurrentUserId(),
                    MinStartDate: now.toISOString(),
                    MaxStartDate: new Date(now.getTime() + 3 * 3600000).toISOString(),
                    SortBy: ['StartDate'],
                    EnableImages: false,
                    EnableTotalRecordCount: false
                }),
                contentType: 'application/json',
                dataType: 'json'
            });
            const map = {};
            for (const p of result?.Items || []) {
                if (p.ChannelId && !map[p.ChannelId]) map[p.ChannelId] = p;
            }
            next = map;
            if (!infoBar.classList.contains('hide') && current) renderInfo(current.Id);
            if (!panel.classList.contains('hide')) renderPanel();
        } catch (err) {
            console.warn('[ttLiveTv] programs', err);
        }
    }

    function byId(id) {
        return channels?.find(c => c.Id === id) || null;
    }

    function switchTo(id) {
        if (!id || id === current?.Id) return;
        const client = apiClient();
        playbackManager.play({ ids: [id], serverId: client.serverId() });
    }

    function neighbour(step) {
        if (!channels?.length) { load(); return null; }
        const i = channels.findIndex(c => c.Id === current?.Id);
        if (i < 0) return channels[0].Id;
        return channels[(i + step + channels.length) % channels.length].Id;
    }

    // ---------- Infoleiste ----------

    function renderInfo(id) {
        const c = byId(id) || current;
        if (!c) return;
        const p = c.CurrentProgram;
        const n = next[c.Id];
        const logo = imageUrl(c, 120);
        infoBar.innerHTML = `
            ${logo ? `<div class="ttLogo"><img src="${logo}" alt=""></div>` : ''}
            <div class="ttMain">
                <div class="ttName">${nummer(c) ? `<span class="ttNum">${escapeHtml(nummer(c))}</span>` : ''}${escapeHtml(c.Name || '')}</div>
                ${p?.Name ? `<div class="ttNow">${uhr(p.StartDate)}–${uhr(p.EndDate)}&nbsp; ${escapeHtml(p.Name)}</div>
                <div class="ttBarRow"><div class="ttBar"><div style="width:${(anteil(p.StartDate, p.EndDate) * 100).toFixed(1)}%"></div></div><span class="ttRest">${escapeHtml(rest(p.EndDate))}</span></div>` : ''}
                ${n?.Name ? `<div class="ttNext"><span>${escapeHtml(globalize.translate('TtNextProgram'))}</span><b>${uhr(n.StartDate)}</b>${escapeHtml(n.Name)}</div>` : ''}
            </div>
            <div class="ttSide">
                <div class="ttList">${escapeHtml(getSelectedTagLabel(apiClient()))}</div>
                <div class="ttClock">${uhr(new Date())}</div>
            </div>`;
    }

    /** Infoleiste ganz unten; ist die Steuerleiste des Players sichtbar, direkt darüber. */
    function placeInfo() {
        const osd = document.querySelector('.videoOsdBottom');
        const osdVisible = osd && !osd.classList.contains('hide') && !osd.classList.contains('videoOsdBottom-hidden');
        infoBar.style.bottom = osdVisible ? `${osd.offsetHeight + 8}px` : '';
    }

    let osdObserver = null;

    function showInfo() {
        if (!current) return;
        renderInfo(current.Id);
        placeInfo();
        infoBar.classList.remove('hide');
        clearTimeout(infoTimer);
        clearInterval(clockTimer);
        clockTimer = setInterval(() => {
            const el = infoBar.querySelector('.ttClock');
            if (el) el.textContent = uhr(new Date());
        }, 1000);
        infoTimer = setTimeout(() => {
            infoBar.classList.add('hide');
            clearInterval(clockTimer);
        }, INFO_MS);
    }

    // ---------- Senderleiste ----------

    function renderPanel() {
        root.querySelector('.ttPanelTitle').textContent = getSelectedTagLabel(apiClient());
        list.innerHTML = (channels || []).map(c => {
            const p = c.CurrentProgram;
            const n = next[c.Id];
            const logo = imageUrl(c, 90);
            return `<button type="button" class="ttRow${c.Id === current?.Id ? ' ttPlaying' : ''}" data-id="${c.Id}">
                <div class="ttLogo">${logo ? `<img loading="lazy" src="${logo}" alt="">` : ''}</div>
                <div class="ttMain">
                    <div class="ttName">${nummer(c) ? `<span class="ttNum">${escapeHtml(nummer(c))}</span>` : ''}${escapeHtml(c.Name || '')}</div>
                    ${p?.Name ? `<div class="ttNow">${uhr(p.StartDate)}–${uhr(p.EndDate)}&nbsp; ${escapeHtml(p.Name)}</div>
                    <div class="ttBar"><div style="width:${(anteil(p.StartDate, p.EndDate) * 100).toFixed(1)}%"></div></div>` : ''}
                    ${n?.Name ? `<div class="ttNext"><span>${escapeHtml(globalize.translate('TtNextProgram'))}</span><b>${uhr(n.StartDate)}</b>${escapeHtml(n.Name)}</div>` : ''}
                </div>
            </button>`;
        }).join('');
    }

    async function openPanel() {
        if (!isLive()) return;
        infoBar.classList.add('hide');
        panel.classList.remove('hide');
        backdrop.classList.remove('hide');
        // Kopfzeile des Players (Zurück-Pfeil) bleibt bedienbar -> Leiste beginnt darunter;
        // ein zweites Zurück verlässt den Player
        const headerHeight = Math.max(0, ...[...document.querySelectorAll('.skinHeader')].map(h => h.offsetHeight));
        panel.style.top = `${headerHeight}px`;
        backdrop.style.top = `${headerHeight}px`;
        if (!channels) list.innerHTML = '<div class="ttLoading">…</div>';
        await load();
        renderPanel();
        const playing = list.querySelector('.ttPlaying');
        if (playing) {
            playing.scrollIntoView({ block: 'center' });
            playing.focus({ preventScroll: true });
        }
    }

    function closePanel() {
        panel.classList.add('hide');
        backdrop.classList.add('hide');
    }

    // ---------- Zifferneingabe ----------

    function showDigits() {
        if (!digits) {
            digitBox.classList.add('hide');
            return;
        }
        const hit = (channels || []).find(c => nummer(c) === digits.replace(/^0+(?=\d)/, ''));
        const logo = hit ? imageUrl(hit, 60) : '';
        digitBox.innerHTML = `<div class="ttDigitNum">${escapeHtml(digits.padEnd(Math.max(digits.length + 1, 3), '_').split('').join(' '))}</div>
            ${hit ? `<div class="ttDigitHit">${logo ? `<img src="${logo}" alt="">` : ''}<span>${escapeHtml(hit.Name || '')}</span></div>` : ''}`;
        digitBox.classList.remove('hide');
    }

    function commitDigits() {
        clearTimeout(digitTimer);
        const value = digits.replace(/^0+(?=\d)/, '');
        digits = '';
        showDigits();
        const hit = (channels || []).find(c => nummer(c) === value);
        if (hit) switchTo(hit.Id);
    }

    // ---------- Tasten und Wischen ----------

    /** Liefert true, wenn die Taste verarbeitet wurde. */
    function handleKey(e, key) {
        if (!isLive()) return false;
        const k = e.key;
        const code = e.keyCode;
        if (!panel.classList.contains('hide') && (key === 'Escape' || key === 'Back' || k === 'GoBack')) {
            closePanel();
            e.preventDefault();
            e.stopPropagation();
            return true;
        }
        const up = k === 'ChannelUp' || key === 'PageUp' || code === 166 || code === 427;
        const down = k === 'ChannelDown' || key === 'PageDown' || code === 167 || code === 428;
        if (up || down) {
            e.preventDefault();
            const id = neighbour(up ? 1 : -1);
            if (id) switchTo(id);
            return true;
        }
        let digit = -1;
        if (key.startsWith('Digit') || key.startsWith('Numpad')) {
            digit = parseInt(key.replace('Digit', '').replace('Numpad', ''), 10);
        }
        if (!isNaN(digit) && digit >= 0 && digit <= 9) {
            e.preventDefault();
            if (digit === 0 && !digits) {
                if (previousId) switchTo(previousId);
                return true;
            }
            if (digits.length >= 4) digits = '';
            digits += digit;
            load();
            showDigits();
            clearTimeout(digitTimer);
            digitTimer = setTimeout(commitDigits, DIGIT_MS);
            return true;
        }
        if (digits && key === 'Enter') {
            e.preventDefault();
            commitDigits();
            return true;
        }
        return false;
    }

    function inControls(target) {
        return !!target?.closest?.('.videoOsdBottom, .osdHeader, .ttPanel, .ttPanelBackdrop, button, input, .dialogContainer');
    }

    /** Gehört das Element zur Senderleiste (samt abgedunkeltem Bereich daneben)? */
    function isPanelTarget(target) {
        return !!target?.closest?.('.ttPanel, .ttPanelBackdrop');
    }

    function onTouchStart(e) {
        if (!isLive() || e.touches.length !== 1 || inControls(e.target)) { touchStart = null; return; }
        const t = e.touches[0];
        touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
    }

    function onTouchEnd(e) {
        const s = touchStart;
        touchStart = null;
        if (!s || !isLive()) return;
        const t = e.changedTouches?.[0];
        if (!t) return;
        const dx = t.clientX - s.x;
        const dy = t.clientY - s.y;
        if (Date.now() - s.time > 900 || Math.abs(dy) < 80 || Math.abs(dy) < 2 * Math.abs(dx)) return;
        // nach oben wischen = nächster Sender (höhere Nummer), nach unten = vorheriger
        const id = neighbour(dy < 0 ? 1 : -1);
        if (id) switchTo(id);
    }

    // ---------- Zurück abfangen ----------

    const BLOCKER_KEY = 'ttLiveTvBack';
    let exitAllowed = false;
    let unsubscribe = null;

    function router() {
        return history?._router;
    }

    function shouldBlock({ currentLocation, historyAction }) {
        return historyAction === 'POP'
            && !exitAllowed
            && isLive()
            && panel.classList.contains('hide')
            && currentLocation?.pathname === '/video';
    }

    function onRouterState(state) {
        const blocker = state.blockers?.get(BLOCKER_KEY);
        if (blocker?.state === 'blocked') {
            blocker.reset();
            openPanel();
        }
    }

    /** Player soll wirklich verlassen werden (Wiedergabe zu Ende, Vollbild beendet …). */
    function allowExit() {
        exitAllowed = true;
    }

    /**
     * Für die App „Jellyfin TT“ (Android-WebView): Die Zurück-Taste fragt zuerst hier nach, weil die WebView
     * Verlaufseinträge ohne Antippen überspringt. true = erledigt (Senderleiste geöffnet bzw. Player verlassen).
     */
    function appBack() {
        if (!isLive()) return false;
        if (panel.classList.contains('hide')) {
            openPanel();
        } else {
            allowExit();
            appRouter.back();
        }
        return true;
    }

    function attach() {
        exitAllowed = false;
        const osd = document.querySelector('.videoOsdBottom');
        if (osd && !osdObserver) {
            osdObserver = new MutationObserver(placeInfo);
            osdObserver.observe(osd, { attributes: true, attributeFilter: ['class'] });
        }
        window.ttAppBack = appBack;
        const r = router();
        if (r?.getBlocker && !unsubscribe) {
            r.getBlocker(BLOCKER_KEY, shouldBlock);
            unsubscribe = r.subscribe(onRouterState);
        }
        view.addEventListener('touchstart', onTouchStart, { passive: true });
        view.addEventListener('touchend', onTouchEnd, { passive: true });
    }

    function detach() {
        osdObserver?.disconnect();
        osdObserver = null;
        if (window.ttAppBack === appBack) delete window.ttAppBack;
        if (unsubscribe) {
            unsubscribe();
            unsubscribe = null;
            router()?.deleteBlocker(BLOCKER_KEY);
        }
        view.removeEventListener('touchstart', onTouchStart);
        view.removeEventListener('touchend', onTouchEnd);
        clearTimeout(infoTimer);
        clearTimeout(digitTimer);
        clearInterval(clockTimer);
        closePanel();
        infoBar.classList.add('hide');
        digits = '';
        showDigits();
        current = null; // beim nächsten Öffnen der Seite wieder Infoleiste zeigen
    }

    /** Aufruf bei jedem Wiedergabestart (auch Senderwechsel). */
    function onPlaybackStart(item) {
        // wird bei jeder Zustandsänderung aufgerufen -> nur bei neuem Sender reagieren
        if (item && current && item.Id === current.Id) return;
        const live = item?.Type === 'TvChannel';
        if (live && current && current.Id !== item.Id && current.Type === 'TvChannel') previousId = current.Id;
        current = item || null;
        btnPanel.classList.toggle('hide', !live);
        btnPrevious.classList.toggle('hide', !live);
        if (!live) {
            closePanel();
            infoBar.classList.add('hide');
            return;
        }
        closePanel();
        load().then(() => showInfo());
        showInfo();
    }

    return { attach, detach, allowExit, onPlaybackStart, handleKey, isPanelTarget, isPanelOpen: () => !panel.classList.contains('hide') };
}
