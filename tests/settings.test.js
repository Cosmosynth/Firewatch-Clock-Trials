'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const settings = require('../js/settings.js');

test('an empty save migrates to complete defaults', () => {
    const result = settings.migrateSettings(null, null);
    assert.deepEqual(result, settings.DEFAULT_SETTINGS);
    assert.equal(result.version, 2);
    assert.equal(result.backgroundMode, 'wallpaper');
    assert.equal(result.scene, 'lake');
    assert.equal(result.sceneMode, 'auto');
    assert.equal(result.showDate, true);
});

test('legacy v1 values migrate when v2 is absent', () => {
    const result = settings.migrateSettings(null, {
        theme: 'forest-night',
        use24h: true,
        volume: 35,
        clockPos: 'top',
        pomo: { focus: 50, short: 10, long: 20 }
    });

    assert.equal(result.theme, 'forest-night');
    assert.equal(result.use24h, true);
    assert.equal(result.volume, 35);
    assert.equal(result.clockPos, 'top');
    assert.deepEqual(result.pomo, { focus: 50, short: 10, long: 20 });
});

test('v2 wins over a legacy v1 blob', () => {
    const result = settings.migrateSettings(
        { theme: 'valley', volume: 20 },
        { theme: 'night', volume: 90 }
    );
    assert.equal(result.theme, 'valley');
    assert.equal(result.volume, 20);
});

test('unknown themes, modes, and positions fall back', () => {
    const result = settings.migrateSettings({
        theme: 'not-a-theme',
        backgroundMode: 'video',
        scene: 'ocean',
        sceneMode: 'noon',
        particles: 'max',
        clockPos: 'middle',
        musicMode: 'radio'
    }, null);

    assert.equal(result.theme, 'sunset');
    assert.equal(result.backgroundMode, 'wallpaper');
    assert.equal(result.scene, 'lake');
    assert.equal(result.sceneMode, 'auto');
    assert.equal(result.particles, 'normal');
    assert.equal(result.clockPos, 'center');
    assert.equal(result.musicMode, 'ost');
});

test('numbers are clamped into their supported ranges', () => {
    const result = settings.migrateSettings({
        scrim: 95,
        volume: -20,
        pomo: { focus: 999, short: 0, long: 500 },
        ostIndex: -8,
        lofiIndex: 2.9
    }, null);

    assert.equal(result.scrim, 70);
    assert.equal(result.volume, 0);
    assert.equal(result.pomo.focus, 180);
    assert.equal(result.pomo.short, 1);
    assert.equal(result.pomo.long, 60);
    assert.equal(result.ostIndex, 0);
    assert.equal(result.lofiIndex, 2);
});

test('clockXY only survives as finite rounded coordinates', () => {
    const good = settings.migrateSettings({ clockXY: { left: 10.7, top: 20.2 } }, null);
    assert.deepEqual(good.clockXY, { left: 11, top: 20 });

    const bad = settings.migrateSettings({ clockXY: { left: 'x', top: 2 } }, null);
    assert.equal(bad.clockXY, null);
});

test('booleans require real booleans', () => {
    const result = settings.migrateSettings({
        use24h: 'yes',
        showSeconds: 1,
        showDate: false,
        pomoSoundOn: false
    }, null);

    assert.equal(result.use24h, false);
    assert.equal(result.showSeconds, false);
    assert.equal(result.showDate, false);
    assert.equal(result.pomoSoundOn, false);
});

test('unknown keys are dropped', () => {
    const result = settings.migrateSettings({ theme: 'night', __proto__: { polluted: true }, extra: 'x' }, null);
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'extra'), false);
    assert.equal(result.theme, 'night');
});

test('theme helpers resolve wallpaper, thumb, and name', () => {
    assert.equal(settings.themeWallpaper('night'), 'wallpapers/optimized/night-bg.webp');
    assert.equal(settings.themeThumb('night'), 'wallpapers/thumbs/night-bg.webp');
    assert.equal(settings.themeName('night'), 'Night');
    assert.equal(settings.themeWallpaper('missing'), settings.themeWallpaper('sunset'));
    assert.equal(settings.themeName('missing'), 'Sunset');
});

test('auto theme buckets map to four distinct themes', () => {
    assert.equal(settings.themeForBucket('dawn'), 'lakeside-sunrise');
    assert.equal(settings.themeForBucket('day'), 'valley');
    assert.equal(settings.themeForBucket('dusk'), 'sunset');
    assert.equal(settings.themeForBucket('night'), 'night');
    assert.equal(settings.themeForBucket('unknown'), 'sunset');
    assert.equal(
        new Set(['dawn', 'day', 'dusk', 'night'].map((bucket) => settings.themeForBucket(bucket))).size,
        4
    );
});

test('default settings are not mutated by migration', () => {
    settings.migrateSettings({ pomo: { focus: 90, short: 15, long: 30 }, scrim: 40 }, null);
    assert.equal(settings.DEFAULT_SETTINGS.pomo.focus, 25);
    assert.equal(settings.DEFAULT_SETTINGS.scrim, 0);
});
