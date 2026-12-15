/**
 * Tuner-Tags: Internetradio – Favoriten als Logo-Kacheln (Benutzerprofil auf dem Server), Suche, beliebte Sender,
 * Genres; oben die laufende Sendung mit Cover, Titel, Interpret und mitlaufenden Lyrics. Wiedergabe und Daten:
 * scripts/ttRadio.ts.
 */
import MoreVert from '@mui/icons-material/MoreVert';
import Pause from '@mui/icons-material/Pause';
import PlayArrow from '@mui/icons-material/PlayArrow';
import RadioIcon from '@mui/icons-material/Radio';
import Search from '@mui/icons-material/Search';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import Star from '@mui/icons-material/Star';
import StarBorder from '@mui/icons-material/StarBorder';
import Stop from '@mui/icons-material/Stop';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';

import Page from 'components/Page';
import {
    cleanName, details, favorites as readFavorites, GENRES, genre, getState, isFavorite, logoFor, lyricIndex, moveFavorite,
    play, RADIO_CHANGE, radioEvents, type RadioState, type RadioStation, search, skip, stop, toggle, toggleFavorite, top
} from 'scripts/ttRadio';
import { currentSettings as userSettings } from 'scripts/settings/userSettings';
import Events from 'utils/events';

const PINK = '#ec4899';

const useRadioState = () => {
    const [ s, setS ] = useState<RadioState>(getState);
    const [ favs, setFavs ] = useState<RadioStation[]>(readFavorites);
    useEffect(() => {
        const onChange = () => {
            setS(getState());
            setFavs(readFavorites());
        };
        Events.on(radioEvents, RADIO_CHANGE, onChange);
        // Favoriten kommen nach der Anmeldung asynchron vom Server
        Events.on(userSettings, 'change', onChange);
        return () => {
            Events.off(radioEvents, RADIO_CHANGE, onChange);
            Events.off(userSettings, 'change', onChange);
        };
    }, []);
    return { s, favs };
};

/** Logo/Cover: quadratisch mit eigenem Hintergrund -> randvoll, sonst auf Weiß eingepasst. */
const Logo: FC<{ url: string | null; size: number | string; selected?: boolean }> = ({ url, size, selected }) => {
    const [ square, setSquare ] = useState(true);
    const [ failed, setFailed ] = useState(false);
    useEffect(() => {
        setSquare(true);
        setFailed(false);
    }, [ url ]);
    const onError = useCallback(() => setFailed(true), []);
    const onLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
        const img = e.currentTarget;
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        setSquare(ratio > 0.85 && ratio < 1.18);
    }, []);
    return (
        <Box sx={{
            width: size, height: typeof size === 'string' ? 'auto' : size, aspectRatio: '1', borderRadius: '18%', overflow: 'hidden', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            bgcolor: square && !failed ? 'rgba(255,255,255,.08)' : '#fff',
            outline: selected ? `3px solid ${PINK}` : 'none', outlineOffset: 2
        }}>
            {url && !failed ? (
                <img
                    src={url}
                    alt=''
                    loading='lazy'
                    onError={onError}
                    onLoad={onLoad}
                    style={{ width: '100%', height: '100%', objectFit: square ? 'cover' : 'contain', padding: square ? 0 : '8%' }}
                />
            ) : <RadioIcon sx={{ color: failed ? '#6d28d9' : '#fff', fontSize: '2.4em' }} />}
        </Box>
    );
};

const StationLogo: FC<{ station: RadioStation; size: number | string; selected?: boolean }> = ({ station, size, selected }) => {
    const [ url, setUrl ] = useState<string | null>(station.logo ?? null);
    useEffect(() => {
        let active = true;
        void logoFor(station).then(u => {
            if (active) setUrl(u);
        });
        return () => {
            active = false;
        };
    }, [ station ]);
    return <Logo url={url} size={size} selected={selected} />;
};

const Lyrics: FC<{ s: RadioState }> = ({ s }) => {
    const [ now, setNow ] = useState(Date.now());
    useEffect(() => {
        const t = window.setInterval(() => setNow(Date.now()), 500);
        return () => window.clearInterval(t);
    }, []);
    const l = s.lyrics;
    if (!l) return null;
    const i = lyricIndex(l, now - s.titleAt);
    return (
        <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 2, bgcolor: 'rgba(0,0,0,.25)' }}>
            <Typography noWrap sx={{ opacity: 0.55, fontSize: '.9rem' }}>{l.lines[i - 1] ?? ''}</Typography>
            <Typography sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{i < 0 ? '♪' : l.lines[i]}</Typography>
            <Typography noWrap sx={{ opacity: 0.55, fontSize: '.9rem' }}>{l.lines[i + 1] ?? ''}</Typography>
        </Box>
    );
};

