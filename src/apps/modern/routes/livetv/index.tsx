import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import PlaylistPlay from '@mui/icons-material/PlaylistPlay';
import Button from '@mui/material/Button';
import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import LibraryPage from 'apps/modern/features/libraries/components/LibraryPage';
import globalize from 'lib/globalize';
import {
    channelListEvents, CHANNEL_LIST_CHANGE, chooseChannelList, getChannelTags, getSelectedTag, getSelectedTagLabel
} from 'scripts/liveTvChannelList';
import Events from 'utils/events';
import { queryClient } from 'utils/query/queryClient';

const LiveTv: FC = () => {
    const [ tag, setTag ] = useState(getSelectedTag());
    const [ hasLists, setHasLists ] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        // ask for the channel list only until one was picked; afterwards use the button
        getChannelTags().then(tags => setHasLists(tags.length > 1)).catch(() => setHasLists(false));
        chooseChannelList(null, { onlyIfNotChosen: true }).catch(() => { /* keep the current list */ });

        const onChange = (_e: unknown, newTag: string) => {
            setTag(newTag);
            queryClient.invalidateQueries().catch(() => { /* views reload on remount anyway */ });
        };
        Events.on(channelListEvents, CHANNEL_LIST_CHANGE, onChange);
        return () => Events.off(channelListEvents, CHANNEL_LIST_CHANGE, onChange);
    }, []);

    const onSwitchClick = useCallback(() => {
        chooseChannelList(null, { positionTo: buttonRef.current, force: true })
            .catch(() => { /* keep the current list */ });
    }, []);

    return (
        <>
            {/* key: remount the views (incl. guide) when the list changes */}
            <LibraryPage key={tag} type={CollectionType.Livetv} />
            {hasLists && (
                <Button
                    ref={buttonRef}
                    variant='contained'
                    startIcon={<PlaylistPlay />}
                    title={globalize.translate('HeaderChooseChannelList')}
                    onClick={onSwitchClick}
                    sx={{ position: 'fixed', right: 24, bottom: 24, zIndex: 1000, borderRadius: 999 }}
                >
                    {getSelectedTagLabel()}
                </Button>
            )}
        </>
    );
};

export default LiveTv;
