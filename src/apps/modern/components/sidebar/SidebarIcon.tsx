import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined';
import CollectionsBookmarkOutlined from '@mui/icons-material/CollectionsBookmarkOutlined';
import FavoriteBorderOutlined from '@mui/icons-material/FavoriteBorderOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import GridViewOutlined from '@mui/icons-material/GridViewOutlined';
import PlaylistAddOutlined from '@mui/icons-material/PlaylistAddOutlined';
import PlaylistPlayOutlined from '@mui/icons-material/PlaylistPlayOutlined';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import LibraryMusicOutlined from '@mui/icons-material/LibraryMusicOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import LiveTvOutlined from '@mui/icons-material/LiveTvOutlined';
import MovieOutlined from '@mui/icons-material/MovieOutlined';
import OndemandVideoOutlined from '@mui/icons-material/OndemandVideoOutlined';
import PhotoLibraryOutlined from '@mui/icons-material/PhotoLibraryOutlined';
import QueueMusicOutlined from '@mui/icons-material/QueueMusicOutlined';
import RadioOutlined from '@mui/icons-material/RadioOutlined';
import TheatersOutlined from '@mui/icons-material/TheatersOutlined';
import TvOutlined from '@mui/icons-material/TvOutlined';
import VideoLibraryOutlined from '@mui/icons-material/VideoLibraryOutlined';
import Icon from '@mui/material/Icon';
import React, { type FC } from 'react';

/** Kind of a sidebar entry - decides the symbol. */
export type SidebarKind = CollectionType | 'mixed' | 'home' | 'favorites' | 'dashboard' | 'link' | 'folder' | 'multiview' | 'channellist' | 'playlistworkshop' | 'radio';

const ICONS: Record<string, React.ReactElement> = {
    home: <HomeOutlined />,
    favorites: <FavoriteBorderOutlined />,
    dashboard: <AdminPanelSettingsOutlined />,
    link: <LinkOutlined />,
    folder: <FolderOutlined />,
    multiview: <GridViewOutlined />,
    playlistworkshop: <PlaylistAddOutlined />,
    radio: <RadioOutlined />,
    channellist: <PlaylistPlayOutlined />,
    [CollectionType.Movies]: <MovieOutlined />,
    [CollectionType.Tvshows]: <TvOutlined />,
    [CollectionType.Livetv]: <LiveTvOutlined />,
    [CollectionType.Music]: <LibraryMusicOutlined />,
    [CollectionType.Musicvideos]: <QueueMusicOutlined />,
    [CollectionType.Homevideos]: <PhotoLibraryOutlined />,
    [CollectionType.Photos]: <PhotoLibraryOutlined />,
    [CollectionType.Books]: <AutoStoriesOutlined />,
    [CollectionType.Boxsets]: <CollectionsBookmarkOutlined />,
    [CollectionType.Playlists]: <VideoLibraryOutlined />,
    [CollectionType.Trailers]: <TheatersOutlined />,
    mixed: <OndemandVideoOutlined />
};

interface SidebarIconProps {
    kind?: SidebarKind | null
    /** material icon name for custom links */
    materialIcon?: string | null
}

/** Plain outlined symbol for the sidebar (color comes from the list item). */
const SidebarIcon: FC<SidebarIconProps> = ({ kind, materialIcon }) => (
    materialIcon ?
        <Icon className='sidebarIcon' fontSize='small'>{materialIcon}</Icon> :
        React.cloneElement(ICONS[kind ?? 'mixed'] ?? ICONS.mixed, { className: 'sidebarIcon', fontSize: 'small' })
);

export default SidebarIcon;