const NowPlaying: FC<{ s: RadioState }> = ({ s }) => {
    const st = s.station;
    if (!st) return null;
    const parts = s.title?.split(' - ') ?? [];
    const artist = parts.length > 1 ? parts[0] : null;
    const title = parts.length > 1 ? parts.slice(1).join(' - ') : s.title;
    const fav = isFavorite(st);
    let status = s.playing ? 'Live' : 'Angehalten';
    if (s.buffering) status = 'Verbinde …';
    const onPrev = () => skip(-1);
    const onNext = () => skip(1);
    const onFav = () => toggleFavorite(st);
    return (
        <Box sx={{
            m: { xs: 1, sm: 2 }, p: 2, borderRadius: 4, color: '#fff', position: 'relative', overflow: 'hidden',
            background: 'linear-gradient(135deg, #1e1b4b, #3b0764)'
        }}>
            {s.cover && <Box sx={{ position: 'absolute', inset: 0, backgroundImage: `url(${s.cover})`, backgroundSize: 'cover', filter: 'blur(40px)', opacity: 0.35 }} />}
            <Box sx={{ position: 'relative', display: 'flex', gap: 2, alignItems: 'center' }}>
                <Logo url={s.cover ?? s.logo} size={{ xs: 96, sm: 160 } as unknown as number} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: '1.2rem', sm: '1.6rem' } }}>{cleanName(st.name)}</Typography>
                    <Typography sx={{ fontSize: { xs: '1rem', sm: '1.3rem' } }}>
                        {s.error ?? title ?? status}
                    </Typography>
                    {artist && <Typography noWrap sx={{ opacity: 0.8 }}>{artist}</Typography>}
                    <Typography noWrap sx={{ color: '#a5b4fc', fontSize: '.85rem' }}>{details(st)}</Typography>
                    <Lyrics s={s} />
                </Box>
            </Box>
            <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1, mt: 1 }}>
                {/* eslint-disable-next-line react/jsx-no-bind */}
                <IconButton onClick={onPrev} sx={{ color: '#fff' }} title='Vorheriger Favorit'><SkipPrevious /></IconButton>
                <IconButton onClick={toggle} sx={{ bgcolor: PINK, color: '#fff', width: 56, height: 56, '&:hover': { bgcolor: '#db2777' } }} title='Play/Pause'>
                    {s.playing || s.buffering ? <Pause /> : <PlayArrow />}
                </IconButton>
                {/* eslint-disable-next-line react/jsx-no-bind */}
                <IconButton onClick={onNext} sx={{ color: '#fff' }} title='Nächster Favorit'><SkipNext /></IconButton>
                <IconButton onClick={stop} sx={{ color: '#fff' }} title='Stopp'><Stop /></IconButton>
                {/* eslint-disable-next-line react/jsx-no-bind */}
                <IconButton onClick={onFav} sx={{ color: '#facc15' }} title='Favorit'>{fav ? <Star /> : <StarBorder />}</IconButton>
            </Box>
        </Box>
    );
};

interface TileProps { station: RadioStation; selected: boolean; onMenu: (anchor: HTMLElement, station: RadioStation) => void }

const FavoriteTile: FC<TileProps> = ({ station, selected, onMenu }) => {
    const onClick = useCallback(() => play(station), [ station ]);
    const onContext = useCallback((e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault();
        onMenu(e.currentTarget, station);
    }, [ onMenu, station ]);
    const onMore = useCallback((e: React.MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        onMenu(e.currentTarget, station);
    }, [ onMenu, station ]);
    return (
        <Box sx={{ position: 'relative', cursor: 'pointer', textAlign: 'center' }} onClick={onClick} onContextMenu={onContext}>
            <StationLogo station={station} size='100%' selected={selected} />
            <Typography noWrap sx={{ mt: 0.75, fontSize: '.9rem' }}>{cleanName(station.name)}</Typography>
            <IconButton size='small' onClick={onMore}
                sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(0,0,0,.45)', color: '#fff', '&:hover': { bgcolor: 'rgba(0,0,0,.7)' } }}>
                <MoreVert fontSize='small' />
            </IconButton>
        </Box>
    );
};

const FavoriteGrid: FC<{ favs: RadioStation[]; playing?: string }> = ({ favs, playing }) => {
    const [ menu, setMenu ] = useState<{ anchor: HTMLElement; station: RadioStation } | null>(null);
    const onMenu = useCallback((anchor: HTMLElement, station: RadioStation) => setMenu({ anchor, station }), []);
    const close = useCallback(() => setMenu(null), []);
    const forward = useCallback(() => {
        if (menu) moveFavorite(menu.station.url, -1);
        setMenu(null);
    }, [ menu ]);
    const backward = useCallback(() => {
        if (menu) moveFavorite(menu.station.url, 1);
        setMenu(null);
    }, [ menu ]);
    const remove = useCallback(() => {
        if (menu) toggleFavorite(menu.station);
        setMenu(null);
    }, [ menu ]);
    if (!favs.length) {
        return (
            <Typography sx={{ p: 3, opacity: 0.8 }}>
                Noch keine Favoriten. Sender über die Suche, „Beliebt“ oder „Genres“ finden und mit dem Stern merken.
            </Typography>
        );
    }
    return (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, 1fr)', sm: 'repeat(auto-fill, minmax(120px, 1fr))' }, gap: { xs: 1.5, sm: 2 }, p: 2 }}>
            {favs.map(st => <FavoriteTile key={st.url} station={st} selected={st.url === playing} onMenu={onMenu} />)}
            <Menu open={!!menu} anchorEl={menu?.anchor} onClose={close}>
                <MenuItem onClick={forward}>Nach vorne</MenuItem>
                <MenuItem onClick={backward}>Nach hinten</MenuItem>
                <MenuItem onClick={remove}>Aus Favoriten entfernen</MenuItem>
            </Menu>
        </Box>
    );
};

