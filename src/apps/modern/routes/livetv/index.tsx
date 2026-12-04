import { CollectionType } from '@jellyfin/sdk/lib/generated-client/models/collection-type';
import React, { type FC, useEffect, useState } from 'react';

import LibraryPage from 'apps/modern/features/libraries/components/LibraryPage';
import {
    channelListEvents, CHANNEL_LIST_CHANGE, chooseChannelList, getSelectedTag
} from 'scripts/liveTvChannelList';
import Events from 'utils/events';
import { queryClient } from 'utils/query/queryClient';

/**
 * Live TV. Channel list (tuner tag) and multiview are chosen in the sidebar / menu
 * (entries "Senderlisten: …" and "Multiview").
 */
const LiveTv: FC = () => {
    const [ tag, setTag ] = useState(getSelectedTag());

    useEffect(() => {
        // ask for the channel list only until one was picked; afterwards use the sidebar entry
        chooseChannelList(null, { onlyIfNotChosen: true }).catch(() => { /* keep the current list */ });

        const onChange = (_e: unknown, newTag: string) => {
            setTag(newTag);
            queryClient.invalidateQueries().catch(() => { /* views reload on remount anyway */ });
        };
        Events.on(channelListEvents, CHANNEL_LIST_CHANGE, onChange);
        return () => Events.off(channelListEvents, CHANNEL_LIST_CHANGE, onChange);
    }, []);

    // key: remount the views (incl. guide) when the list changes
    return <LibraryPage key={tag} type={CollectionType.Livetv} />;
};

export default LiveTv;
