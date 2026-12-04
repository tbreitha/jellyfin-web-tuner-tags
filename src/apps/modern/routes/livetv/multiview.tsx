/**
 * Multiview: mehrere Live-TV-Sender gleichzeitig.
 * Jede Kachel bekommt eine eigene Senderliste (Tuner-Tag), weil je Liste nur ein Stream gleichzeitig geht.
 * Ton nur auf der angeklickten Kachel.
 */
import ArrowBack from '@mui/icons-material/ArrowBack';
import Fullscreen from '@mui/icons-material/Fullscreen';
import VolumeOff from '@mui/icons-material/VolumeOff';
import VolumeUp from '@mui/icons-material/VolumeUp';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import browserDeviceProfile from 'scripts/browserDeviceProfile';
import { getChannelTags } from 'scripts/liveTvChannelList';

const STORAGE_KEY = 'livetv-multiview';
const MAX_TILES = 4;

interface Program { Name?: string; EpisodeTitle?: string; StartDate?: string; EndDate?: string }
interface Channel { Id: string; Name: string; ChannelNumber?: string; ImageTags?: { Primary?: string }; CurrentProgram?: Program }

const uhrzeit = (d?: string) => (d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/** Anteil der laufenden Sendung (0..100). */
const fortschritt = (p?: Program) => {
    if (!p?.StartDate || !p.EndDate) return 0;
    const a = new Date(p.StartDate).getTime();
    const e = new Date(p.EndDate).getTime();
    return Math.max(0, Math.min(100, ((Date.now() - a) / Math.max(1, e - a)) * 100));
};

const logoUrl = (apiClient: ApiClient, c: Channel, hoehe: number) => (
    c.ImageTags?.Primary ?
        apiClient.getScaledImageUrl(c.Id, { type: 'Primary', maxHeight: hoehe * 2, tag: c.ImageTags.Primary }) :
        ''
);

/** Logo, Name und laufende Sendung - für Auswahlliste und Einblendung. */
const senderName = (c: Channel) => (c.ChannelNumber ? `${c.ChannelNumber}  ${c.Name}` : c.Name);

const sendungText = (p: Program) => {
    const folge = p.EpisodeTitle ? ' · ' + p.EpisodeTitle : '';
    return `${uhrzeit(p.StartDate)}–${uhrzeit(p.EndDate)}  ${p.Name}${folge}`;
};

const SenderZeile: FC<{ apiClient: ApiClient; channel: Channel; gross?: boolean }> = ({ apiClient, channel, gross }) => {
    const p = channel.CurrentProgram;
    const h = gross ? 40 : 30;
    const url = logoUrl(apiClient, channel, h);
    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, width: '100%' }}>
            <Box sx={{ width: h * 5 / 3, height: h, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {url ? <img src={url} alt='' style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 4 }} /> : null}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontSize: gross ? '1rem' : '.9rem', fontWeight: 600 }}>
                    {senderName(channel)}
                </Typography>
                {p?.Name && (
                    <>
                        <Typography noWrap sx={{ fontSize: '.8rem', color: 'text.secondary' }}>
                            {sendungText(p)}
                        </Typography>
                        <Box sx={{ mt: 0.4, height: 3, borderRadius: 2, bgcolor: 'rgba(255,255,255,.15)', overflow: 'hidden' }}>
                            <Box sx={{ width: `${fortschritt(p)}%`, height: '100%', bgcolor: 'primary.main' }} />
                        </Box>
                    </>
                )}
            </Box>
        </Box>
    );
};
interface TileChoice { tag: string; channelId: string }

type ApiClient = NonNullable<ReturnType<typeof ServerConnections.currentApiClient>>;

const stopClick = (e: React.MouseEvent) => e.stopPropagation();

function loadChoices(): TileChoice[] {
    try {
        const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(v) ? v : [];
    } catch {
        return [];
    }
}

function saveChoices(choices: TileChoice[]) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
    } catch {
        // egal
    }
}

