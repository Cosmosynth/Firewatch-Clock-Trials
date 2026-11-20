/**
 * Time-of-day scene selection. No DOM, no timers, no network — a local clock
 * in, a frame index out, so the whole cycle is covered by `node --test`.
 *
 * One frame per quarter hour: the artwork starts at 00:00 and the sun moves
 * across the sky through 96 frames. The displayed frame is the one nearest to
 * the current time, so a swap lands halfway between two frames.
 *
 * Classic script + CommonJS export, to keep `index.html` openable from disk.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.FWScene = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const HOURS_PER_DAY = 24;
    const MINUTES_PER_FRAME = 15;
    const FRAMES_PER_DAY = (HOURS_PER_DAY * 60) / MINUTES_PER_FRAME;

    const pad2 = (value) => String(value).padStart(2, '0');

    /** Every frame in the cycle, in clock order. */
    const SCENE_FRAMES = Object.freeze(
        Array.from({ length: FRAMES_PER_DAY }, (_, index) => {
            const minutes = index * MINUTES_PER_FRAME;
            const hour = Math.floor(minutes / 60);
            const minute = minutes % 60;
            const label = `${pad2(hour)}:${pad2(minute)}`;
            return Object.freeze({
                index,
                minutes,
                label,
                src: `scene/lake/${pad2(hour)}${pad2(minute)}.webp`
            });
        })
    );

    /** Ambience buckets: wider than a frame, four moods a day. */
    const SCENE_BUCKETS = Object.freeze(['dawn', 'day', 'dusk', 'night']);

    /** Manual overrides offered in Settings, pinned to a representative hour. */
    const SCENE_MODES = Object.freeze([
        Object.freeze({ id: 'auto', label: 'Auto' }),
        Object.freeze({ id: 'dawn', label: 'Dawn', hour: 6 }),
        Object.freeze({ id: 'day', label: 'Day', hour: 13 }),
        Object.freeze({ id: 'dusk', label: 'Dusk', hour: 19 }),
        Object.freeze({ id: 'night', label: 'Night', hour: 23 })
    ]);

    const MODE_IDS = new Set(SCENE_MODES.map((mode) => mode.id));

    // Minutes since midnight. Night wraps, so it is checked first.
    const NIGHT_FROM = 20 * 60 + 30;
    const DAWN_FROM = 5 * 60;
    const DAY_FROM = 7 * 60 + 30;
    const DUSK_FROM = 17 * 60;

    /** Local minutes since midnight, tolerant of a clock that cannot be read. */
    function minutesOfDay(date = new Date()) {
        if (!date || typeof date.getHours !== 'function') return 0;
        const hours = date.getHours();
        const minutes = date.getMinutes();
        if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
        return hours * 60 + minutes;
    }

    function wrapMinutes(minutes) {
        const value = Number(minutes);
        if (!Number.isFinite(value)) return 0;
        return ((value % 1440) + 1440) % 1440;
    }

    function wrapFrame(index) {
        const value = Number(index);
        if (!Number.isFinite(value)) return 0;
        return ((Math.trunc(value) % FRAMES_PER_DAY) + FRAMES_PER_DAY) % FRAMES_PER_DAY;
    }

    /** Fall back to `auto` for anything that is not a known mode. */
    function sceneModeOf(value) {
        return MODE_IDS.has(value) ? value : 'auto';
    }

    /** Which mood the sky is in. */
    function bucketAt(minutes) {
        const value = wrapMinutes(minutes);
        if (value >= NIGHT_FROM || value < DAWN_FROM) return 'night';
        if (value < DAY_FROM) return 'dawn';
        if (value < DUSK_FROM) return 'day';
        return 'dusk';
    }

    /** Frame index nearest to `minutes`, wrapping past midnight. */
    function frameAt(minutes) {
        return Math.round(wrapMinutes(minutes) / MINUTES_PER_FRAME) % FRAMES_PER_DAY;
    }

    /** Wrapped distance from one frame to another, in quarter hours. */
    function frameDistance(from, to) {
        return ((to - from) % FRAMES_PER_DAY + FRAMES_PER_DAY) % FRAMES_PER_DAY;
    }

    /** `76` -> `"19:00"` */
    function frameLabel(index) {
        return SCENE_FRAMES[wrapFrame(index)].label;
    }

    /**
     * Resolve the scene for a moment in time.
     *
     * `mode` is `auto` or one of the manual buckets. Returns the frame to show,
     * the frame to warm up next, and the ambience bucket.
     */
    function phaseAt(date = new Date(), mode = 'auto') {
        const safeMode = sceneModeOf(mode);
        const preset = SCENE_MODES.find((entry) => entry.id === safeMode && Number.isInteger(entry.hour));

        if (preset) {
            const index = preset.hour * (60 / MINUTES_PER_FRAME);
            return {
                mode: preset.id,
                auto: false,
                index,
                next: (index + 1) % FRAMES_PER_DAY,
                bucket: preset.id,
                minutes: preset.hour * 60,
                label: frameLabel(index)
            };
        }

        const minutes = minutesOfDay(date);
        const index = frameAt(minutes);

        return {
            mode: 'auto',
            auto: true,
            index,
            next: (index + 1) % FRAMES_PER_DAY,
            bucket: bucketAt(minutes),
            minutes,
            label: frameLabel(index)
        };
    }

    /** Source path for a frame index. */
    function frameSrc(index) {
        return SCENE_FRAMES[wrapFrame(index)].src;
    }

    return {
        HOURS_PER_DAY,
        MINUTES_PER_FRAME,
        FRAMES_PER_DAY,
        SCENE_FRAMES,
        SCENE_BUCKETS,
        SCENE_MODES,
        minutesOfDay,
        sceneModeOf,
        bucketAt,
        frameAt,
        frameDistance,
        frameLabel,
        phaseAt,
        frameSrc
    };
});
