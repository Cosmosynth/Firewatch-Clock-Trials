'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const scene = require('../js/scene-phase.js');

function localDate(hours, minutes) {
    return new Date(2026, 0, 1, hours, minutes, 0, 0);
}

test('the cycle is 96 frames, one every quarter hour', () => {
    assert.equal(scene.FRAMES_PER_DAY, 96);
    assert.equal(scene.MINUTES_PER_FRAME, 15);
    assert.equal(scene.SCENE_FRAMES.length, 96);
    assert.equal(scene.SCENE_FRAMES[0].label, '00:00');
    assert.equal(scene.SCENE_FRAMES[0].src, 'scene/lake/0000.webp');
    assert.equal(scene.SCENE_FRAMES[95].label, '23:45');
    assert.equal(scene.SCENE_FRAMES[95].src, 'scene/lake/2345.webp');
});

test('frameAt picks the nearest quarter hour and wraps at midnight', () => {
    assert.equal(scene.frameAt(0), 0);
    assert.equal(scene.frameAt(7 * 60 + 7), 28);
    assert.equal(scene.frameAt(7 * 60 + 8), 29);
    assert.equal(scene.frameAt(23 * 60 + 59), 0);
    assert.equal(scene.frameAt(-15), 95);
});

test('buckets follow the day and wrap at night', () => {
    assert.equal(scene.bucketAt(0), 'night');
    assert.equal(scene.bucketAt(4 * 60 + 59), 'night');
    assert.equal(scene.bucketAt(5 * 60), 'dawn');
    assert.equal(scene.bucketAt(7 * 60 + 29), 'dawn');
    assert.equal(scene.bucketAt(7 * 60 + 30), 'day');
    assert.equal(scene.bucketAt(16 * 60 + 59), 'day');
    assert.equal(scene.bucketAt(17 * 60), 'dusk');
    assert.equal(scene.bucketAt(20 * 60 + 29), 'dusk');
    assert.equal(scene.bucketAt(20 * 60 + 30), 'night');
});

test('phaseAt follows the clock in auto mode', () => {
    const phase = scene.phaseAt(localDate(19, 0), 'auto');
    assert.equal(phase.mode, 'auto');
    assert.equal(phase.auto, true);
    assert.equal(phase.index, 76);
    assert.equal(phase.bucket, 'dusk');
    assert.equal(phase.label, '19:00');
    assert.equal(phase.next, 77);
});

test('phaseAt pins a manual mood to a representative frame', () => {
    const dawn = scene.phaseAt(localDate(19, 0), 'dawn');
    assert.equal(dawn.auto, false);
    assert.equal(dawn.index, 24);
    assert.equal(dawn.label, '06:00');
    assert.equal(dawn.bucket, 'dawn');

    const night = scene.phaseAt(localDate(9, 0), 'night');
    assert.equal(night.index, 92);
    assert.equal(night.label, '23:00');
});

test('unknown modes fall back to auto instead of throwing', () => {
    assert.equal(scene.sceneModeOf('sideways'), 'auto');
    assert.equal(scene.sceneModeOf(undefined), 'auto');
    assert.equal(scene.phaseAt(localDate(12, 0), 'sideways').auto, true);
});

test('frameDistance measures the shortest wrapped forward gap', () => {
    assert.equal(scene.frameDistance(0, 2), 2);
    assert.equal(scene.frameDistance(2, 0), 94);
    assert.equal(scene.frameDistance(95, 0), 1);
    assert.equal(scene.frameDistance(0, 0), 0);
});

test('frameSrc and frameLabel wrap safely', () => {
    assert.equal(scene.frameSrc(96), 'scene/lake/0000.webp');
    assert.equal(scene.frameSrc(-1), 'scene/lake/2345.webp');
    assert.equal(scene.frameLabel(96), '00:00');
    assert.equal(scene.frameLabel(-1), '23:45');
});