/** Ein Stream in einer Kachel: PlaybackInfo (HLS) öffnen, mit hls.js abspielen, beim Schließen freigeben. */
const Tile: FC<{
    apiClient: ApiClient;
    tags: string[];
    usedTags: string[];
    choice: TileChoice;
    active: boolean;
    onChoice: (c: TileChoice) => void;
    onActivate: () => void;
}> = ({ apiClient, tags, usedTags, choice, active, onChoice, onActivate }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const [ channels, setChannels ] = useState<Channel[]>([]);
    const [ status, setStatus ] = useState('');
    const [ einblenden, setEinblenden ] = useState(true);

    // Sender der gewählten Liste
    useEffect(() => {
        if (!choice.tag) {
            setChannels([]);
            return;
        }
        let aktiv = true;
        const laden = () => apiClient.getJSON(apiClient.getUrl('LiveTv/Channels', {
            userId: apiClient.getCurrentUserId(),
            tags: choice.tag,
            enableImages: true,
            imageTypeLimit: 1,
            enableImageTypes: 'Primary',
            enableUserData: false,
            addCurrentProgram: true
        })).then((r: { Items?: Channel[] }) => { if (aktiv) setChannels(r.Items || []); })
            .catch(() => { if (aktiv) setChannels([]); });
        void laden();
        // EPG aktuell halten
        const timer = window.setInterval(laden, 60000);
        return () => {
            aktiv = false;
            window.clearInterval(timer);
        };
    }, [ apiClient, choice.tag ]);

    // Einblendung nach Senderwechsel ein paar Sekunden zeigen, danach nur beim Überfahren mit der Maus
    useEffect(() => {
        setEinblenden(true);
        const t = window.setTimeout(() => setEinblenden(false), 6000);
        return () => window.clearTimeout(t);
    }, [ choice.channelId ]);

    const aktuell = channels.find(c => c.Id === choice.channelId);

    // Stream starten / beenden
    useEffect(() => {
        const video = videoRef.current;
        if (!video || !choice.channelId) return;

        let cancelled = false;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let hls: any = null;
        let playSessionId = '';
        let liveStreamId = '';

        const start = async () => {
            setStatus(globalize.translate('MultiviewLoading'));
            const profile = await browserDeviceProfile({});
            const info = await apiClient.ajax({
                type: 'POST',
                url: apiClient.getUrl(`Items/${choice.channelId}/PlaybackInfo`),
                data: JSON.stringify({
                    UserId: apiClient.getCurrentUserId(),
                    IsPlayback: true,
                    AutoOpenLiveStream: true,
                    EnableDirectPlay: false,
                    EnableDirectStream: false,
                    AllowVideoStreamCopy: true,
                    AllowAudioStreamCopy: true,
                    DeviceProfile: profile
                }),
                contentType: 'application/json',
                dataType: 'json'
            });
            playSessionId = info.PlaySessionId || '';
            const source = info.MediaSources?.[0];
            liveStreamId = source?.LiveStreamId || '';
            if (cancelled) return;
            if (!source?.TranscodingUrl) throw new Error('no stream');

            const url = apiClient.getUrl(source.TranscodingUrl);
            const { default: Hls } = await import('hls.js/dist/hls.js');
            if (cancelled) return;
            if (Hls.isSupported()) {
                hls = new Hls({ manifestLoadingTimeOut: 20000, lowLatencyMode: false });
                hls.loadSource(url);
                hls.attachMedia(video);
                hls.on(Hls.Events.ERROR, (_e: unknown, data: { fatal?: boolean }) => {
                    if (data?.fatal) setStatus(globalize.translate('MultiviewError'));
                });
            } else {
                video.src = url;
            }
            video.play().catch(() => { /* Autoplay: startet nach Klick */ });
            setStatus('');
        };

        start().catch(() => setStatus(globalize.translate('MultiviewError')));

        return () => {
            cancelled = true;
            if (hls) hls.destroy();
            video.removeAttribute('src');
            video.load();
            if (playSessionId) {
                apiClient.ajax({
                    type: 'DELETE',
                    url: apiClient.getUrl('Videos/ActiveEncodings', { deviceId: apiClient.deviceId(), playSessionId })
                }).catch(() => { /* egal */ });
            }
            if (liveStreamId) {
                apiClient.ajax({
                    type: 'POST',
                    url: apiClient.getUrl('LiveStreams/Close', { liveStreamId })
                }).catch(() => { /* egal */ });
            }
        };
    }, [ apiClient, choice.channelId ]);

    useEffect(() => {
        if (videoRef.current) videoRef.current.muted = !active;
    }, [ active ]);

    const renderSender = useCallback((id: unknown) => {
        const c = channels.find(x => x.Id === id);
        return c ? senderName(c) : '';
    }, [ channels ]);

    const onTagChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        onChoice({ tag: e.target.value, channelId: '' });
    }, [ onChoice ]);

    const onChannelChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        onChoice({ tag: choice.tag, channelId: e.target.value });
    }, [ onChoice, choice.tag ]);

    const onFullscreen = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        boxRef.current?.requestFullscreen?.().catch(() => { /* nicht möglich */ });
    }, []);

    const onToggleSound = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        onActivate();
    }, [ onActivate ]);

    return (
        <Box
            ref={boxRef}
            onClick={onActivate}
            onDoubleClick={onFullscreen}
            sx={{
                position: 'relative', display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
                bgcolor: 'black', borderRadius: 2, overflow: 'hidden',
                outline: active ? '3px solid' : '1px solid', outlineColor: active ? 'primary.main' : 'divider'
            }}
        >
            <Box sx={{ display: 'flex', gap: 1, p: 1, alignItems: 'center', bgcolor: 'rgba(0,0,0,.55)' }}>
                <TextField
                    select size='small' value={choice.tag} onChange={onTagChange}
                    label={globalize.translate('HeaderLiveTvChannelLists')} sx={{ minWidth: 110 }}
                    onClick={stopClick}
                >
                    {tags.map(t => (
                        <MenuItem key={t} value={t} disabled={t !== choice.tag && usedTags.includes(t)}>{t}</MenuItem>
                    ))}
                </TextField>
                <TextField
                    select size='small' value={channels.some(c => c.Id === choice.channelId) ? choice.channelId : ''} onChange={onChannelChange}
                    label={globalize.translate('Channels')} sx={{ flex: 1, minWidth: 0 }} disabled={!choice.tag}
                    onClick={stopClick}
                    slotProps={{
                        select: {
                            renderValue: renderSender,
                            MenuProps: { slotProps: { paper: { sx: { maxHeight: '70vh', minWidth: 380 } } } }
                        }
                    }}
                >
                    {channels.map(c => (
                        <MenuItem key={c.Id} value={c.Id} sx={{ py: 0.75 }}>
                            <SenderZeile apiClient={apiClient} channel={c} />
                        </MenuItem>
                    ))}
                </TextField>
                <IconButton onClick={onToggleSound} title={globalize.translate('MultiviewSound')}>
                    {active ? <VolumeUp /> : <VolumeOff />}
                </IconButton>
                <IconButton onClick={onFullscreen} title={globalize.translate('Fullscreen')}>
                    <Fullscreen />
                </IconButton>
            </Box>
            <Box sx={{ position: 'relative', flex: 1, minHeight: 0, '&:hover .multiviewInfo': { opacity: 1 } }}>
                {/* Live-TV ohne Untertitelspur */}
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <video
                    ref={videoRef}
                    muted={!active}
                    playsInline
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
                {aktuell && !status && (
                    <Box
                        className='multiviewInfo'
                        sx={{
                            position: 'absolute', left: 0, right: 0, bottom: 0, p: 1.25,
                            background: 'linear-gradient(transparent, rgba(0,0,0,.85))',
                            opacity: einblenden ? 1 : 0, transition: 'opacity .4s', pointerEvents: 'none'
                        }}
                    >
                        <SenderZeile apiClient={apiClient} channel={aktuell} gross />
                    </Box>
                )}
                {(status || !choice.channelId) && (
                    <Typography sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'grey.400' }}>
                        {status || globalize.translate(choice.tag ? 'MultiviewChooseChannel' : 'MultiviewChooseList')}
                    </Typography>
                )}
            </Box>
        </Box>
    );
};