const StationRow: FC<{ station: RadioStation; selected: boolean }> = ({ station, selected }) => {
    const onClick = useCallback(() => play(station), [ station ]);
    const onFav = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        toggleFavorite(station);
    }, [ station ]);
    return (
        <Box onClick={onClick} sx={{
            display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 0.75, cursor: 'pointer',
            bgcolor: selected ? 'rgba(236,72,153,.2)' : 'transparent', '&:hover': { bgcolor: 'rgba(255,255,255,.06)' }
        }}>
            <Logo url={station.logo ?? null} size={52} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontWeight: 700 }}>{cleanName(station.name)}</Typography>
                <Typography noWrap sx={{ color: '#a5b4fc', fontSize: '.85rem' }}>{details(station)}</Typography>
            </Box>
            <IconButton onClick={onFav} sx={{ color: '#facc15' }} title='Favorit'>
                {isFavorite(station) ? <Star /> : <StarBorder />}
            </IconButton>
        </Box>
    );
};

const StationList: FC<{ stations: RadioStation[]; playing?: string }> = ({ stations, playing }) => {
    if (!stations.length) return <Typography sx={{ p: 3, opacity: 0.8 }}>Keine Sender gefunden.</Typography>;
    return (
        <Box sx={{ py: 1 }}>
            {stations.map(st => <StationRow key={st.url} station={st} selected={st.url === playing} />)}
        </Box>
    );
};

const GenreTile: FC<{ name: string; tag: string; onPick: (tag: string) => void }> = ({ name, tag, onPick }) => {
    const onClick = useCallback(() => onPick(tag), [ onPick, tag ]);
    return (
        <Box onClick={onClick} sx={{
            height: 64, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, cursor: 'pointer', color: '#fff', background: 'linear-gradient(135deg, #ec4899, #6d28d9)'
        }}>{name}</Box>
    );
};

const Radio: FC = () => {
    const { s, favs } = useRadioState();
    const [ tab, setTab ] = useState(0);
    const [ text, setText ] = useState('');
    const [ results, setResults ] = useState<RadioStation[] | null>(null);
    const [ loading, setLoading ] = useState(false);
    const [ error, setError ] = useState<string | null>(null);

    const load = useCallback((block: () => Promise<RadioStation[]>) => {
        setResults(null);
        setLoading(true);
        setError(null);
        block()
            .then(setResults)
            .catch(() => {
                setError('Radio-Datenbank nicht erreichbar');
                setResults([]);
            })
            .finally(() => setLoading(false));
    }, []);

    const onTab = useCallback((_e: unknown, value: number) => {
        setTab(value);
        if (value === 1) load(top);
        if (value === 2) setResults(null);
    }, [ load ]);
    const onText = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setText(e.target.value), []);
    const onKey = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && text.trim()) {
            setTab(3);
            load(() => search(text));
        }
    }, [ load, text ]);
    const onGenre = useCallback((tag: string) => load(() => genre(tag)), [ load ]);

    return (
        <Page id='ttRadioPage' className='mainAnimatedPage libraryPage' title='Radio'>
            <Box sx={{ maxWidth: 1400, mx: 'auto', pb: 4 }}>
                <NowPlaying s={s} />
                <Box sx={{ px: 2, pt: 1 }}>
                    <TextField
                        fullWidth size='small' value={text} placeholder='Sender suchen, z. B. hr3, Antenne, SWR3'
                        onChange={onText}
                        onKeyDown={onKey}
                        slotProps={{ input: { startAdornment: <InputAdornment position='start'><Search /></InputAdornment> } }}
                    />
                </Box>
                <Tabs value={tab} onChange={onTab} variant='scrollable' sx={{ px: 1, '& .Mui-selected': { color: PINK }, '& .MuiTabs-indicator': { bgcolor: PINK } }}>
                    <Tab label='Favoriten' />
                    <Tab label='Beliebt' />
                    <Tab label='Genres' />
                    <Tab label='Suche' />
                </Tabs>
                {error && <Typography sx={{ px: 2, pt: 2, color: '#fca5a5' }}>{error}</Typography>}
                {tab === 0 && <FavoriteGrid favs={favs} playing={s.station?.url} />}
                {tab === 2 && !results && !loading && (
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 1.5, p: 2 }}>
                        {GENRES.map(([ name, tag ]) => <GenreTile key={tag} name={name} tag={tag} onPick={onGenre} />)}
                    </Box>
                )}
                {tab !== 0 && loading && <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress sx={{ color: PINK }} /></Box>}
                {tab !== 0 && !loading && results && <StationList stations={results} playing={s.station?.url} />}
            </Box>
        </Page>
    );
};

export default Radio;
