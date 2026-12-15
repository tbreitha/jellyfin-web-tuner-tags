import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import { appRouter } from 'components/router/appRouter';
import { useUserViews } from 'hooks/api/useUserViews';
import { useApi } from 'hooks/useApi';
import { useWebConfig } from 'hooks/useWebConfig';
import globalize from 'lib/globalize';
import { currentSettings as userSettings } from 'scripts/settings/userSettings';
import Events from 'utils/events';
import {
    channelListEvents, CHANNEL_LIST_CHANGE, chooseChannelList, getChannelTags, getSelectedTagLabel
} from 'scripts/liveTvChannelList';

import type { SidebarKind } from './SidebarIcon';

/** User setting (stored on the server, so it follows the user to all devices). */
export const SIDEBAR_ORDER_SETTING = 'sidebar-order';

export interface SidebarEntry {
    /** stable key used for the custom order */
    key: string
    label: string
    kind: SidebarKind
    materialIcon?: string | null
    /** internal route (react router) */
    to?: string
    /** external link */
    href?: string
    /** action instead of a link (e.g. choose the channel list) */
    onClick?: (anchor: HTMLElement) => void
    selected: boolean
}

const readOrder = (): string[] => {
    try {
        const value = JSON.parse(userSettings.get(SIDEBAR_ORDER_SETTING) || '[]');
        return Array.isArray(value) ? value.filter(k => typeof k === 'string') : [];
    } catch {
        return [];
    }
};

/** Is the current location the given internal link (path + all of its query parameters)? */
const isCurrent = (to: string, pathname: string, params: URLSearchParams) => {
    const [ path, query ] = to.split('?');
    if (pathname !== path && pathname !== `/${path.replace(/^\//, '')}`) return false;
    for (const [ name, value ] of new URLSearchParams(query)) {
        if (params.get(name) !== value) return false;
    }
    return true;
};

/** Entries behind Live TV: internet radio, and with more than one channel list Multiview and the list choice. */
const liveTvExtras = (pathname: string, hasChannelLists: boolean, channelListLabel: string): SidebarEntry[] => {
    const extras: SidebarEntry[] = [ {
        key: 'radio',
        label: 'Radio',
        kind: 'radio',
        to: '/radio',
        selected: pathname === '/radio'
    } ];
    if (hasChannelLists) {
        extras.push({
            key: 'livetv:multiview',
            label: globalize.translate('Multiview'),
            kind: 'multiview',
            to: '/livetv/multiview',
            selected: pathname === '/livetv/multiview'
        }, {
            key: 'livetv:channellist',
            label: `${globalize.translate('ChannelList')}: ${channelListLabel}`,
            kind: 'channellist',
            onClick: anchor => {
                chooseChannelList(null, { positionTo: anchor, force: true })
                    .catch(() => { /* keep the current list */ });
            },
            selected: false
        });
    }
    return extras;
};