const Multiview: FC = () => {
    const navigate = useNavigate();
    const apiClient = ServerConnections.currentApiClient();
    const [ tags, setTags ] = useState<string[] | null>(null);
    const [ choices, setChoices ] = useState<TileChoice[]>([]);
    const [ active, setActive ] = useState(0);

    useEffect(() => {
        getChannelTags(apiClient).then(t => {
            const n = Math.min(MAX_TILES, Math.max(1, t.length));
            const saved = loadChoices();
            const list: TileChoice[] = [];
            for (let i = 0; i < n; i++) {
                const s = saved[i];
                // gespeicherte Liste nur, wenn es sie noch gibt und keine andere Kachel sie hat
                const tag = s && t.includes(s.tag) && !list.some(c => c.tag === s.tag) ? s.tag : (t.find(x => !list.some(c => c.tag === x)) || '');
                // Sender nicht übernehmen: Multiview startet immer ohne Stream (Wunsch: jedes Mal selbst wählen)
                list.push({ tag, channelId: '' });
            }
            setTags(t);
            setChoices(list);
        }).catch(() => setTags([]));
    }, [ apiClient ]);

    const setChoice = useCallback((i: number, c: TileChoice) => {
        setChoices(prev => {
            const next = prev.map((x, j) => (j === i ? c : x));
            saveChoices(next);
            return next;
        });
    }, []);

    const onBack = useCallback(() => navigate('/livetv?collectionType=livetv'), [ navigate ]);

    const cols = choices.length > 1 ? 2 : 1;
    const rows = choices.length > 2 ? 2 : 1;

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1250, bgcolor: '#05070c', display: 'flex', flexDirection: 'column', p: 1, gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <IconButton onClick={onBack} title={globalize.translate('ButtonBack')}><ArrowBack /></IconButton>
                <Typography variant='h6'>{globalize.translate('Multiview')}</Typography>
                {tags && tags.length < 2 && (
                    <Typography sx={{ color: 'warning.main', ml: 2 }}>{globalize.translate('MultiviewOneList')}</Typography>
                )}
            </Box>
            {apiClient && tags && (
                <Box sx={{ flex: 1, minHeight: 0, display: 'grid', gap: 1, gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
                    {choices.map((c, i) => (
                        <Tile
                            // eslint-disable-next-line react/no-array-index-key
                            key={i}
                            apiClient={apiClient}
                            tags={tags}
                            usedTags={choices.map(x => x.tag)}
                            choice={c}
                            active={active === i}
                            // eslint-disable-next-line react/jsx-no-bind
                            onChoice={x => setChoice(i, x)}
                            // eslint-disable-next-line react/jsx-no-bind
                            onActivate={() => setActive(i)}
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
};

export default Multiview;
