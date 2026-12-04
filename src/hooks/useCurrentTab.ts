import { useLocation, useSearchParams } from 'react-router-dom';

import { getDefaultViewIndex } from 'apps/modern/features/libraries/utils/path';

const useCurrentTab = () => {
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const searchParamsTab = searchParams.get('tab');
    const libraryId = searchParams.get('topParentId');
    const collectionType = searchParams.get('collectionType');
    // Live TV can be opened without ?collectionType=livetv (e.g. back from multiview) - still use its saved view
    const settingsKey = collectionType === 'livetv' || location.pathname === '/livetv' ? 'livetv' : libraryId;
    const activeTab: number =
        searchParamsTab !== null ?
            parseInt(searchParamsTab, 10) :
            getDefaultViewIndex(location.pathname, settingsKey);

    return {
        searchParams,
        setSearchParams,
        libraryId,
        collectionType,
        settingsKey,
        activeTab
    };
};

export default useCurrentTab;