/** All sidebar entries in the user's order plus helpers to change the order. */
export const useSidebarEntries = () => {
    const { user } = useApi();
    const location = useLocation();
    const [ searchParams ] = useSearchParams();
    const { data: userViewsData } = useUserViews({ userId: user?.Id });
    const webConfig = useWebConfig();
    const [ order, setOrder ] = useState<string[]>(readOrder);
    // live tv channel lists (tuner tags): entries "Multiview" and "channel list" only with more than one list
    const [ hasChannelLists, setHasChannelLists ] = useState(false);
    const [ channelListLabel, setChannelListLabel ] = useState('');

    useEffect(() => {
        if (!user?.Id || !user.Policy?.EnableLiveTvAccess) {
            setHasChannelLists(false);
            return;
        }
        let active = true;
        const update = () => {
            setChannelListLabel(getSelectedTagLabel());
            getChannelTags()
                .then(tags => {
                    if (active) setHasChannelLists(tags.length > 1);
                })
                .catch(() => {
                    if (active) setHasChannelLists(false);
                });
        };
        update();
        Events.on(channelListEvents, CHANNEL_LIST_CHANGE, update);
        return () => {
            active = false;
            Events.off(channelListEvents, CHANNEL_LIST_CHANGE, update);
        };
    }, [ user?.Id, user?.Policy?.EnableLiveTvAccess ]);

    // settings are loaded asynchronously after login and may change on another tab
    useEffect(() => {
        const onChange = (_e: unknown, name?: string) => {
            if (!name || name === SIDEBAR_ORDER_SETTING) setOrder(readOrder());
        };
        setOrder(readOrder());
        Events.on(userSettings, 'change', onChange);
        return () => Events.off(userSettings, 'change', onChange);
    }, [ user?.Id ]);

    const defaultEntries = useMemo<SidebarEntry[]>(() => {
        const { pathname } = location;
        const isHome = pathname === '/home';
        const tab = searchParams.get('tab');
        const entries: SidebarEntry[] = [
            // no home entry: the logo at the top leads to the home page
            {
                key: 'favorites',
                label: globalize.translate('Favorites'),
                kind: 'favorites',
                to: '/home?tab=1',
                selected: isHome && tab === '1'
            }
        ];

        // Tuner-Tags: Playlist-Werkstatt hinter „Playlists“ (oder hinter „Musik“, wenn es keine Playlists-Ansicht gibt)
        const views = userViewsData?.Items || [];
        const workshopAfter = views.some(v => v.CollectionType === 'playlists') ? 'playlists' : 'music';
        let workshopAdded = false;

        for (const view of views) {
            if (!view.Id) continue;
            const to = appRouter.getRouteUrl(view, { context: view.CollectionType }).substring(1);
            const libraryId = searchParams.get('topParentId') || searchParams.get('parentId');
            entries.push({
                key: view.Id,
                label: view.Name || '',
                kind: view.CollectionType ?? 'mixed',
                to,
                selected: libraryId === view.Id
                    || isCurrent(to, pathname, searchParams)
                    // live tv pages may be opened without the collectionType parameter (e.g. ?tab=2)
                    || (view.CollectionType === 'livetv' && pathname === '/livetv')
            });

            if (view.CollectionType === workshopAfter && !workshopAdded) {
                workshopAdded = true;
                entries.push({
                    key: 'playlistworkshop',
                    label: globalize.translate('PlaylistWorkshop'),
                    kind: 'playlistworkshop',
                    to: '/playlistwerkstatt',
                    selected: pathname === '/playlistwerkstatt'
                });
            }

            if (view.CollectionType === 'livetv') entries.push(...liveTvExtras(pathname, hasChannelLists, channelListLabel));
        }

        for (const link of webConfig.menuLinks || []) {
            entries.push({
                key: `link:${link.url}`,
                label: link.name,
                kind: 'link',
                materialIcon: link.icon,
                href: link.url,
                selected: false
            });
        }

        if (user?.Policy?.IsAdministrator) {
            entries.push({
                key: 'dashboard',
                label: globalize.translate('HeaderAdmin'),
                kind: 'dashboard',
                to: '/dashboard',
                selected: false
            });
        }
        return entries;
    }, [ location, searchParams, userViewsData, webConfig.menuLinks, user?.Policy?.IsAdministrator, hasChannelLists, channelListLabel ]);

    const entries = useMemo(() => {
        // entries without a saved position go directly behind their predecessor in the default order
        // (e.g. new "Multiview" behind "Live TV"); at the end only if no predecessor has a position
        const positions = new Map<string, number>();
        let last = -1;
        defaultEntries.forEach((entry, index) => {
            const i = order.indexOf(entry.key);
            if (i === -1) {
                last += 0.001;
                positions.set(entry.key, order.length ? last : index);
            } else {
                last = i;
                positions.set(entry.key, i);
            }
        });
        return defaultEntries
            .map((entry, index) => ({ entry, index }))
            .sort((a, b) => ((positions.get(a.entry.key) ?? 0) - (positions.get(b.entry.key) ?? 0)) || (a.index - b.index))
            .map(({ entry }) => entry);
    }, [ defaultEntries, order ]);

    const saveOrder = useCallback((keys: string[]) => {
        setOrder(keys);
        userSettings.set(SIDEBAR_ORDER_SETTING, JSON.stringify(keys));
    }, []);

    /** Moves an entry to the position of another one. */
    const moveEntry = useCallback((fromKey: string, toKey: string) => {
        if (fromKey === toKey) return;
        const keys = entries.map(e => e.key);
        const from = keys.indexOf(fromKey);
        const to = keys.indexOf(toKey);
        if (from === -1 || to === -1) return;
        keys.splice(to, 0, ...keys.splice(from, 1));
        saveOrder(keys);
    }, [ entries, saveOrder ]);

    const resetOrder = useCallback(() => saveOrder([]), [ saveOrder ]);

    return { entries, moveEntry, resetOrder, isCustomOrder: order.length > 0 };
};
