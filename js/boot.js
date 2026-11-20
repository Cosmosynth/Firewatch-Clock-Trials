'use strict';

/*
 * Applies saved theme and background preferences before the first paint.
 * Kept separate from app.js so index.html stays readable and the boot logic
 * is served from the same cached folder as the rest of the scripts.
 */
(function () {
    const root = document.documentElement;
    const read = (key) => {
        try {
            return JSON.parse(localStorage.getItem(key) || 'null');
        } catch (error) {
            return null;
        }
    };

    const settings = window.FWSettings
        ? window.FWSettings.migrateSettings(read('fw.settings.v2'), read('fw.settings.v1'))
        : Object.assign({
            theme: 'sunset',
            backgroundMode: 'wallpaper',
            sceneMode: 'auto',
            scrim: 0,
            showSeconds: false,
            showDate: true,
            use24h: false
        }, read('fw.settings.v2') || read('fw.settings.v1') || {});

    let theme = settings.theme;
    let backgroundUrl = window.FWSettings ? window.FWSettings.themeWallpaper(theme) : null;

    if (window.FWSettings && window.FWScene) {
        const phase = window.FWScene.phaseAt(
            new Date(),
            settings.backgroundMode === 'scene' ? settings.sceneMode : 'auto'
        );

        if (settings.backgroundMode === 'auto') {
            theme = window.FWSettings.themeForBucket(phase.bucket);
        }

        backgroundUrl = settings.backgroundMode === 'scene'
            ? window.FWScene.frameSrc(phase.index)
            : window.FWSettings.themeWallpaper(theme);
    }

    root.setAttribute('data-theme', theme);
    root.setAttribute('data-clock-format', settings.use24h ? '24' : '12');
    root.setAttribute('data-show-seconds', settings.showSeconds ? 'true' : 'false');
    root.setAttribute('data-show-date', settings.showDate ? 'true' : 'false');
    root.style.setProperty('--scrim', String((Number(settings.scrim) || 0) / 100));

    if (backgroundUrl) {
        root.style.setProperty('--bg-image', `url("${new URL(backgroundUrl, document.baseURI).href}")`);

        const preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'image';
        preload.href = backgroundUrl;
        document.head.appendChild(preload);
    }

    try {
        if (sessionStorage.getItem('fw-visited') === '1') {
            root.classList.add('fw-visited');
        }
    } catch (error) {
        /* Private browsing can block session storage. */
    }
})();
