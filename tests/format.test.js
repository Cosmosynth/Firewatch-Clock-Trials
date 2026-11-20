'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const format = require('../js/format.js');

function localDate(year, month, day, hours, minutes, seconds) {
    return new Date(year, month, day, hours, minutes, seconds, 0);
}

test('pad2 pads to two digits without truncating longer values', () => {
    assert.equal(format.pad2(0), '00');
    assert.equal(format.pad2(7), '07');
    assert.equal(format.pad2(42), '42');
    assert.equal(format.pad2(123), '123');
});

test('clockParts switches between 12 and 24 hour time', () => {
    const afternoon = localDate(2026, 10, 20, 16, 5, 9);
    assert.deepEqual(format.clockParts(afternoon, false), {
        hours: '04', minutes: '05', seconds: '09', ampm: 'PM'
    });
    assert.deepEqual(format.clockParts(afternoon, true), {
        hours: '16', minutes: '05', seconds: '09', ampm: 'PM'
    });
});

test('clockParts handles midnight and noon', () => {
    assert.equal(format.clockParts(localDate(2026, 0, 1, 0, 0, 0), false).hours, '12');
    assert.equal(format.clockParts(localDate(2026, 0, 1, 0, 0, 0), false).ampm, 'AM');
    assert.equal(format.clockParts(localDate(2026, 0, 1, 12, 0, 0), false).hours, '12');
    assert.equal(format.clockParts(localDate(2026, 0, 1, 12, 0, 0), false).ampm, 'PM');
    assert.equal(format.clockParts(localDate(2026, 0, 1, 0, 0, 0), true).hours, '00');
});

test('clockText appends AM/PM only in 12 hour mode', () => {
    const date = localDate(2026, 10, 20, 16, 34, 0);
    assert.equal(format.clockText(date, false), '04:34 PM');
    assert.equal(format.clockText(date, true), '16:34');
});

test('dateText spells out the weekday and month', () => {
    assert.equal(format.dateText(localDate(2026, 10, 20, 0, 0, 0)), 'Friday, November 20');
    assert.equal(format.dateText(localDate(2026, 0, 4, 0, 0, 0)), 'Sunday, January 4');
});

test('duration renders a clamped MM:SS countdown', () => {
    assert.equal(format.duration(1500), '25:00');
    assert.equal(format.duration(59), '00:59');
    assert.equal(format.duration(0), '00:00');
    assert.equal(format.duration(-10), '00:00');
    assert.equal(format.duration(65.9), '01:05');
});

test('elapsed adds an hour field only after sixty minutes', () => {
    assert.equal(format.elapsed(0), '00:00');
    assert.equal(format.elapsed(65_000), '01:05');
    assert.equal(format.elapsed(3_599_000), '59:59');
    assert.equal(format.elapsed(3_600_000), '1:00:00');
    assert.equal(format.elapsed(3_725_000), '1:02:05');
    assert.equal(format.elapsed(-500), '00:00');
});

test('stopwatch splits minutes, seconds, and hundredths', () => {
    assert.deepEqual(format.stopwatch(0), { minutes: '00', seconds: '00', hundredths: '00' });
    assert.deepEqual(format.stopwatch(61_234), { minutes: '01', seconds: '01', hundredths: '23' });
    assert.deepEqual(format.stopwatch(3_599_990), { minutes: '59', seconds: '59', hundredths: '99' });
    assert.deepEqual(format.stopwatch(-1), { minutes: '00', seconds: '00', hundredths: '00' });
});

test('trackTime keeps unpadded minutes and falls back to 0:00', () => {
    assert.equal(format.trackTime(0), '0:00');
    assert.equal(format.trackTime(9), '0:09');
    assert.equal(format.trackTime(65.8), '1:05');
    assert.equal(format.trackTime(605), '10:05');
    assert.equal(format.trackTime(NaN), '0:00');
    assert.equal(format.trackTime(Infinity), '0:00');
    assert.equal(format.trackTime(-5), '0:00');
});
