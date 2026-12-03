import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import AutoStoriesRounded from '@mui/icons-material/AutoStoriesRounded';
import CollectionsBookmarkRounded from '@mui/icons-material/CollectionsBookmarkRounded';
import DashboardRounded from '@mui/icons-material/DashboardRounded';
import FavoriteRounded from '@mui/icons-material/FavoriteRounded';
import FolderRounded from '@mui/icons-material/FolderRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import LibraryMusicRounded from '@mui/icons-material/LibraryMusicRounded';
import LinkRounded from '@mui/icons-material/LinkRounded';
import LiveTvRounded from '@mui/icons-material/LiveTvRounded';
import MovieRounded from '@mui/icons-material/MovieRounded';
import OndemandVideoRounded from '@mui/icons-material/OndemandVideoRounded';
import PhotoLibraryRounded from '@mui/icons-material/PhotoLibraryRounded';
import QueueMusicRounded from '@mui/icons-material/QueueMusicRounded';
import SmartDisplayRounded from '@mui/icons-material/SmartDisplayRounded';
import TheatersRounded from '@mui/icons-material/TheatersRounded';
import TvRounded from '@mui/icons-material/TvRounded';
import VideoLibraryRounded from '@mui/icons-material/VideoLibraryRounded';
import Box from '@mui/material/Box';
import Icon from '@mui/material/Icon';
import React, { type FC } from 'react';

/** Kind of a sidebar entry - decides symbol and color. */
export type SidebarKind = CollectionType | 'mixed' | 'home' | 'favorites' | 'dashboard' | 'link' | 'folder';

interface Look {
    icon: React.ReactNode
    /** two gradient colors */
    colors: [string, string]
}

const LOOKS: Record<string, Look> = {
    home: { icon: <HomeRounded />, colors: ['#64748b', '#334155'] },
    favorites: { icon: <FavoriteRounded />, colors: ['#fb7185', '#e11d48'] },
    dashboard: { icon: <DashboardRounded />, colors: ['#94a3b8', '#475569'] },
    link: { icon: <LinkRounded />, colors: ['#94a3b8', '#475569'] },
    folder: { icon: <FolderRounded />, colors: ['#a3a3a3', '#525252'] },
    [CollectionType.Movies]: { icon: <MovieRounded />, colors: ['#fb923c', '#ea580c'] },
    [CollectionType.Tvshows]: { icon: <TvRounded />, colors: ['#38bdf8', '#2563eb'] },
    [CollectionType.Livetv]: { icon: <LiveTvRounded />, colors: ['#f87171', '#dc2626'] },
    [CollectionType.Music]: { icon: <LibraryMusicRounded />, colors: ['#c084fc', '#7c3aed'] },
    [CollectionType.Musicvideos]: { icon: <QueueMusicRounded />, colors: ['#e879f9', '#a21caf'] },
    [CollectionType.Homevideos]: { icon: <PhotoLibraryRounded />, colors: ['#f472b6', '#db2777'] },
    [CollectionType.Photos]: { icon: <PhotoLibraryRounded />, colors: ['#f472b6', '#db2777'] },
    [CollectionType.Books]: { icon: <AutoStoriesRounded />, colors: ['#fbbf24', '#d97706'] },
    [CollectionType.Boxsets]: { icon: <CollectionsBookmarkRounded />, colors: ['#2dd4bf', '#0d9488'] },
    [CollectionType.Playlists]: { icon: <VideoLibraryRounded />, colors: ['#a3e635', '#65a30d'] },
    [CollectionType.Trailers]: { icon: <TheatersRounded />, colors: ['#facc15', '#ca8a04'] },
    mixed: { icon: <OndemandVideoRounded />, colors: ['#818cf8', '#4f46e5'] },
    other: { icon: <SmartDisplayRounded />, colors: ['#818cf8', '#4f46e5'] }
};

interface SidebarIconProps {
    kind?: SidebarKind | null
    /** material icon name for custom links */
    materialIcon?: string | null
    size?: number
}

/** Rounded, colored symbol tile for the sidebar. */
const SidebarIcon: FC<SidebarIconProps> = ({ kind, materialIcon, size = 34 }) => {
    const look = LOOKS[kind ?? 'mixed'] ?? LOOKS.other;
    return (
        <Box
            className='sidebarIcon'
            sx={{
                width: size,
                height: size,
                flexShrink: 0,
                borderRadius: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                background: `linear-gradient(135deg, ${look.colors[0]}, ${look.colors[1]})`,
                boxShadow: `0 4px 12px ${look.colors[1]}55, inset 0 1px 0 rgba(255,255,255,.25)`,
                '& .MuiSvgIcon-root, & .MuiIcon-root': { fontSize: size * 0.6 }
            }}
        >
            {materialIcon ? <Icon>{materialIcon}</Icon> : look.icon}
        </Box>
    );
};

export default SidebarIcon;
