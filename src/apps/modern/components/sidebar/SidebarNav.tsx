import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Tooltip from '@mui/material/Tooltip';
import React, { type FC, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import SidebarIcon from './SidebarIcon';
import type { SidebarEntry } from './useSidebarEntries';

interface SidebarNavProps {
    entries: SidebarEntry[]
    /** only symbols, labels as tooltip */
    collapsed?: boolean
    /** enable drag & drop reordering */
    reorderable?: boolean
    onMove?: (fromKey: string, toKey: string) => void
}

const SidebarNav: FC<SidebarNavProps> = ({ entries, collapsed = false, reorderable = false, onMove }) => {
    const [ dragKey, setDragKey ] = useState<string | null>(null);
    const [ overKey, setOverKey ] = useState<string | null>(null);

    const onDragStart = useCallback((e: React.DragEvent<HTMLElement>) => {
        const key = e.currentTarget.dataset.key || null;
        setDragKey(key);
        e.dataTransfer.effectAllowed = 'move';
        if (key) e.dataTransfer.setData('text/plain', key);
    }, []);

    const onDragOver = useCallback((e: React.DragEvent<HTMLElement>) => {
        if (!dragKey) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOverKey(e.currentTarget.dataset.key || null);
    }, [ dragKey ]);

    const onDrop = useCallback((e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        const target = e.currentTarget.dataset.key;
        if (dragKey && target) onMove?.(dragKey, target);
        setDragKey(null);
        setOverKey(null);
    }, [ dragKey, onMove ]);

    const onDragEnd = useCallback(() => {
        setDragKey(null);
        setOverKey(null);
    }, []);

    const dragIndex = entries.findIndex(e => e.key === dragKey);
    const overIndex = entries.findIndex(e => e.key === overKey);

    return (
        <List className='appSidebarNav' sx={{ px: 1, py: 0.5 }}>
            {entries.map((entry, index) => {
                const isOver = dragKey !== null && overKey === entry.key && dragKey !== entry.key;
                // drop marker: above when moving up, below when moving down
                let marker: 'top' | 'bottom' | null = null;
                if (isOver) marker = dragIndex > overIndex ? 'top' : 'bottom';
                return (
                    <ListItem key={entry.key} disablePadding sx={{ mb: index < entries.length - 1 ? 0.5 : 0 }}>
                        <SidebarNavItem
                            entry={entry}
                            collapsed={collapsed}
                            reorderable={reorderable}
                            isDragged={dragKey === entry.key}
                            marker={marker}
                            handlers={reorderable ? { onDragStart, onDragOver, onDrop, onDragEnd } : {}}
                        />
                    </ListItem>
                );
            })}
        </List>
    );
};

interface DragHandlers {
    onDragStart?: React.DragEventHandler<HTMLElement>
    onDragOver?: React.DragEventHandler<HTMLElement>
    onDrop?: React.DragEventHandler<HTMLElement>
    onDragEnd?: React.DragEventHandler<HTMLElement>
}

interface SidebarNavItemProps {
    entry: SidebarEntry
    collapsed: boolean
    reorderable: boolean
    isDragged: boolean
    marker: 'top' | 'bottom' | null
    handlers: DragHandlers
}

const SidebarNavItem: FC<SidebarNavItemProps> = ({ entry, collapsed, reorderable, isDragged, marker, handlers }) => {
    const onAction = useCallback((e: React.MouseEvent<HTMLElement>) => {
        entry.onClick?.(e.currentTarget);
    }, [ entry ]);

    let linkProps;
    if (entry.onClick) {
        linkProps = { component: 'button' as const, onClick: onAction };
    } else if (entry.href) {
        linkProps = { component: 'a' as const, href: entry.href, target: '_blank', rel: 'noopener noreferrer' };
    } else {
        linkProps = { component: Link, to: entry.to || '/' };
    }

    const button = (
        <ListItemButton
            {...linkProps}
            {...handlers}
            selected={entry.selected}
            className={`appSidebarItem${entry.selected ? ' appSidebarItem-selected' : ''}`}
            data-key={entry.key}
            draggable={reorderable}
            aria-label={collapsed ? entry.label : undefined}
            sx={{
                borderRadius: '8px',
                minHeight: 40,
                px: collapsed ? 0 : 1.5,
                justifyContent: collapsed ? 'center' : 'flex-start',
                opacity: isDragged ? 0.45 : 1,
                position: 'relative',
                color: 'text.secondary',
                transition: 'background-color .15s, color .15s',
                '& .sidebarIcon': { color: 'text.secondary', transition: 'color .15s' },
                '&:hover': { backgroundColor: 'rgba(255,255,255,.05)', color: 'text.primary' },
                '&:hover .sidebarIcon': { color: 'text.primary' },
                // selected: subtle background, accent bar and accent icon
                '&.Mui-selected, &.Mui-selected:hover': {
                    backgroundColor: 'rgba(255,255,255,.07)',
                    color: 'text.primary'
                },
                '&.Mui-selected .sidebarIcon': { color: 'primary.main' },
                '&.Mui-selected::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 8,
                    bottom: 8,
                    width: 3,
                    borderRadius: 3,
                    backgroundColor: 'primary.main'
                },
                '&::after': marker ? {
                    content: '""',
                    position: 'absolute',
                    left: 8,
                    right: 8,
                    [marker]: -2,
                    height: 2,
                    borderRadius: 2,
                    backgroundColor: 'primary.main'
                } : undefined,
                '& .appSidebarDrag': { opacity: 0, transition: 'opacity .15s' },
                '&:hover .appSidebarDrag': { opacity: 0.6 }
            }}
        >
            <ListItemIcon sx={{ minWidth: collapsed ? 0 : 40 }}>
                <SidebarIcon kind={entry.kind} materialIcon={entry.materialIcon} />
            </ListItemIcon>
            {!collapsed && (
                <ListItemText
                    primary={entry.label}
                    slotProps={{ primary: { noWrap: true, sx: { fontSize: '.92rem', fontWeight: entry.selected ? 600 : 400 } } }}
                />
            )}
            {!collapsed && reorderable && (
                <Box className='appSidebarDrag' sx={{ display: 'flex', cursor: 'grab' }}>
                    <DragIndicatorRounded fontSize='small' />
                </Box>
            )}
        </ListItemButton>
    );

    return collapsed ? (
        <Tooltip title={entry.label} placement='right' arrow>
            {button}
        </Tooltip>
    ) : button;
};

export default SidebarNav;
