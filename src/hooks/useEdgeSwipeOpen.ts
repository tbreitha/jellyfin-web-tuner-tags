import { useEffect } from 'react';

/** Swipes may start up to this distance from the left edge (px). */
const START_ZONE = 110;
/** Horizontal distance (px) that opens the drawer. */
const OPEN_DISTANCE = 45;
/** A swipe must be clearly horizontal: |dy| <= dx * RATIO. */
const RATIO = 0.6;

/** true if the touch started on something that handles horizontal gestures itself */
const isHandledElsewhere = (target: EventTarget | null) => {
    let el = target instanceof Element ? target : null;
    while (el && el !== document.body) {
        if (el.matches('input, textarea, select, [contenteditable="true"], .MuiSlider-root, .emby-slider, video')) return true;
        // a horizontally scrolled row: a swipe to the right scrolls it back
        if (el.scrollLeft > 0 && el.scrollWidth > el.clientWidth) return true;
        el = el.parentElement;
    }
    return false;
};

/**
 * Opens a left drawer with a swipe to the right that starts near (not only at) the left edge.
 * Needed with Android gesture navigation, where the outermost edge triggers the system back
 * gesture, so the drawer's own 20 px swipe area is unreachable. Taps are not affected.
 */
export const useEdgeSwipeOpen = (enabled: boolean, onOpen: () => void) => {
    useEffect(() => {
        if (!enabled) return;
        let start: { x: number, y: number } | null = null;

        const onStart = (e: TouchEvent) => {
            const t = e.touches[0];
            start = e.touches.length === 1 && t.clientX <= START_ZONE && !isHandledElsewhere(e.target) ?
                { x: t.clientX, y: t.clientY } :
                null;
        };
        const onMove = (e: TouchEvent) => {
            if (!start) return;
            const t = e.touches[0];
            const dx = t.clientX - start.x;
            const dy = Math.abs(t.clientY - start.y);
            if (dy > Math.max(dx, 0) * RATIO + 10) {
                start = null; // vertical scrolling
            } else if (dx >= OPEN_DISTANCE) {
                start = null;
                onOpen();
            }
        };
        const onEnd = () => {
            start = null;
        };

        document.addEventListener('touchstart', onStart, { passive: true });
        document.addEventListener('touchmove', onMove, { passive: true });
        document.addEventListener('touchend', onEnd, { passive: true });
        document.addEventListener('touchcancel', onEnd, { passive: true });
        return () => {
            document.removeEventListener('touchstart', onStart);
            document.removeEventListener('touchmove', onMove);
            document.removeEventListener('touchend', onEnd);
            document.removeEventListener('touchcancel', onEnd);
        };
    }, [ enabled, onOpen ]);
};
