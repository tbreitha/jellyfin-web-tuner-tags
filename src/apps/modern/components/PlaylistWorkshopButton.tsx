/**
 * Tuner-Tags: Knopf zur Playlist-Werkstatt – „Neue Playlist“ bei Playlists und Musik,
 * „Playlist bearbeiten“ in einer geöffneten Musik-Playlist.
 */
import Edit from '@mui/icons-material/Edit';
import PlaylistAdd from '@mui/icons-material/PlaylistAdd';
import Fab from '@mui/material/Fab';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';

// Ergebnis je Element merken: ist es eine Musik-Playlist?
const audioPlaylist = new Map<string, boolean>();

const PlaylistWorkshopButton: FC = () => {
    const { user } = useApi();
    const { pathname } = useLocation();
    const [ searchParams ] = useSearchParams();
    const navigate = useNavigate();
    const id = pathname === '/details' ? searchParams.get('id') : null;
    const [ editable, setEditable ] = useState<string | null>(null);

    useEffect(() => {
        setEditable(null);
        if (!id || !user?.Id) return;
        const known = audioPlaylist.get(id);
        if (known !== undefined) {
            setEditable(known ? id : null);
            return;
        }
        let active = true;
        ServerConnections.currentApiClient()?.getItem(user.Id, id)
            .then(item => {
                const ok = item.Type === 'Playlist' && (!item.MediaType || item.MediaType === 'Audio' || item.MediaType === 'Unknown');
                audioPlaylist.set(id, ok);
                if (active) setEditable(ok ? id : null);
            })
            .catch(() => { /* kein Knopf */ });
        return () => {
            active = false;
        };
    }, [ id, user?.Id ]);

    const target = editable ? '/playlistwerkstatt?liste=' + encodeURIComponent(editable) : '/playlistwerkstatt';
    const onClick = useCallback(() => navigate(target), [ navigate, target ]);

    if (!user) return null;

    let label: string | null = null;
    if (editable) {
        label = globalize.translate('PlaylistWorkshopEdit');
    } else if (pathname === '/playlists' || pathname === '/music') {
        label = globalize.translate('PlaylistWorkshopNew');
    }
    if (!label) return null;

    return (
        <Fab
            variant='extended'
            color='primary'
            onClick={onClick}
            sx={{
                position: 'fixed',
                // links neben der Buchstabenleiste (A–Z) der Bibliotheksansichten
                right: { xs: 40, md: 52 },
                bottom: { xs: 84, md: 96 },
                zIndex: 999,
                textTransform: 'none',
                fontWeight: 600,
                background: 'linear-gradient(135deg, #aa5cc3, #00a4dc)',
                color: '#fff'
            }}
        >
            {editable ? <Edit sx={{ mr: 1 }} /> : <PlaylistAdd sx={{ mr: 1 }} />}
            {label}
        </Fab>
    );
};

export default PlaylistWorkshopButton;
