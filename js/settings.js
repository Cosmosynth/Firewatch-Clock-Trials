/**
 * Shared settings model for the dashboard.
 *
 * This file is a classic script so `index.html` still opens directly from disk,
 * and it also exports itself to Node so the migration rules can be tested with
 * `node --test`.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.FWSettings = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const THEMES = [
        { id: 'sunset', name: 'Sunset', wallpaper: 'wallpapers/optimized/sunset-bg.webp', thumb: 'wallpapers/thumbs/sunset-bg.webp' },
        { id: 'night', name: 'Night', wallpaper: 'wallpapers/optimized/night-bg.webp', thumb: 'wallpapers/thumbs/night-bg.webp' },
        { id: 'evening', name: 'Evening', wallpaper: 'wallpapers/optimized/evening-bg.webp', thumb: 'wallpapers/thumbs/evening-bg.webp' },
        { id: 'abstract-mountains', name: 'Abstract Mountains', wallpaper: 'wallpapers/optimized/Abstract-mountains-wallpapers.webp', thumb: 'wallpapers/thumbs/Abstract-mountains-wallpapers.webp' },
        { id: 'black-sunset', name: 'Black Sunset', wallpaper: 'wallpapers/optimized/Firewatch-black-sunset.webp', thumb: 'wallpapers/thumbs/Firewatch-black-sunset.webp' },
        { id: 'campo-santo', name: 'Campo Santo', wallpaper: 'wallpapers/optimized/Firewatch-campo-santo.webp', thumb: 'wallpapers/thumbs/Firewatch-campo-santo.webp' },
        { id: 'forest-green', name: 'Forest Green', wallpaper: 'wallpapers/optimized/Firewatch-forest-green.webp', thumb: 'wallpapers/thumbs/Firewatch-forest-green.webp' },
        { id: 'forest-night', name: 'Forest Night', wallpaper: 'wallpapers/optimized/Firewatch-forest-night.webp', thumb: 'wallpapers/thumbs/Firewatch-forest-night.webp' },
        { id: 'pencil', name: 'Pencil', wallpaper: 'wallpapers/optimized/Firewatch-pencil.webp', thumb: 'wallpapers/thumbs/Firewatch-pencil.webp' },
        { id: 'cabin-view', name: 'Cabin View', wallpaper: 'wallpapers/optimized/Firewatch-wallpapers-cabin-view.webp', thumb: 'wallpapers/thumbs/Firewatch-wallpapers-cabin-view.webp' },
        { id: 'lakeside-sunrise', name: 'Lakeside Sunrise', wallpaper: 'wallpapers/optimized/Lakeside-sunrise.webp', thumb: 'wallpapers/thumbs/Lakeside-sunrise.webp' },
        { id: 'lakeside-sunset', name: 'Lakeside Sunset', wallpaper: 'wallpapers/optimized/Lakeside-sunset.webp', thumb: 'wallpapers/thumbs/Lakeside-sunset.webp' },
        { id: 'minimal-sunrise', name: 'Minimal Sunrise', wallpaper: 'wallpapers/optimized/Minimal-sunrise-lake.webp', thumb: 'wallpapers/thumbs/Minimal-sunrise-lake.webp' },
        { id: 'valley', name: 'Valley', wallpaper: 'wallpapers/optimized/Valley.webp', thumb: 'wallpapers/thumbs/Valley.webp' },
        { id: 'boat-sea-red', name: 'Boat at Sea', wallpaper: 'wallpapers/optimized/boat-sea-red.webp', thumb: 'wallpapers/thumbs/boat-sea-red.webp' }
    ];

    const THEME_IDS = THEMES.map((theme) => theme.id);
    const THEME_BY_ID = Object.fromEntries(THEMES.map((theme) => [theme.id, theme]));

    const BACKGROUND_MODES = ['wallpaper', 'scene', 'auto'];
    const SCENE_MODES = ['auto', 'dawn', 'day', 'dusk', 'night'];
    const PARTICLES_MODES = ['off', 'subtle', 'normal'];
    const CLOCK_POSITIONS = ['center', 'top', 'bottom-left', 'custom'];

    const DEFAULT_SETTINGS = {
        version: 2,
        theme: 'sunset',
        backgroundMode: 'wallpaper',
        scene: 'lake',
        sceneMode: 'auto',
        scrim: 0,
        particles: 'normal',
        showSeconds: false,
        showDate: true,
        clockPos: 'center',
        clockXY: null,
        use24h: false,
        volume: 60,
        pomoSoundOn: true,
        pomo: { focus: 25, short: 5, long: 15 },
        musicMode: 'ost',
        ostIndex: 0,
        lofiIndex: 0
    };

    // How "Auto theme" follows the day. The live scene uses the same buckets.
    const BUCKET_THEMES = {
        dawn: 'lakeside-sunrise',
        day: 'valley',
        dusk: 'sunset',
        night: 'night'
    };

    function isObject(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    }

    function pick(value, allowed, fallback) {
        return allowed.includes(value) ? value : fallback;
    }

    function clamp(value, min, max, fallback) {
        const number = Number(value);
        if (!Number.isFinite(number)) return fallback;
        return Math.min(max, Math.max(min, number));
    }

    function asBoolean(value, fallback) {
        return typeof value === 'boolean' ? value : fallback;
    }

    function integer(value, min, fallback) {
        const number = parseInt(value, 10);
        return Number.isFinite(number) ? Math.max(min, number) : fallback;
    }

    function normalizePomo(value) {
        const source = isObject(value) ? value : {};
        return {
            focus: clamp(source.focus, 1, 180, DEFAULT_SETTINGS.pomo.focus),
            short: clamp(source.short, 1, 60, DEFAULT_SETTINGS.pomo.short),
            long: clamp(source.long, 1, 60, DEFAULT_SETTINGS.pomo.long)
        };
    }

    function normalizePosition(value) {
        if (!isObject(value)) return null;
        const left = Number(value.left);
        const top = Number(value.top);
        if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
        return { left: Math.round(left), top: Math.round(top) };
    }

    /**
     * Merge a v2 or legacy v1 blob into a complete, validated settings object.
     * Unknown keys are dropped and broken values fall back to defaults instead
     * of reaching the UI.
     */
    function migrateSettings(rawV2, rawV1) {
        const source = isObject(rawV2) ? rawV2 : (isObject(rawV1) ? rawV1 : {});
        return {
            version: 2,
            theme: pick(source.theme, THEME_IDS, DEFAULT_SETTINGS.theme),
            backgroundMode: pick(source.backgroundMode, BACKGROUND_MODES, DEFAULT_SETTINGS.backgroundMode),
            scene: source.scene === 'lake' ? 'lake' : DEFAULT_SETTINGS.scene,
            sceneMode: pick(source.sceneMode, SCENE_MODES, DEFAULT_SETTINGS.sceneMode),
            scrim: clamp(source.scrim, 0, 70, DEFAULT_SETTINGS.scrim),
            particles: pick(source.particles, PARTICLES_MODES, DEFAULT_SETTINGS.particles),
            showSeconds: asBoolean(source.showSeconds, DEFAULT_SETTINGS.showSeconds),
            showDate: asBoolean(source.showDate, DEFAULT_SETTINGS.showDate),
            clockPos: pick(source.clockPos, CLOCK_POSITIONS, DEFAULT_SETTINGS.clockPos),
            clockXY: normalizePosition(source.clockXY),
            use24h: asBoolean(source.use24h, DEFAULT_SETTINGS.use24h),
            volume: clamp(source.volume, 0, 100, DEFAULT_SETTINGS.volume),
            pomoSoundOn: asBoolean(source.pomoSoundOn, DEFAULT_SETTINGS.pomoSoundOn),
            pomo: normalizePomo(source.pomo),
            musicMode: source.musicMode === 'lofi' ? 'lofi' : 'ost',
            ostIndex: integer(source.ostIndex, 0, DEFAULT_SETTINGS.ostIndex),
            lofiIndex: integer(source.lofiIndex, 0, DEFAULT_SETTINGS.lofiIndex)
        };
    }

    function themeWallpaper(theme) {
        const entry = THEME_BY_ID[theme] || THEME_BY_ID[DEFAULT_SETTINGS.theme];
        return entry.wallpaper;
    }

    function themeThumb(theme) {
        const entry = THEME_BY_ID[theme] || THEME_BY_ID[DEFAULT_SETTINGS.theme];
        return entry.thumb;
    }

    function themeName(theme) {
        const entry = THEME_BY_ID[theme] || THEME_BY_ID[DEFAULT_SETTINGS.theme];
        return entry.name;
    }

    function themeForBucket(bucket) {
        return BUCKET_THEMES[bucket] || DEFAULT_SETTINGS.theme;
    }

    return {
        THEMES,
        THEME_IDS,
        BACKGROUND_MODES,
        SCENE_MODES,
        PARTICLES_MODES,
        CLOCK_POSITIONS,
        DEFAULT_SETTINGS,
        migrateSettings,
        themeWallpaper,
        themeThumb,
        themeName,
        themeForBucket
    };
});
