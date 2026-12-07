/**
 * Tuner-Tags: Playlist-Werkstatt – schnell Musik-Playlists bauen (Suche beim Tippen, ganze Alben/Künstler,
 * Sortieren per Ziehen, Import) und automatische Playlists nach Regeln.
 * Die Oberfläche liefert der Server unter /TtPlaylistWorkshop/ aus (nach dem Add-on von Chello, MIT); sie läuft hier
 * im Vollbild über Jellyfin und bekommt die Anmeldung des Benutzers per postMessage.
 * ?liste=<id> öffnet gleich eine vorhandene Playlist.
 */
import Box from '@mui/material/Box';
import React, { type FC, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

interface WorkshopMessage { werkstatt?: boolean; typ?: string }

const PlaylistWorkshop: FC = () => {
    const navigate = useNavigate();
    const [ searchParams ] = useSearchParams();
    const frame = useRef<HTMLIFrameElement>(null);
    const apiClient = ServerConnections.currentApiClient();
    const list = searchParams.get('liste');

    const src = useMemo(() => {
        if (!apiClient) return '';
        const url = new URL(apiClient.getUrl('TtPlaylistWorkshop/'), window.location.href);
        url.searchParams.set('eingebettet', '1');
        if (list) url.searchParams.set('liste', list);
        return url.toString();
    }, [ apiClient, list ]);

    useEffect(() => {
        if (!src) return;
        const origin = new URL(src).origin;
        const onMessage = (e: MessageEvent<WorkshopMessage>) => {
            const target = frame.current?.contentWindow;
            if (!e.data?.werkstatt || e.origin !== origin || !target || e.source !== target) return;
            if (e.data.typ === 'bereit' && apiClient) {
                // Anmeldung nur an die Werkstatt-Adresse geben
                target.postMessage({ werkstatt: true, typ: 'token', token: apiClient.accessToken() }, origin);
            } else if (e.data.typ === 'schliessen') {
                if (window.history.length > 1) {
                    navigate(-1);
                } else {
                    navigate('/home');
                }
            }
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [ apiClient, navigate, src ]);

    return (
        <Box sx={{ position: 'fixed', inset: 0, zIndex: 1250, bgcolor: '#0d111c' }}>
            {src ? (
                <iframe
                    ref={frame}
                    src={src}
                    title={globalize.translate('PlaylistWorkshop')}
                    allow='clipboard-write'
                    style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
                />
            ) : null}
        </Box>
    );
};

export default PlaylistWorkshop;
