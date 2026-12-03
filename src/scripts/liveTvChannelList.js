/**
 * Live TV channel lists based on tuner tags.
 *
 * Every channel inherits the tags of its tuner host (see TunerHostInfo.Tags on the server).
 * The user picks one tag ("channel list") per device; all live tv views then only show
 * channels/programs of that list. An empty selection means "all channels".
 */
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import Events from 'utils/events';

const STORAGE_PREFIX = 'livetv-channeltag';
const ALL_ID = '__all__';
/** Stored value for "all channels" - distinguishes "chosen: all" from "never chosen". */
const ALL_STORED = '*';

/** Object that fires the "change" event whenever the selected channel list changes. */
export const channelListEvents = {};
export const CHANNEL_LIST_CHANGE = 'change';

function getClient(apiClient) {
    return apiClient || ServerConnections.currentApiClient();
}

function storageKey(apiClient) {
    return `${STORAGE_PREFIX}-${apiClient.serverId()}-${apiClient.getCurrentUserId()}`;
}

/** The selected tag, or '' for all channels. */
export function getSelectedTag(apiClient) {
    const client = getClient(apiClient);
    if (!client?.getCurrentUserId()) return '';
    try {
        const value = localStorage.getItem(storageKey(client)) || '';
        return value === ALL_STORED ? '' : value;
    } catch {
        return '';
    }
}

/** True once the user has picked a channel list on this device (including "all channels"). */
export function hasChosenChannelList(apiClient) {
    const client = getClient(apiClient);
    if (!client?.getCurrentUserId()) return false;
    try {
        return localStorage.getItem(storageKey(client)) !== null;
    } catch {
        return false;
    }
}

export function setSelectedTag(apiClient, tag) {
    const client = getClient(apiClient);
    const previous = getSelectedTag(client);
    try {
        localStorage.setItem(storageKey(client), tag || ALL_STORED);
    } catch {
        // storage not available - selection only lasts for this page
    }
    if (previous !== (tag || '')) {
        Events.trigger(channelListEvents, CHANNEL_LIST_CHANGE, [tag || '']);
    }
}

/** Adds the tag filter to a legacy ApiClient query object (LiveTv/Channels, LiveTv/Programs, ...). */
export function addTagFilter(query, apiClient) {
    const tag = getSelectedTag(apiClient);
    if (tag) {
        query.Tags = tag;
    }
    return query;
}

/** Extra axios options for the generated SDK (getLiveTvChannels, getLiveTvPrograms, ...). */
export function getTagRequestOptions(options, apiClient) {
    const tag = getSelectedTag(apiClient);
    if (!tag) return options;
    return { ...options, params: { ...(options?.params || {}), tags: tag } };
}

export function getSelectedTagLabel(apiClient) {
    return getSelectedTag(apiClient) || globalize.translate('AllChannelLists');
}

/**
 * All channel tags visible to the current user (sorted).
 * @param {Object|null} [apiClient]
 * @returns {Promise<string[]>}
 */
export function getChannelTags(apiClient) {
    const client = getClient(apiClient);
    return client.getJSON(client.getUrl('LiveTv/ChannelTags', { userId: client.getCurrentUserId() }))
        .then(tags => (Array.isArray(tags) ? tags : []))
        .catch(() => []);
}

/**
 * Shows the channel list selection when there is more than one tag.
 * Resolves to true when the selection changed.
 * @param {Object|null} [apiClient]
 * @param {{ positionTo?: Element|null, force?: boolean, onlyIfNotChosen?: boolean }} [options]
 *   onlyIfNotChosen: only ask when no list was picked on this device yet (opening live tv)
 * @returns {Promise<boolean>}
 */
export async function chooseChannelList(apiClient, options = {}) {
    const client = getClient(apiClient);
    const tags = await getChannelTags(client);
    const current = getSelectedTag(client);

    // tag was removed from all tuners -> ask again
    const stale = current && !tags.some(t => t.toLowerCase() === current.toLowerCase());
    if (stale) {
        setSelectedTag(client, '');
    }

    if (options.onlyIfNotChosen && hasChosenChannelList(client) && !stale) {
        return false;
    }

    if (tags.length < 2 && !(options.force && tags.length)) {
        return false;
    }

    const selected = getSelectedTag(client).toLowerCase();
    const items = [{ name: globalize.translate('AllChannelLists'), id: ALL_ID, selected: !selected }]
        .concat(tags.map(t => ({ name: t, id: t, selected: t.toLowerCase() === selected })));

    const { default: actionsheet } = await import('components/actionSheet/actionSheet');
    let id;
    try {
        id = await actionsheet.show({
            title: globalize.translate('HeaderChooseChannelList'),
            items,
            positionTo: options.positionTo || null
        });
    } catch {
        return false; // dialog closed - keep the current list
    }

    const tag = id === ALL_ID ? '' : id;
    const changed = tag.toLowerCase() !== selected;
    setSelectedTag(client, tag); // also remembers "all channels" as a choice
    return changed;
}
