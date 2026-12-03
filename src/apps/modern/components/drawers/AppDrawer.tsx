import React, { FC } from 'react';

import ResponsiveDrawer, { ResponsiveDrawerProps } from 'components/ResponsiveDrawer';

import { ASYNC_USER_ROUTES } from '../../routes/asyncRoutes';
import { LEGACY_USER_ROUTES } from '../../routes/legacyRoutes';

import SidebarNav from '../sidebar/SidebarNav';
import { useSidebarEntries } from '../sidebar/useSidebarEntries';
import DrawerHeaderLink from './DrawerHeaderLink';

const DRAWERLESS_ROUTES = [
    'video' // video player
];

const MAIN_DRAWER_ROUTES = [
    ...ASYNC_USER_ROUTES,
    ...LEGACY_USER_ROUTES
].filter(route => !DRAWERLESS_ROUTES.includes(route.path));

/** Utility function to check if a path has a drawer. */
export const isDrawerPath = (path: string) => (
    MAIN_DRAWER_ROUTES.some(route => route.path === path || `/${route.path}` === path)
);

/** Small screens: swipeable drawer with the same entries (and order) as the sidebar. */
const AppDrawer: FC<ResponsiveDrawerProps> = ({
    open = false,
    onClose,
    onOpen
}) => {
    const { entries } = useSidebarEntries();
    return (
        <ResponsiveDrawer
            open={open}
            onClose={onClose}
            onOpen={onOpen}
        >
            <DrawerHeaderLink />
            <SidebarNav entries={entries} />
        </ResponsiveDrawer>
    );
};

export default AppDrawer;
