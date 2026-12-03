import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useSystemInfo } from 'hooks/useSystemInfo';
import globalize from 'lib/globalize';

import appIcon from '@jellyfin/ux-web/icon-transparent.png';

import SidebarNav from './SidebarNav';
import { useSidebarEntries } from './useSidebarEntries';

export const SIDEBAR_WIDTH = 252;
export const SIDEBAR_WIDTH_COLLAPSED = 76;
/** per device: collapsed or expanded */
const COLLAPSED_KEY = 'app-sidebar-collapsed';

const readCollapsed = () => {
    try {
        return localStorage.getItem(COLLAPSED_KEY) === 'true';
    } catch {
        return false;
    }
};

/**
 * Permanent sidebar for larger screens (similar to Emby): home, favorites, libraries,
 * custom links and dashboard. Collapsible, entries can be reordered by drag & drop.
 * Sets the CSS variable --app-sidebar-width on <html> so the app bar and pages make room.
 */
const AppSidebar: FC = () => {
    const [ collapsed, setCollapsed ] = useState(readCollapsed);
    const { entries, moveEntry, resetOrder, isCustomOrder } = useSidebarEntries();
    const { data: systemInfo } = useSystemInfo();
    const width = collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH;

    useEffect(() => {
        const html = document.documentElement;
        html.classList.add('withAppSidebar');
        html.style.setProperty('--app-sidebar-width', `${width}px`);
        return () => {
            html.classList.remove('withAppSidebar');
            html.style.removeProperty('--app-sidebar-width');
        };
    }, [ width ]);

    const toggle = useCallback(() => {
        setCollapsed(value => {
            try {
                localStorage.setItem(COLLAPSED_KEY, String(!value));
            } catch {
                // ignore
            }
            return !value;
        });
    }, []);

    const toggleLabel = globalize.translate(collapsed ? 'SidebarExpand' : 'SidebarCollapse');

    return (
        <Drawer
            variant='permanent'
            anchor='left'
            className='appSidebar'
            sx={{
                width,
                flexShrink: 0,
                '& .MuiDrawer-paper': {
                    width,
                    boxSizing: 'border-box',
                    overflowX: 'hidden',
                    transition: 'width .2s ease',
                    borderRight: '1px solid rgba(255,255,255,.06)',
                    paddingBottom: '4.2rem' // now playing bar
                }
            }}
        >
            {/* header: logo + server name */}
            <Box
                component={Link}
                to='/home'
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    px: collapsed ? 0 : 2,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    height: 64,
                    flexShrink: 0,
                    color: 'inherit',
                    textDecoration: 'none'
                }}
            >
                <Box component='img' src={appIcon} alt='' sx={{ height: 34 }} />
                {!collapsed && (
                    <Typography variant='h6' noWrap sx={{ fontWeight: 700 }}>
                        {systemInfo?.ServerName || 'Jellyfin'}
                    </Typography>
                )}
            </Box>
            <Divider sx={{ mx: 1.5, mb: 1 }} />

            <Box sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden' }}>
                <SidebarNav
                    entries={entries}
                    collapsed={collapsed}
                    reorderable={!collapsed}
                    onMove={moveEntry}
                />
            </Box>

            {/* footer: reset order, collapse/expand */}
            <Divider sx={{ mx: 1.5 }} />
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: collapsed ? 'column' : 'row',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'space-between',
                    gap: 0.5,
                    p: 1
                }}
            >
                {!collapsed && (
                    <Typography variant='caption' sx={{ opacity: 0.55, pl: 1 }}>
                        {globalize.translate('SidebarDragHint')}
                    </Typography>
                )}
                <Box sx={{ display: 'flex' }}>
                    {isCustomOrder && !collapsed && (
                        <Tooltip title={globalize.translate('SidebarResetOrder')}>
                            <IconButton size='small' onClick={resetOrder} aria-label={globalize.translate('SidebarResetOrder')}>
                                <RestartAltRounded fontSize='small' />
                            </IconButton>
                        </Tooltip>
                    )}
                    <Tooltip title={toggleLabel} placement='right'>
                        <IconButton size='small' onClick={toggle} aria-label={toggleLabel}>
                            {collapsed ? <ChevronRightRounded /> : <ChevronLeftRounded />}
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        </Drawer>
    );
};

export default AppSidebar;
