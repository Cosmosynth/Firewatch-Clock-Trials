'use strict';

/* Applies the saved theme and background before first paint. */
(function () {
    const root = document.documentElement;
    const read = (key) => {
        try {
            return JSON.parse(localStorage.getItem(key) || 'null');
        } catch (error) {
            return null;
        }
    };

    const settings = window.FWSettings.migrateSettings(read('fw.settings.v2'), read('fw.settings.v1'));
    const phase = window.FWScene.phaseAt(
        new Date(),
        settings.backgroundMode === 'scene' ? settings.sceneMode : 'auto'
    );
    const theme = settings.backgroundMode === 'auto'
        ? window.FWSettings.themeForBucket(phase.bucket)
        : settings.theme;
    const backgroundUrl = settings.backgroundMode === 'scene'
        ? window.FWScene.frameSrc(phase.index)
        : window.FWSettings.themeWallpaper(theme);

    root.setAttribute('data-theme', theme);
    root.setAttribute('data-clock-format', settings.use24h ? '24' : '12');
    root.setAttribute('data-show-seconds', settings.showSeconds ? 'true' : 'false');
    root.setAttribute('data-show-date', settings.showDate ? 'true' : 'false');
    root.style.setProperty('--scrim', String((Number(settings.scrim) || 0) / 100));

    if (backgroundUrl) {
        const absolute = new URL(backgroundUrl, document.baseURI).href;
        root.style.setProperty('--bg-image', `url("${absolute}")`);

        const preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'image';
        preload.href = absolute;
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
