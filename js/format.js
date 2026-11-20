'use strict';

/*
 * Time formatting shared by the clock, timers, and track lists. No DOM, so
 * every rule is covered by `node --test`.
 *
 * Classic script + CommonJS export, to keep `index.html` openable from disk.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.FWFormat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];

    const pad2 = (value) => String(value).padStart(2, '0');

    function clockParts(date, use24h) {
        const hours = date.getHours();
        return {
            hours: pad2(use24h ? hours : hours % 12 || 12),
            minutes: pad2(date.getMinutes()),
            seconds: pad2(date.getSeconds()),
            ampm: hours >= 12 ? 'PM' : 'AM'
        };
    }

    function clockText(date, use24h) {
        const { hours, minutes, ampm } = clockParts(date, use24h);
        return use24h ? `${hours}:${minutes}` : `${hours}:${minutes} ${ampm}`;
    }

    function dateText(date) {
        return `${DAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
    }

    /** Fixed MM:SS countdown, as used by the Pomodoro. */
    function duration(seconds) {
        const total = Math.max(0, Math.floor(seconds));
        return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
    }

    /** Elapsed MM:SS, or H:MM:SS once the stopwatch passes an hour. */
    function elapsed(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const seconds = total % 60;
        return hours > 0
            ? `${hours}:${pad2(minutes)}:${pad2(seconds)}`
            : `${pad2(minutes)}:${pad2(seconds)}`;
    }

    /** Stopwatch display parts: MM, SS, and hundredths. */
    function stopwatch(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        return {
            minutes: pad2(Math.floor(total / 60)),
            seconds: pad2(total % 60),
            hundredths: pad2(Math.floor((Math.max(0, ms) % 1000) / 10))
        };
    }

    /** Media time as M:SS; unknown durations collapse to 0:00. */
    function trackTime(seconds) {
        if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
        const total = Math.floor(seconds);
        return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
    }

    return { pad2, clockParts, clockText, dateText, duration, elapsed, stopwatch, trackTime };
});
