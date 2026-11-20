
/* =============================================================
   LOCAL STORAGE — SETTINGS (v2, migrates the old v1 blob)
   ============================================================= */
const SETTINGS_KEY = 'fw.settings.v2';
const LEGACY_SETTINGS_KEY = 'fw.settings.v1';
const POMO_KEY = 'fw.pomodoro.v1';
const RANGER_KEY = 'fw.rangerlog.v1';

const FWSettings = window.FWSettings;
const FWScene = window.FWScene;
const root = document.documentElement;

function assetUrl(path) {
    return new URL(path, document.baseURI).href;
}

function readJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
        return fallback;
    }
}

function writeJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        /* Storage can be unavailable or full; the app still works in memory. */
    }
}

const rawV2 = readJSON(SETTINGS_KEY, null);
const rawV1 = readJSON(LEGACY_SETTINGS_KEY, null);
let fwSettings = FWSettings.migrateSettings(rawV2, rawV1);

// Persist the migrated shape right away so v2 becomes the source of truth.
writeJSON(SETTINGS_KEY, fwSettings);

const THEMES = FWSettings.THEME_IDS;
let themeIndex = Math.max(0, THEMES.indexOf(fwSettings.theme));

function saveSettings(patch = {}) {
    Object.assign(fwSettings, patch);
    fwSettings = FWSettings.migrateSettings(fwSettings, null);
    writeJSON(SETTINGS_KEY, fwSettings);
    updateStorageStatus();
    return fwSettings;
}

function updateStorageStatus() {
    const el = document.getElementById('settings-storage');
    if (!el) return;

    let chars = 0;
    try {
        [SETTINGS_KEY, POMO_KEY, RANGER_KEY].forEach((key) => {
            const value = localStorage.getItem(key);
            if (value) chars += key.length + value.length;
        });
    } catch (error) {
        chars = 0;
    }

    el.textContent = chars
        ? `Saved in this browser only · ${chars < 1024 ? '<1' : Math.round(chars / 1024)} KB`
        : 'Saved in this browser only.';
}

/* Cached theme color for the particle canvas (avoids getComputedStyle per frame). */
let particleColor = 'rgba(255, 180, 100, 0.6)';

/* =============================================================
   WELCOME SCREEN
   ============================================================= */
const welcomeOverlay = document.getElementById('welcome-overlay');
const welcomeEnter = document.getElementById('welcome-enter');
const dashboard = document.getElementById('dashboard');
let welcomeDismissed = false;
let welcomeTimer = null;

function dismissWelcome() {
    if (welcomeDismissed || !welcomeOverlay) return;
    welcomeDismissed = true;
    window.clearTimeout(welcomeTimer);
    try {
        sessionStorage.setItem('fw-visited', '1');
    } catch (error) {
        /* Ignore private-mode storage errors. */
    }
    welcomeOverlay.classList.add('hidden');
    welcomeOverlay.setAttribute('aria-hidden', 'true');
    welcomeOverlay.inert = true;
    if (dashboard) dashboard.inert = false;
    window.setTimeout(() => {
        welcomeOverlay.style.display = 'none';
    }, 900);
}

function welcomeIsVisible() {
    return !!welcomeOverlay && !welcomeDismissed;
}

let alreadyVisited = false;
try {
    alreadyVisited = sessionStorage.getItem('fw-visited') === '1';
} catch (error) {
    alreadyVisited = false;
}

if (alreadyVisited) {
    welcomeDismissed = true;
    if (welcomeOverlay) {
        welcomeOverlay.style.display = 'none';
        welcomeOverlay.setAttribute('aria-hidden', 'true');
        welcomeOverlay.inert = true;
    }
} else if (welcomeOverlay) {
    // Keep the dashboard out of the tab order until the intro is dismissed.
    if (dashboard) dashboard.inert = true;

    welcomeOverlay.addEventListener('click', dismissWelcome);
    if (welcomeEnter) {
        welcomeEnter.addEventListener('click', (event) => {
            event.stopPropagation();
            dismissWelcome();
        });
        requestAnimationFrame(() => welcomeEnter.focus());
    }

    welcomeTimer = window.setTimeout(dismissWelcome, 4500);

    document.addEventListener('keydown', (event) => {
        if (!welcomeIsVisible()) return;
        if (event.key === 'Tab') return;
        // Let Enter/Space on the button follow its normal click path.
        if (event.target === welcomeEnter && (event.key === 'Enter' || event.key === ' ')) return;
        event.stopPropagation();
        event.preventDefault();
        dismissWelcome();
    }, true);
}



/* =============================================================
   CLOCK
   ============================================================= */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

const elHours = document.getElementById('clock-hours');
const elMinutes = document.getElementById('clock-minutes');
const elSeconds = document.getElementById('clock-seconds');
const elDate = document.getElementById('clock-date');
const elAmPm = document.getElementById('clock-ampm');

let use24h = !!fwSettings.use24h;
const TAB_TITLE_SUFFIX = 'Firewatch';

function updateTabTitle(now) {
    const h = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const time = use24h
        ? `${String(h).padStart(2, '0')}:${minutes}`
        : `${String(h % 12 || 12).padStart(2, '0')}:${minutes} ${h >= 12 ? 'PM' : 'AM'}`;
    const nextTitle = `${time} · ${TAB_TITLE_SUFFIX}`;

    if (document.title !== nextTitle) {
        document.title = nextTitle;
    }
}

function updateClock() {
    const now = new Date();
    let h = now.getHours();

    if (!use24h) {
        const ampm = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        elAmPm.textContent = ampm;
    }

    elHours.textContent = String(h).padStart(2, '0');
    elMinutes.textContent = String(now.getMinutes()).padStart(2, '0');
    if (elSeconds) elSeconds.textContent = String(now.getSeconds()).padStart(2, '0');
    if (elDate) elDate.textContent = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;
    updateTabTitle(now);
}

updateClock();
setInterval(updateClock, 1000);

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateClock();
});

/* =============================================================
   12/24 HOUR FORMAT TOGGLE
   ============================================================= */
const format12 = document.getElementById('format-12');
const format24 = document.getElementById('format-24');
const formatSlider = document.getElementById('format-slider');

function setClockFormat(is24, options = {}) {
    const { persist = true, animate = true } = options;
    use24h = is24;

    // Update active label
    format12.classList.toggle('active', !is24);
    format24.classList.toggle('active', is24);
    format12.setAttribute('aria-checked', String(!is24));
    format24.setAttribute('aria-checked', String(is24));
    format12.tabIndex = is24 ? -1 : 0;
    format24.tabIndex = is24 ? 0 : -1;

    // Slide the indicator
    formatSlider.classList.toggle('right', is24);

    // Show/hide AM-PM
    elAmPm.classList.toggle('hidden-ampm', is24);
    document.documentElement.setAttribute('data-clock-format', is24 ? '24' : '12');

    if (persist) saveSettings({ use24h: is24 });

    const settingsFormat = document.getElementById('settings-format');
    if (settingsFormat) settingsFormat.value = is24 ? '24' : '12';

    if (!animate) {
        updateClock();
        return;
    }

    // Smooth transition on the clock digits
    const clockEl = document.getElementById('clock-container');
    clockEl.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
    clockEl.style.opacity = '0.6';
    clockEl.style.transform = 'scale(0.97)';
    setTimeout(() => {
        updateClock();
        clockEl.style.opacity = '1';
        clockEl.style.transform = 'scale(1)';
        // Let the clock's own transition take over again.
        setTimeout(() => {
            if (!clockEl.classList.contains('clock-fixed')) clockEl.style.transition = '';
        }, 320);
    }, 150);
}

format12.addEventListener('click', () => setClockFormat(false));
format24.addEventListener('click', () => setClockFormat(true));
document.getElementById('clock-format-toggle').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setClockFormat(false);
        format12.focus();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setClockFormat(true);
        format24.focus();
    }
});

/* =============================================================
   THEME
   ============================================================= */
let currentDomTheme = root.getAttribute('data-theme') || fwSettings.theme;

function updateThemeColor() {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (accent) meta.setAttribute('content', accent);
}

function applyDomTheme(theme) {
    currentDomTheme = theme;
    root.setAttribute('data-theme', theme);
    updateThemeColor();
    refreshParticleColor();
    if (typeof window.__fwRedrawParticles === 'function') {
        window.__fwRedrawParticles();
    }
}

function chooseTheme(theme, options = {}) {
    const { persist = true, forceWallpaper = true } = options;
    const id = THEMES.includes(theme) ? theme : 'sunset';
    themeIndex = THEMES.indexOf(id);

    if (!persist) {
        applyDomTheme(id);
        return;
    }

    const patch = { theme: id };
    if (forceWallpaper) patch.backgroundMode = 'wallpaper';
    saveSettings(patch);
    applyDomTheme(id);
    refreshBackground({ snap: false });
    syncSettingsUI();
}

function cycleTheme() {
    chooseTheme(THEMES[(themeIndex + 1) % THEMES.length]);
}

/* =============================================================
   CLOCK POSITION
   ============================================================= */
const POSITIONS = ['center', 'top', 'bottom-left'];
let posIndex = Math.max(0, POSITIONS.indexOf(fwSettings.clockPos));

if (dashboard) {
    dashboard.setAttribute('data-clock-pos', POSITIONS[posIndex] || 'center');
}

function setClockPosition(position) {
    if (!POSITIONS.includes(position) || !dashboard) return;
    posIndex = POSITIONS.indexOf(position);
    dashboard.setAttribute('data-clock-pos', position);
    saveSettings({ clockPos: position, clockXY: null });

    // Clear any manual drag when switching presets.
    if (typeof window.__resetClockPosition === 'function') {
        window.__resetClockPosition();
    }
    syncSettingsUI();
}

function cycleClockPosition() {
    setClockPosition(POSITIONS[(posIndex + 1) % POSITIONS.length]);
}

/* =============================================================
   CLOCK DRAG — freely reposition the clock anywhere
   ============================================================= */
(function () {
    const clockEl = document.getElementById('clock-container');
    const DEAD_ZONE = 6;
    const MARGIN = 8;
    let isDragging = false;
    let dragStarted = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let pointerId = null;

    function clampPosition(left, top) {
        const maxLeft = Math.max(MARGIN, window.innerWidth - clockEl.offsetWidth - MARGIN);
        const maxTop = Math.max(MARGIN, window.innerHeight - clockEl.offsetHeight - MARGIN);
        return {
            left: Math.min(Math.max(MARGIN, left), maxLeft),
            top: Math.min(Math.max(MARGIN, top), maxTop)
        };
    }

    function placeFixed(left, top) {
        const position = clampPosition(left, top);
        clockEl.classList.add('clock-fixed');
        clockEl.style.left = `${position.left}px`;
        clockEl.style.top = `${position.top}px`;
        return position;
    }

    function savePosition() {
        if (!clockEl.classList.contains('clock-fixed')) return;
        const rect = clockEl.getBoundingClientRect();
        saveSettings({
            clockXY: {
                left: Math.round(rect.left),
                top: Math.round(rect.top)
            }
        });
        syncSettingsUI();
    }

    function resetClockPosition() {
        clockEl.classList.remove('clock-fixed', 'clock-dragging');
        clockEl.style.left = '';
        clockEl.style.top = '';
        clockEl.style.transition = '';
        saveSettings({ clockXY: null });
        syncSettingsUI();
    }

    function onPointerDown(e) {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest('button, input, a')) return;

        const rect = clockEl.getBoundingClientRect();
        origLeft = rect.left;
        origTop = rect.top;
        startX = e.clientX;
        startY = e.clientY;
        isDragging = true;
        dragStarted = false;
        pointerId = e.pointerId;

        try {
            clockEl.setPointerCapture(e.pointerId);
        } catch (error) {
            /* Pointer capture is a progressive enhancement. */
        }
        e.preventDefault();
    }

    function onPointerMove(e) {
        if (!isDragging || e.pointerId !== pointerId) return;

        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (!dragStarted) {
            if (Math.abs(dx) < DEAD_ZONE && Math.abs(dy) < DEAD_ZONE) return;
            dragStarted = true;
            clockEl.classList.add('clock-fixed', 'clock-dragging');
            clockEl.style.transition = 'none';
        }

        placeFixed(origLeft + dx, origTop + dy);
    }

    function finishDrag(e) {
        if (!isDragging) return;
        if (e && e.pointerId !== undefined && pointerId !== null && e.pointerId !== pointerId) {
            return;
        }

        isDragging = false;
        clockEl.classList.remove('clock-dragging');
        if (pointerId !== null) {
            try {
                clockEl.releasePointerCapture(pointerId);
            } catch (error) {
                /* Already released. */
            }
        }
        pointerId = null;

        if (dragStarted) savePosition();
        dragStarted = false;
    }

    function restoreClockPosition() {
        const position = fwSettings.clockXY;
        if (!position || !Number.isFinite(position.left) || !Number.isFinite(position.top)) {
            return;
        }
        placeFixed(position.left, position.top);
        requestAnimationFrame(() => placeFixed(position.left, position.top));
    }

    clockEl.addEventListener('pointerdown', onPointerDown);
    clockEl.addEventListener('pointermove', onPointerMove);
    clockEl.addEventListener('pointerup', finishDrag);
    clockEl.addEventListener('pointercancel', finishDrag);
    clockEl.addEventListener('dblclick', resetClockPosition);

    window.addEventListener('resize', () => {
        if (!clockEl.classList.contains('clock-fixed')) return;
        const rect = clockEl.getBoundingClientRect();
        placeFixed(rect.left, rect.top);
        savePosition();
    });

    window.__resetClockPosition = resetClockPosition;
    window.__restoreClockPosition = restoreClockPosition;
})();

/* =============================================================
   PANEL TOGGLE LOGIC
   ============================================================= */
const panels = {
    pomodoro: document.getElementById('pomodoro-panel'),
    stopwatch: document.getElementById('stopwatch-panel'),
    music: document.getElementById('music-panel'),
    ranger: document.getElementById('ranger-panel'),
};

function setPanelVisibility(name, visible) {
    const panel = panels[name];
    if (!panel) return;
    panel.classList.toggle('visible', visible);
    panel.setAttribute('aria-hidden', String(!visible));
    panel.inert = !visible;
}

function closeAllPanels() {
    Object.keys(panels).forEach((name) => setPanelVisibility(name, false));
    document.querySelectorAll('.toolbar-btn').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-expanded', 'false');
    });
    document.body.classList.remove('panel-open');
}

function togglePanel(name) {
    const panel = panels[name];
    const btn = document.getElementById('btn-' + name);
    if (!panel || !btn) return;
    const isVisible = panel.classList.contains('visible');

    // Close all panels
    closeAllPanels();

    if (!isVisible) {
        setPanelVisibility(name, true);
        btn.classList.add('active');
        btn.setAttribute('aria-expanded', 'true');
        document.body.classList.add('panel-open');
    }
}

document.querySelectorAll('.toolbar-btn').forEach(btn => {
    btn.setAttribute('aria-expanded', 'false');
    const name = btn.id.replace('btn-', '');
    if (panels[name]) btn.setAttribute('aria-controls', panels[name].id);
});

document.getElementById('btn-pomodoro').addEventListener('click', () => togglePanel('pomodoro'));
document.getElementById('btn-stopwatch').addEventListener('click', () => togglePanel('stopwatch'));
document.getElementById('btn-music').addEventListener('click', () => togglePanel('music'));
document.getElementById('btn-ranger').addEventListener('click', () => togglePanel('ranger'));

/* --- Close panels on tap outside / tap overlay --- */
document.addEventListener('click', (e) => {
    // Keep panels open while using settings, the toolbar, dialogs, or bottom-right controls.
    if (e.target.closest('.panel') || e.target.closest('.toolbar-btn') ||
        e.target.closest('.toolbar') || e.target.closest('.bottom-right-controls') ||
        e.target.closest('.settings-area') || e.target.closest('.info-overlay') ||
        e.target.closest('dialog')) return;
    closeAllPanels();
});

/* =============================================================
   SWIPE-DOWN-TO-DISMISS (mobile bottom-sheet panels)
   ============================================================= */
(function () {
    let startY = 0;
    let currentY = 0;
    let panelEl = null;
    let isDragging = false;
    const THRESHOLD = 80; // px to trigger dismiss
    const HANDLE_HEIGHT = 48; // the sheet handle lives in this top region

    function getVisiblePanel() {
        return document.querySelector('.panel.visible');
    }

    document.addEventListener('touchstart', (e) => {
        // Only on mobile-width screens
        if (window.innerWidth > 480) return;
        const panel = getVisiblePanel();
        if (!panel) return;

        const touch = e.touches[0];
        const panelRect = panel.getBoundingClientRect();
        const touchYInPanel = touch.clientY - panelRect.top;

        // Only start from the drag handle so lists and controls keep scrolling normally.
        if (touchYInPanel <= HANDLE_HEIGHT && !e.target.closest('button, input, a')) {
            startY = touch.clientY;
            currentY = startY;
            panelEl = panel;
        }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!panelEl) return;
        const touch = e.touches[0];
        currentY = touch.clientY;
        const dy = currentY - startY;

        // Only allow downward drag
        if (dy > 5) {
            if (!isDragging) {
                isDragging = true;
                panelEl.classList.add('swiping');
            }
            // Translate the panel down, with slight resistance
            const dampened = dy * 0.85;
            panelEl.style.transform = `translateY(${dampened}px)`;
        }
    }, { passive: true });

    function finishSwipe() {
        if (!panelEl) return;
        const panel = panelEl;
        const dy = currentY - startY;

        panel.classList.remove('swiping');

        if (isDragging && dy > THRESHOLD) {
            // Dismiss — animate out then close
            panel.style.transition = 'transform 0.3s cubic-bezier(.4,0,.2,1)';
            panel.style.transform = 'translateY(100%)';
            setTimeout(() => {
                closeAllPanels();
                panel.style.transition = '';
                panel.style.transform = '';
                if (panelEl === panel) panelEl = null;
            }, 300);
        } else {
            // Snap back
            panel.style.transition = 'transform 0.25s cubic-bezier(.4,0,.2,1)';
            panel.style.transform = '';
            setTimeout(() => {
                panel.style.transition = '';
            }, 250);
            panelEl = null;
        }

        isDragging = false;
        startY = 0;
        currentY = 0;
    }

    document.addEventListener('touchend', finishSwipe);
    document.addEventListener('touchcancel', finishSwipe);
})();

/* =============================================================
   RANGER LOG (CHECKLIST)
   ============================================================= */
const rangerListEl = document.getElementById('ranger-list');
const rangerCountEl = document.getElementById('ranger-count');
const rangerEmptyEl = document.getElementById('ranger-empty');
const rangerInput = document.getElementById('ranger-input');
const rangerAddForm = document.getElementById('ranger-add-form');
const rangerAddBtn = document.getElementById('ranger-add-btn');
const rangerClearBtn = document.getElementById('ranger-clear');

function createRangerId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }
    return `ranger-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeRangerItem(item) {
    return {
        id: String(item.id || createRangerId()),
        text: String(item.text || '').slice(0, 160),
        done: !!item.done,
        createdAt: Number(item.createdAt) || Date.now(),
        completedAt: item.completedAt || null
    };
}

function loadRangerItems() {
    const stored = readJSON(RANGER_KEY, null);
    const items = Array.isArray(stored) ? stored : (stored && Array.isArray(stored.items) ? stored.items : []);
    return items.map(normalizeRangerItem).filter(item => item.text.length > 0);
}

let rangerItems = loadRangerItems();

function saveRangerItems() {
    writeJSON(RANGER_KEY, { items: rangerItems, updatedAt: Date.now() });
}

function updateRangerSummary() {
    const total = rangerItems.length;
    const done = rangerItems.filter(item => item.done).length;
    rangerCountEl.textContent = `${done} / ${total}`;
    rangerEmptyEl.hidden = total > 0;
    rangerClearBtn.disabled = done === 0;
    rangerClearBtn.style.opacity = done === 0 ? '0.4' : '';
    rangerClearBtn.style.pointerEvents = done === 0 ? 'none' : '';
}

function renderRangerLog() {
    rangerListEl.textContent = '';

    rangerItems.forEach(item => {
        const li = document.createElement('li');
        li.className = 'ranger-item' + (item.done ? ' done' : '');

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'ranger-check';
        checkbox.id = `ranger-item-${item.id}`;
        checkbox.checked = item.done;
        checkbox.setAttribute(
            'aria-label',
            `${item.done ? 'Mark as not done' : 'Mark as done'}: ${item.text}`
        );
        checkbox.addEventListener('change', () => {
            item.done = checkbox.checked;
            item.completedAt = item.done ? Date.now() : null;
            li.classList.toggle('done', item.done);
            checkbox.setAttribute(
                'aria-label',
                `${item.done ? 'Mark as not done' : 'Mark as done'}: ${item.text}`
            );
            saveRangerItems();
            updateRangerSummary();
        });

        const label = document.createElement('label');
        label.className = 'ranger-text';
        label.htmlFor = checkbox.id;
        label.textContent = item.text;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'ranger-delete';
        remove.textContent = '\u00d7';
        remove.setAttribute('aria-label', `Delete task: ${item.text}`);
        remove.addEventListener('click', () => {
            rangerItems = rangerItems.filter(entry => entry.id !== item.id);
            saveRangerItems();
            renderRangerLog();
        });

        li.append(checkbox, label, remove);
        rangerListEl.appendChild(li);
    });

    updateRangerSummary();
}

function addRangerItem() {
    const text = rangerInput.value.trim().slice(0, 160);
    if (!text) return;

    rangerItems.unshift({
        id: createRangerId(),
        text,
        done: false,
        createdAt: Date.now(),
        completedAt: null
    });

    rangerInput.value = '';
    rangerAddBtn.disabled = true;
    saveRangerItems();
    renderRangerLog();
    rangerInput.focus();
}

rangerAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addRangerItem();
});

rangerInput.addEventListener('input', () => {
    rangerAddBtn.disabled = rangerInput.value.trim().length === 0;
});

rangerClearBtn.addEventListener('click', () => {
    rangerItems = rangerItems.filter(item => !item.done);
    saveRangerItems();
    renderRangerLog();
});

window.addEventListener('storage', (e) => {
    if (e.key !== RANGER_KEY) return;
    rangerItems = loadRangerItems();
    renderRangerLog();
});

rangerAddBtn.disabled = true;
renderRangerLog();

/* =============================================================
   POMODORO TIMER
   ============================================================= */
const POMO_FOCUS_MIN = Math.min(180, Math.max(1, parseInt(fwSettings.pomo.focus, 10) || 25));
const POMO_SHORT_MIN = Math.min(60, Math.max(1, parseInt(fwSettings.pomo.short, 10) || 5));
const POMO_LONG_MIN = Math.min(60, Math.max(1, parseInt(fwSettings.pomo.long, 10) || 15));

let POMO_FOCUS = POMO_FOCUS_MIN * 60;
let POMO_BREAK = POMO_SHORT_MIN * 60;
let POMO_LONG_BREAK = POMO_LONG_MIN * 60;
let pomoTime = POMO_FOCUS;
let pomoRunning = false;
let pomoInterval = null;
let pomoEndAt = null;
let pomoIsFocus = true;
let pomoSessions = 0;
let pomoSoundOn = fwSettings.pomoSoundOn !== false;
const pomoDisplay = document.getElementById('pomo-display');
const pomoLabel = document.getElementById('pomo-label');
const pomoRing = document.getElementById('pomo-ring-fill');
const pomoStartBtn = document.getElementById('pomo-start');
const pomoResetBtn = document.getElementById('pomo-reset');
const pomoApplyBtn = document.getElementById('pomo-apply-custom');
const runningPomoEl = document.getElementById('running-pomodoro');
const pomoCircumference = 2 * Math.PI * 42;
const POMO_TICK_MS = 250;

pomoRing.style.strokeDasharray = pomoCircumference;

/* --- Web Audio chime (singleton context, resumed on first gesture) --- */
let pomoAudioCtx = null;

function getPomoAudioCtx() {
    if (pomoAudioCtx) return pomoAudioCtx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
        pomoAudioCtx = new AudioCtor();
    } catch (error) {
        pomoAudioCtx = null;
    }
    return pomoAudioCtx;
}

function unlockPomoAudio() {
    const ctx = getPomoAudioCtx();
    if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => { });
    }
}

function playPomoChime() {
    if (!pomoSoundOn) return;
    const ctx = getPomoAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
        ctx.resume().catch(() => { });
    }

    try {
        const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 — major chord
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            const startAt = ctx.currentTime + i * 0.18;
            gain.gain.setValueAtTime(0, startAt);
            gain.gain.linearRampToValueAtTime(0.18, startAt + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.8);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(startAt);
            osc.stop(startAt + 0.8);
        });
    } catch (e) {
        console.warn('Audio chime error:', e);
    }
}

document.addEventListener('pointerdown', unlockPomoAudio, { once: true });
document.addEventListener('keydown', unlockPomoAudio, { once: true });

/* --- Sound toggle --- */
const pomoSoundBtn = document.getElementById('pomo-sound-toggle');
const SOUND_ON_SVG = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" />';
const SOUND_OFF_SVG = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />';

function syncPomoSoundButton() {
    pomoSoundBtn.querySelector('svg').innerHTML = pomoSoundOn ? SOUND_ON_SVG : SOUND_OFF_SVG;
    pomoSoundBtn.title = pomoSoundOn ? 'Sound On' : 'Sound Off';
    pomoSoundBtn.setAttribute('aria-pressed', String(pomoSoundOn));
    pomoSoundBtn.setAttribute('aria-label', pomoSoundOn ? 'Turn timer sound off' : 'Turn timer sound on');
    pomoSoundBtn.classList.toggle('muted', !pomoSoundOn);
}

pomoSoundBtn.addEventListener('click', () => {
    pomoSoundOn = !pomoSoundOn;
    saveSettings({ pomoSoundOn });
    syncPomoSoundButton();
});

syncPomoSoundButton();

/* --- Settings panel toggle --- */
const pomoSettingsToggle = document.getElementById('pomo-settings-toggle');
const pomoCustomSettings = document.getElementById('pomo-custom-settings');
let pomoSettingsOpen = false;

pomoSettingsToggle.addEventListener('click', () => {
    pomoSettingsOpen = !pomoSettingsOpen;
    pomoCustomSettings.classList.toggle('open', pomoSettingsOpen);
    pomoSettingsToggle.classList.toggle('active', pomoSettingsOpen);
});

/* --- Stepper buttons (+/-) --- */
document.querySelectorAll('.pomo-stepper').forEach(btn => {
    btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        const dir = parseInt(btn.dataset.dir);
        let val = parseInt(input.value) + dir;
        val = Math.max(parseInt(input.min), Math.min(parseInt(input.max), val));
        input.value = val;
    });
});

/* --- Presets --- */
function clampMinutes(value, min, max, fallback) {
    const parsed = parseInt(value, 10);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
}

function totalForPhase() {
    if (pomoIsFocus) return POMO_FOCUS;
    return (pomoSessions % 4 === 0 && pomoSessions > 0) ? POMO_LONG_BREAK : POMO_BREAK;
}

function phaseLabel() {
    if (pomoIsFocus) return 'Focus Session';
    return (pomoSessions % 4 === 0 && pomoSessions > 0) ? 'Long Break' : 'Short Break';
}

function syncPomoStartButton() {
    if (pomoRunning) {
        pomoStartBtn.textContent = 'Pause';
    } else if (pomoTime > 0 && pomoTime < totalForPhase()) {
        pomoStartBtn.textContent = 'Resume';
    } else {
        pomoStartBtn.textContent = 'Start';
    }
}

function syncPomoControlsDisabled() {
    document.querySelectorAll('.pomo-preset').forEach(btn => {
        btn.disabled = pomoRunning;
        btn.title = pomoRunning ? 'Pause the timer to change presets' : '';
    });
    pomoApplyBtn.disabled = pomoRunning;
}

function syncPresetButtons() {
    const focus = parseInt(fwSettings.pomo.focus, 10);
    const short = parseInt(fwSettings.pomo.short, 10);
    const long = parseInt(fwSettings.pomo.long, 10);
    document.querySelectorAll('.pomo-preset').forEach(btn => {
        const matches = parseInt(btn.dataset.focus, 10) === focus &&
            parseInt(btn.dataset.short, 10) === short &&
            parseInt(btn.dataset.long, 10) === long;
        btn.classList.toggle('active', matches);
    });
}

function persistPomoState() {
    writeJSON(POMO_KEY, {
        isFocus: pomoIsFocus,
        sessions: pomoSessions,
        running: pomoRunning,
        endAt: pomoEndAt,
        remaining: pomoTime,
        updatedAt: Date.now()
    });
}

function applyPomoTimes(focusMin, shortMin, longMin) {
    if (pomoRunning) return false; // never change a session in progress

    POMO_FOCUS = clampMinutes(focusMin, 1, 180, 25) * 60;
    POMO_BREAK = clampMinutes(shortMin, 1, 60, 5) * 60;
    POMO_LONG_BREAK = clampMinutes(longMin, 1, 60, 15) * 60;
    pomoIsFocus = true;
    pomoTime = POMO_FOCUS;
    pomoSessions = 0;
    pomoEndAt = null;
    pomoLabel.textContent = 'Focus Session';

    // Keep the custom inputs and settings in sync.
    document.getElementById('pomo-custom-focus').value = POMO_FOCUS / 60;
    document.getElementById('pomo-custom-short').value = POMO_BREAK / 60;
    document.getElementById('pomo-custom-long').value = POMO_LONG_BREAK / 60;
    saveSettings({
        pomo: {
            focus: POMO_FOCUS / 60,
            short: POMO_BREAK / 60,
            long: POMO_LONG_BREAK / 60
        }
    });

    updatePomoDisplay();
    updatePomoDots();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    syncPresetButtons();
    persistPomoState();
    return true;
}

document.querySelectorAll('.pomo-preset').forEach(btn => {
    btn.addEventListener('click', () => {
        if (pomoRunning) return;
        applyPomoTimes(
            parseInt(btn.dataset.focus, 10),
            parseInt(btn.dataset.short, 10),
            parseInt(btn.dataset.long, 10)
        );
    });
});

/* --- Apply custom --- */
pomoApplyBtn.addEventListener('click', () => {
    if (pomoRunning) return;

    const focusMin = clampMinutes(document.getElementById('pomo-custom-focus').value, 1, 180, 25);
    const shortMin = clampMinutes(document.getElementById('pomo-custom-short').value, 1, 60, 5);
    const longMin = clampMinutes(document.getElementById('pomo-custom-long').value, 1, 60, 15);

    document.getElementById('pomo-custom-focus').value = focusMin;
    document.getElementById('pomo-custom-short').value = shortMin;
    document.getElementById('pomo-custom-long').value = longMin;

    applyPomoTimes(focusMin, shortMin, longMin);

    // Close settings
    pomoSettingsOpen = false;
    pomoCustomSettings.classList.remove('open');
    pomoSettingsToggle.classList.remove('active');
});

/* --- Display update --- */
function updatePomoHomeDisplay() {
    if (!runningPomoEl) return;
    const active = pomoRunning || (pomoTime > 0 && pomoTime < totalForPhase());
    runningPomoEl.hidden = !active;
    if (!active) return;

    const m = Math.floor(Math.max(0, pomoTime) / 60);
    const s = Math.max(0, pomoTime) % 60;
    const text = `Pomodoro ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (runningPomoEl.textContent !== text) {
        runningPomoEl.textContent = text;
    }
}

function updatePomoDisplay() {
    const m = Math.floor(Math.max(0, pomoTime) / 60);
    const s = Math.max(0, pomoTime) % 60;
    pomoDisplay.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    const total = totalForPhase();
    const progress = total > 0 ? 1 - (pomoTime / total) : 0;
    pomoRing.style.strokeDashoffset = pomoCircumference * (1 - Math.max(0, Math.min(1, progress)));
    updatePomoHomeDisplay();
}

function updatePomoDots() {
    const dots = document.querySelectorAll('.pomo-dot');
    let filled = pomoSessions % 4;
    if (!pomoIsFocus && pomoSessions > 0 && pomoSessions % 4 === 0) {
        filled = 4; // show a completed four-session cycle during a long break
    }
    dots.forEach((dot, i) => {
        dot.classList.toggle('filled', i < filled);
    });
}

function tickPomo() {
    if (!pomoRunning || !pomoEndAt) return;
    const remainingMs = pomoEndAt - Date.now();
    const remaining = Math.max(0, Math.ceil(remainingMs / 1000));

    if (remaining !== pomoTime) {
        pomoTime = remaining;
        updatePomoDisplay();
    }

    if (remainingMs <= 0) {
        completePomoPhase();
    }
}

function startPomoTicker() {
    window.clearInterval(pomoInterval);
    pomoInterval = window.setInterval(tickPomo, POMO_TICK_MS);
}

function completePomoPhase(silent = false) {
    window.clearInterval(pomoInterval);
    pomoInterval = null;
    pomoRunning = false;
    pomoEndAt = null;
    pomoTime = 0;
    updatePomoDisplay();

    if (!silent) {
        playPomoChime();
        // Flash the ring for visual feedback
        pomoRing.style.stroke = '#fff';
        setTimeout(() => { pomoRing.style.stroke = ''; }, 600);
    }

    if (pomoIsFocus) {
        pomoSessions++;
        pomoIsFocus = false;
    } else {
        pomoIsFocus = true;
    }

    pomoTime = totalForPhase();
    pomoLabel.textContent = phaseLabel();
    updatePomoDisplay();
    updatePomoDots();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    persistPomoState();
}

function startPomo() {
    if (pomoTime <= 0) pomoTime = totalForPhase();
    pomoRunning = true;
    pomoEndAt = Date.now() + pomoTime * 1000;
    startPomoTicker();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    updatePomoHomeDisplay();
    persistPomoState();
}

function pausePomo() {
    if (!pomoRunning) return;
    pomoTime = Math.max(0, Math.ceil((pomoEndAt - Date.now()) / 1000));
    pomoRunning = false;
    pomoEndAt = null;
    window.clearInterval(pomoInterval);
    pomoInterval = null;

    if (pomoTime <= 0) {
        completePomoPhase();
        return;
    }

    updatePomoDisplay();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    persistPomoState();
}

/* --- Start / Pause --- */
pomoStartBtn.addEventListener('click', () => {
    if (pomoRunning) {
        pausePomo();
    } else {
        startPomo();
    }
});

/* --- Reset --- */
pomoResetBtn.addEventListener('click', () => {
    window.clearInterval(pomoInterval);
    pomoInterval = null;
    pomoRunning = false;
    pomoEndAt = null;
    pomoIsFocus = true;
    pomoTime = POMO_FOCUS;
    pomoSessions = 0;
    pomoLabel.textContent = 'Focus Session';
    updatePomoDisplay();
    updatePomoDots();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    persistPomoState();
});

/* --- Restore a session after a reload --- */
function restorePomodoro() {
    const saved = readJSON(POMO_KEY, null);

    if (saved && typeof saved === 'object') {
        pomoIsFocus = saved.isFocus !== false;
        pomoSessions = Math.max(0, parseInt(saved.sessions, 10) || 0);
        pomoLabel.textContent = phaseLabel();

        if (saved.running && Number.isFinite(saved.endAt)) {
            const remainingMs = saved.endAt - Date.now();
            if (remainingMs > 0) {
                pomoRunning = true;
                pomoEndAt = saved.endAt;
                pomoTime = Math.ceil(remainingMs / 1000);
                startPomoTicker();
            } else {
                // The session finished while the page was closed.
                pomoTime = 0;
                updatePomoDisplay();
                completePomoPhase(true);
            }
        } else {
            const remaining = parseInt(saved.remaining, 10);
            pomoTime = Number.isFinite(remaining)
                ? Math.max(0, Math.min(totalForPhase(), remaining))
                : totalForPhase();
        }
    }

    updatePomoDisplay();
    updatePomoDots();
    syncPomoStartButton();
    syncPomoControlsDisabled();
    syncPresetButtons();
    persistPomoState();
}

updatePomoDisplay();

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tickPomo();
});


/* =============================================================
   STOPWATCH
   ============================================================= */
let swTime = 0;
let swRunning = false;
let swInterval = null;
let swLaps = [];
const swDisplay = document.getElementById('sw-display');
const swLapsList = document.getElementById('sw-laps');
const runningSwEl = document.getElementById('running-stopwatch');

function formatSW(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}<span style="font-size:1.4rem;opacity:0.5">.${String(cs).padStart(2, '0')}</span>`;
}

function formatSWText(ms) {
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateSWDisplay() {
    swDisplay.innerHTML = formatSW(swTime);
}

function updateSwHomeDisplay(force = false) {
    if (!runningSwEl) return;
    const active = swRunning || swTime > 0;
    runningSwEl.hidden = !active;
    if (!active) return;

    const text = `Stopwatch ${formatSWText(swTime)}`;
    if (force || runningSwEl.textContent !== text) {
        runningSwEl.textContent = text;
    }
}

document.getElementById('sw-start').addEventListener('click', function () {
    if (swRunning) {
        clearInterval(swInterval);
        swRunning = false;
        this.textContent = 'Resume';
        updateSwHomeDisplay(true);
    } else {
        swRunning = true;
        this.textContent = 'Pause';
        const startAt = Date.now() - swTime;
        swInterval = setInterval(() => {
            swTime = Date.now() - startAt;
            updateSWDisplay();
            updateSwHomeDisplay();
        }, 30);
        updateSwHomeDisplay(true);
    }
});

document.getElementById('sw-lap').addEventListener('click', () => {
    if (swTime > 0) {
        swLaps.push(swTime);
        const lapEl = document.createElement('div');
        lapEl.style.padding = '0.15rem 0';
        lapEl.style.borderBottom = '1px solid var(--widget-border)';
        lapEl.textContent = `Lap ${swLaps.length}: ${String(Math.floor(swTime / 60000)).padStart(2, '0')}:${String(Math.floor((swTime % 60000) / 1000)).padStart(2, '0')}.${String(Math.floor((swTime % 1000) / 10)).padStart(2, '0')}`;
        swLapsList.prepend(lapEl);
    }
});

document.getElementById('sw-reset').addEventListener('click', () => {
    clearInterval(swInterval);
    swRunning = false;
    swTime = 0;
    swLaps = [];
    swLapsList.innerHTML = '';
    document.getElementById('sw-start').textContent = 'Start';
    updateSWDisplay();
    updateSwHomeDisplay(true);
});

/* =============================================================
   FIREWATCH OST PLAYER
   ============================================================= */
const OST_TRACKS = [
    { file: 'ost/01. Prologue.mp3', title: 'Prologue' },
    { file: 'ost/02. Stay in Your Tower and Watch.mp3', title: 'Stay in Your Tower and Watch' },
    { file: 'ost/03. Something\'s Wrong.mp3', title: "Something's Wrong" },
    { file: 'ost/04. Beartooth Point.mp3', title: 'Beartooth Point' },
    { file: 'ost/05. North Backcountry.mp3', title: 'North Backcountry' },
    { file: 'ost/06. Camp Approach.mp3', title: 'Camp Approach' },
    { file: 'ost/07. Canyon Sunset.mp3', title: 'Canyon Sunset' },
    { file: 'ost/08. Calm After the Storm.mp3', title: 'Calm After the Storm' },
    { file: 'ost/09. Conversation, Interrupted.mp3', title: 'Conversation, Interrupted' },
    { file: 'ost/10. Cottonwood Hike.mp3', title: 'Cottonwood Hike' },
    { file: 'ost/11. New Equipment.mp3', title: 'New Equipment' },
    { file: 'ost/12. Infiltration.mp3', title: 'Infiltration' },
    { file: 'ost/13. Exfiltration.mp3', title: 'Exfiltration' },
    { file: 'ost/14. Hidden Away.mp3', title: 'Hidden Away' },
    { file: 'ost/15. An Unfortunate Discovery.mp3', title: 'An Unfortunate Discovery' },
    { file: 'ost/16. Shoshone Overlook.mp3', title: 'Shoshone Overlook' },
    { file: 'ost/17. Thorofare Hike.mp3', title: 'Thorofare Hike' },
    { file: 'ost/18. Catching Up.mp3', title: 'Catching Up' },
    { file: 'ost/19. Ol\' Shoshone.mp3', title: "Ol' Shoshone" },
    { file: 'ost/Firewatch (2016) End Credits - I\'d Rather Go Blind by Etta James.mp3', title: "I'd Rather Go Blind — Etta James" },
];

const ostAudio = new Audio();
ostAudio.preload = 'none';
let ostCurrentIndex = Math.min(
    OST_TRACKS.length - 1,
    Math.max(0, parseInt(fwSettings.ostIndex, 10) || 0)
);
let ostIsPlaying = false;
let ostShuffleOn = false;
let ostRepeatMode = 0; // 0 = off, 1 = all, 2 = one
let ostShuffleQueue = [];
let ostShufflePos = -1;

// DOM refs
const ostPlayBtn = document.getElementById('ost-play');
const ostPlayIcon = document.getElementById('ost-play-icon');
const ostPrevBtn = document.getElementById('ost-prev');
const ostNextBtn = document.getElementById('ost-next');
const ostShuffleBtn = document.getElementById('ost-shuffle');
const ostRepeatBtn = document.getElementById('ost-repeat');
const ostTrackName = document.getElementById('ost-track-name');
const ostTrackNumber = document.getElementById('ost-track-number');
const ostTimeCurrent = document.getElementById('ost-time-current');
const ostTimeTotal = document.getElementById('ost-time-total');
const ostProgressBar = document.getElementById('ost-progress-bar');
const ostProgressFill = document.getElementById('ost-progress-fill');
const ostProgressThumb = document.getElementById('ost-progress-thumb');
const ostVisualizer = document.getElementById('ost-visualizer');
const volumeSlider = document.getElementById('volume-slider');
const ostMusicBars = ostVisualizer.querySelectorAll('.music-bar');
const ostTracklistToggle = document.getElementById('ost-tracklist-toggle');
const tracklistToggleText = document.getElementById('tracklist-toggle-text');
const ostTracklist = document.getElementById('ost-tracklist');
const lofiTracklist = document.getElementById('lofi-tracklist');

const PLAY_SVG = '<polygon points="6,3 20,12 6,21" />';
const PAUSE_SVG = '<rect x="5" y="3" width="5" height="18" rx="1" /><rect x="14" y="3" width="5" height="18" rx="1" />';

// --- Build track list UI ---
OST_TRACKS.forEach((track, idx) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ost-tracklist-item';
    item.dataset.index = String(idx);
    item.setAttribute('aria-label', `Play ${track.title}`);
    item.innerHTML = `<span class="ost-tl-num">${String(idx + 1).padStart(2, '0')}</span><span class="ost-tl-title">${track.title}</span>`;
    item.addEventListener('click', () => { loadTrack(idx); playTrack(); });
    ostTracklist.appendChild(item);
});

// --- Tracklist toggle ---
let tracklistOpen = false;
ostTracklistToggle.addEventListener('click', () => {
    tracklistOpen = !tracklistOpen;
    ostTracklist.classList.toggle('open', tracklistOpen);
    lofiTracklist.classList.toggle('open', tracklistOpen);
    ostTracklistToggle.classList.toggle('open', tracklistOpen);
});

// --- Helpers ---
function formatTime(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

function highlightTracklistItem() {
    ostTracklist.querySelectorAll('.ost-tracklist-item').forEach((el, i) => {
        const active = i === ostCurrentIndex;
        el.classList.toggle('active', active);
        if (active) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
    });
}

function generateShuffleQueue() {
    ostShuffleQueue = [...Array(OST_TRACKS.length).keys()];
    // Fisher-Yates shuffle
    for (let i = ostShuffleQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ostShuffleQueue[i], ostShuffleQueue[j]] = [ostShuffleQueue[j], ostShuffleQueue[i]];
    }
    // Place current track at front
    const curIdx = ostShuffleQueue.indexOf(ostCurrentIndex);
    if (curIdx > 0) {
        [ostShuffleQueue[0], ostShuffleQueue[curIdx]] = [ostShuffleQueue[curIdx], ostShuffleQueue[0]];
    }
    ostShufflePos = 0;
}

// --- Load & Play ---
function loadTrack(index) {
    if (!Number.isFinite(index) || index < 0 || index >= OST_TRACKS.length) return;
    ostCurrentIndex = index;
    const track = OST_TRACKS[index];
    ostAudio.src = track.file;
    ostTrackName.textContent = track.title;
    ostTrackNumber.textContent = `${index + 1} / ${OST_TRACKS.length}`;
    ostTimeCurrent.textContent = '0:00';
    ostTimeTotal.textContent = '0:00';
    ostProgressFill.style.width = '0%';
    ostProgressThumb.style.left = '0%';
    ostProgressBar.setAttribute('aria-valuenow', '0');
    highlightTracklistItem();
    saveSettings({ ostIndex: index });

    // Sync top-left widget if in OST mode
    if (musicMode === 'ost') {
        lofiStatusText.textContent = ostIsPlaying ? 'Now Playing' : 'Paused';
        updateTrackNameDisplay(track.title);
    }
}

function playTrack() {
    ostAudio.play().then(() => {
        ostIsPlaying = true;
        ostPlayIcon.innerHTML = PAUSE_SVG;
        ostMusicBars.forEach(b => b.classList.add('playing'));

        // Sync top-left widget
        if (musicMode === 'ost') {
            lofiStatusText.textContent = "Now Playing";
            lofiWidget.classList.add('playing');
        }
    }).catch(e => console.warn('Audio play error:', e));
}

function pauseTrack() {
    ostAudio.pause();
    ostIsPlaying = false;
    ostPlayIcon.innerHTML = PLAY_SVG;
    ostMusicBars.forEach(b => b.classList.remove('playing'));

    // Sync top-left widget
    if (musicMode === 'ost') {
        lofiStatusText.textContent = "Paused";
        lofiWidget.classList.remove('playing');
    }
}

function nextTrack() {
    if (musicMode === 'lofi') {
        let nextIdx = lofiCurrentIndex + 1;
        if (nextIdx >= LOFI_STATIONS.length) nextIdx = 0;
        loadLofiStation(nextIdx);
        if (lofiIsPlaying) playLofi();
        return;
    }

    let nextIdx;
    if (ostShuffleOn) {
        ostShufflePos++;
        if (ostShufflePos >= ostShuffleQueue.length) {
            if (ostRepeatMode >= 1) {
                generateShuffleQueue();
                ostShufflePos = ostShuffleQueue.length > 1 ? 1 : 0;
            } else {
                pauseTrack();
                return;
            }
        }
        nextIdx = ostShuffleQueue[ostShufflePos];
    } else {
        nextIdx = ostCurrentIndex + 1;
        if (nextIdx >= OST_TRACKS.length) {
            if (ostRepeatMode >= 1) {
                nextIdx = 0;
            } else {
                pauseTrack();
                return;
            }
        }
    }
    loadTrack(nextIdx);
    playTrack();
}

function prevTrack() {
    if (musicMode === 'lofi') {
        let prevIdx = lofiCurrentIndex - 1;
        if (prevIdx < 0) prevIdx = LOFI_STATIONS.length - 1;
        loadLofiStation(prevIdx);
        if (lofiIsPlaying) playLofi();
        return;
    }

    // If more than 3 seconds in, restart current track
    if (ostAudio.currentTime > 3) {
        ostAudio.currentTime = 0;
        return;
    }
    let prevIdx;
    if (ostShuffleOn) {
        if (!ostShuffleQueue.length) generateShuffleQueue();
        ostShufflePos--;
        if (ostShufflePos < 0) ostShufflePos = ostShuffleQueue.length - 1;
        prevIdx = ostShuffleQueue[ostShufflePos];
    } else {
        prevIdx = ostCurrentIndex - 1;
        if (prevIdx < 0) prevIdx = OST_TRACKS.length - 1;
    }
    loadTrack(prevIdx);
    playTrack();
}

// --- Event Listeners ---
// ostPlayBtn listener moved to dual-mode handler below

ostNextBtn.addEventListener('click', nextTrack);
ostPrevBtn.addEventListener('click', prevTrack);

// Shuffle toggle
ostShuffleBtn.addEventListener('click', () => {
    ostShuffleOn = !ostShuffleOn;
    ostShuffleBtn.classList.toggle('active', ostShuffleOn);
    if (ostShuffleOn) generateShuffleQueue();
});

// Repeat toggle: off → all → one → off
ostRepeatBtn.addEventListener('click', () => {
    ostRepeatMode = (ostRepeatMode + 1) % 3;
    ostRepeatBtn.classList.toggle('active', ostRepeatMode > 0);
    ostRepeatBtn.classList.toggle('repeat-one', ostRepeatMode === 2);
    // Visual feedback
    if (ostRepeatMode === 0) ostRepeatBtn.title = 'Repeat: Off';
    else if (ostRepeatMode === 1) ostRepeatBtn.title = 'Repeat: All';
    else ostRepeatBtn.title = 'Repeat: One';
});

// Track ended — auto-advance
ostAudio.addEventListener('ended', () => {
    if (ostRepeatMode === 2) {
        ostAudio.currentTime = 0;
        playTrack();
    } else {
        nextTrack();
    }
});

// Progress update
ostAudio.addEventListener('timeupdate', () => {
    if (!ostAudio.duration) return;
    const pct = (ostAudio.currentTime / ostAudio.duration) * 100;
    ostProgressFill.style.width = `${pct}%`;
    ostProgressThumb.style.left = `${pct}%`;
    ostTimeCurrent.textContent = formatTime(ostAudio.currentTime);
    ostProgressBar.setAttribute('aria-valuenow', String(Math.round(pct)));
});

ostAudio.addEventListener('loadedmetadata', () => {
    ostTimeTotal.textContent = formatTime(ostAudio.duration);
});

// Seeking via progress bar — pointer events cover mouse, touch, and pen
let ostSeeking = false;

function seekFromPointer(e) {
    const rect = ostProgressBar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (ostAudio.duration && Number.isFinite(ostAudio.duration)) {
        ostAudio.currentTime = pct * ostAudio.duration;
        ostProgressFill.style.width = `${pct * 100}%`;
        ostProgressThumb.style.left = `${pct * 100}%`;
        ostTimeCurrent.textContent = formatTime(ostAudio.currentTime);
        ostProgressBar.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
    }
}

ostProgressBar.addEventListener('pointerdown', (e) => {
    if (!ostAudio.duration || !Number.isFinite(ostAudio.duration)) return;
    ostSeeking = true;
    try {
        ostProgressBar.setPointerCapture(e.pointerId);
    } catch (error) {
        /* Optional capture. */
    }
    seekFromPointer(e);
    e.preventDefault();
});

ostProgressBar.addEventListener('pointermove', (e) => {
    if (ostSeeking) seekFromPointer(e);
});

function endSeek(e) {
    if (!ostSeeking) return;
    ostSeeking = false;
    try {
        ostProgressBar.releasePointerCapture(e.pointerId);
    } catch (error) {
        /* Already released. */
    }
}

ostProgressBar.addEventListener('pointerup', endSeek);
ostProgressBar.addEventListener('pointercancel', endSeek);

ostProgressBar.addEventListener('keydown', (e) => {
    if (!ostAudio.duration || !Number.isFinite(ostAudio.duration)) return;
    const step = e.shiftKey ? 30 : 5;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        ostAudio.currentTime = Math.max(0, ostAudio.currentTime - step);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        ostAudio.currentTime = Math.min(ostAudio.duration, ostAudio.currentTime + step);
    } else if (e.key === 'Home') {
        e.preventDefault();
        ostAudio.currentTime = 0;
    } else if (e.key === 'End') {
        e.preventDefault();
        ostAudio.currentTime = ostAudio.duration;
    }
});

// Volume — saved and shared by OST and radio
function applyVolume(value, persist = false) {
    const parsed = parseInt(value, 10);
    const volume = Math.min(100, Math.max(0, Number.isFinite(parsed) ? parsed : 60));
    volumeSlider.value = volume;
    const normalized = volume / 100;
    ostAudio.volume = normalized;
    lofiAudio.volume = normalized;
    volumeSlider.setAttribute('aria-valuenow', String(volume));
    volumeSlider.setAttribute('aria-valuetext', `${volume}%`);
    if (persist) saveSettings({ volume });
}

volumeSlider.addEventListener('input', () => {
    applyVolume(volumeSlider.value, true);
});

/* =============================================================
   LOFI RADIO (Direct HTML5 Audio Stream)
   ============================================================= */
const LOFI_STATIONS = [
    { title: 'Lofi Girl (Community Relay)', file: 'https://play.streamafrica.net/lofiradio' },
    { title: 'Laut.FM | Lofi 24/7', file: 'https://lofi.stream.laut.fm/lofi' },
    { title: "Dr Dick's Dub Shack", file: 'https://streamer.radio.co/s0635c8b0d/listen' },
    { title: 'Zeno FM | Study Lofi', file: 'https://stream.zeno.fm/f3wvbbqmdg8uv' },
    { title: 'Zeno FM | Chill Beats', file: 'https://stream.zeno.fm/0r0xa792kwzuv' },
    { title: 'FluxFM | Chillhop', file: 'https://channels.fluxfm.de/chillhop/externalembedflxhp/stream.mp3' },
    { title: 'Nightride FM | Chillsynth', file: 'https://stream.nightride.fm/chillsynth.m4a' },
    { title: 'SomaFM | Secret Agent', file: 'https://ice1.somafm.com/secretagent-128-aac' },
    { title: 'SomaFM | Deep Space One', file: 'https://ice1.somafm.com/deepspaceone-128-aac' },
    { title: 'SomaFM | Groove Salad', file: 'https://ice1.somafm.com/groovesalad-256-mp3' },
    { title: 'SomaFM | Drone Zone', file: 'https://ice1.somafm.com/dronezone-256-mp3' },
    { title: 'SomaFM | DEF CON Radio', file: 'https://ice1.somafm.com/defcon-128-aac' },
    { title: 'SomaFM | Space Station', file: 'https://ice1.somafm.com/spacestation-128-aac' },
    { title: 'SomaFM | Vaporwaves', file: 'https://ice1.somafm.com/vaporwaves-128-aac' },
    { title: 'SomaFM | Synphaera', file: 'https://ice1.somafm.com/synphaera-128-aac' },
    { title: 'Exclusively Pink Floyd', file: 'https://streaming.exclusive.radio/er/pinkfloyd/icecast.audio' },
    { title: 'Exclusively Pink Floyd | Hits', file: 'https://streaming.exclusive.radio/er/pinkfloydhits/icecast.audio' },
    { title: 'Radio Paradise | Mellow Mix', file: 'https://stream.radioparadise.com/mellow-flac' }
];

let lofiCurrentIndex = Math.min(
    LOFI_STATIONS.length - 1,
    Math.max(0, parseInt(fwSettings.lofiIndex, 10) || 0)
);
const lofiAudio = new Audio();
lofiAudio.preload = 'none';
let lofiIsPlaying = false;
let lofiFailures = 0;
let lofiFailureAt = 0;
let lofiBufferTimer = null;
let lofiPlayToken = 0;
let musicMode = 'ost'; // 'ost' or 'lofi'

// DOM Elements
const modeOstBtn = document.getElementById('mode-ost');
const modeLofiBtn = document.getElementById('mode-lofi');
const lofiWidget = document.getElementById('lofi-widget');
const lofiStatusText = document.getElementById('lofi-status');
const lofiTrackName = document.getElementById('lofi-track-name');
const lofiTrackNameDup = document.getElementById('lofi-track-name-dup'); // The duplicate span for looping
const musicPanelTitle = document.getElementById('music-panel-title');

// Helper to update both spans for the seamless marquee
function updateTrackNameDisplay(text) {
    if (lofiTrackName) lofiTrackName.textContent = text;
    if (lofiTrackNameDup) lofiTrackNameDup.textContent = text;
}

// --- Build Lofi track list UI ---
LOFI_STATIONS.forEach((station, idx) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'ost-tracklist-item'; // Reuse class for styling
    item.dataset.index = String(idx);
    item.setAttribute('aria-label', `Play ${station.title}`);
    item.innerHTML = `<span class="ost-tl-num">${String(idx + 1).padStart(2, '0')}</span><span class="ost-tl-title">${station.title}</span>`;
    item.addEventListener('click', () => {
        if (musicMode !== 'lofi') return;
        loadLofiStation(idx);
        playLofi();
    });
    lofiTracklist.appendChild(item);
});

function highlightLofiItem() {
    lofiTracklist.querySelectorAll('.ost-tracklist-item').forEach((el, i) => {
        const active = i === lofiCurrentIndex;
        el.classList.toggle('active', active);
        if (active) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
    });
}
// Init highlight
highlightLofiItem();

function loadLofiStation(index) {
    if (!Number.isFinite(index) || index < 0 || index >= LOFI_STATIONS.length) return;
    lofiPlayToken++;
    lofiCurrentIndex = index;
    const station = LOFI_STATIONS[index];
    lofiAudio.src = station.file;
    highlightLofiItem();
    saveSettings({ lofiIndex: index });

    if (musicMode === 'lofi') {
        lofiStatusText.textContent = lofiIsPlaying ? 'Live Now' : 'Radio Ready';
        updateTrackNameDisplay(station.title);
    }
}

function markLofiPlaying() {
    window.clearTimeout(lofiBufferTimer);
    lofiFailures = 0;
    lofiIsPlaying = true;

    if (musicMode === 'lofi') {
        lofiStatusText.textContent = 'Live Now';
        lofiWidget.classList.add('playing');
        ostPlayIcon.innerHTML = PAUSE_SVG;
        ostMusicBars.forEach(b => b.classList.add('playing'));
        updateTrackNameDisplay(LOFI_STATIONS[lofiCurrentIndex].title);
    }
}

function handleLofiFailure(message) {
    // The error event and the rejected play promise can both fire for one failure.
    const now = Date.now();
    if (now - lofiFailureAt < 1200) return;
    lofiFailureAt = now;

    window.clearTimeout(lofiBufferTimer);
    lofiFailures++;
    lofiIsPlaying = false;
    lofiWidget.classList.remove('playing');
    ostMusicBars.forEach(b => b.classList.remove('playing'));
    ostPlayIcon.innerHTML = PLAY_SVG;

    if (musicMode !== 'lofi') return;

    const station = LOFI_STATIONS[lofiCurrentIndex];
    lofiStatusText.textContent = message;
    updateTrackNameDisplay(`${station ? station.title : 'Station'} — unavailable`);

    // Try the next station twice, then let the user choose.
    if (lofiFailures <= 2 && LOFI_STATIONS.length > 1) {
        const token = lofiPlayToken;
        window.setTimeout(() => {
            if (token !== lofiPlayToken || musicMode !== 'lofi') return;
            loadLofiStation((lofiCurrentIndex + 1) % LOFI_STATIONS.length);
            playLofi();
        }, 900);
    } else {
        lofiStatusText.textContent = 'Stream offline — pick another station';
    }
}

function playLofi() {
    if (!lofiAudio.src) loadLofiStation(lofiCurrentIndex);
    const token = ++lofiPlayToken;

    if (musicMode === 'lofi') {
        lofiStatusText.textContent = 'Connecting...';
    }

    const playPromise = lofiAudio.play();
    if (playPromise && typeof playPromise.then === 'function') {
        playPromise
            .then(() => {
                if (token === lofiPlayToken) markLofiPlaying();
            })
            .catch(() => {
                if (token === lofiPlayToken) handleLofiFailure('Stream offline');
            });
    }
}

function pauseLofi() {
    lofiPlayToken++;
    window.clearTimeout(lofiBufferTimer);
    lofiAudio.pause();
    lofiIsPlaying = false;
    lofiStatusText.textContent = 'Paused';
    lofiWidget.classList.remove('playing');
    ostPlayIcon.innerHTML = PLAY_SVG;
    ostMusicBars.forEach(b => b.classList.remove('playing'));
}

lofiAudio.addEventListener('playing', markLofiPlaying);

lofiAudio.addEventListener('waiting', () => {
    if (musicMode !== 'lofi' || !lofiIsPlaying) return;
    lofiStatusText.textContent = 'Buffering...';
    window.clearTimeout(lofiBufferTimer);
    lofiBufferTimer = window.setTimeout(() => handleLofiFailure('Stream stalled'), 15000);
});

lofiAudio.addEventListener('error', () => {
    if (musicMode !== 'lofi') return;
    handleLofiFailure('Stream offline');
});

lofiAudio.addEventListener('stalled', () => {
    if (musicMode !== 'lofi' || !lofiIsPlaying) return;
    lofiStatusText.textContent = 'Buffering...';
});

// --- Mode switching ---
function setMusicMode(mode, persist = true) {
    musicMode = mode === 'lofi' ? 'lofi' : 'ost';
    const isLofi = musicMode === 'lofi';

    modeOstBtn.classList.toggle('active', !isLofi);
    modeLofiBtn.classList.toggle('active', isLofi);
    musicPanelTitle.textContent = isLofi ? 'Lofi Live Radio' : 'Firewatch OST';
    document.getElementById('music-panel').classList.toggle('lofi-mode', isLofi);

    if (tracklistToggleText) {
        tracklistToggleText.textContent = isLofi ? 'Station List' : 'Track List';
    }

    // Only one audio source should ever be playing.
    if (isLofi && ostIsPlaying) pauseTrack();
    if (!isLofi && lofiIsPlaying) pauseLofi();

    if (isLofi) {
        ostPlayIcon.innerHTML = lofiIsPlaying ? PAUSE_SVG : PLAY_SVG;
        ostMusicBars.forEach(b => b.classList.toggle('playing', lofiIsPlaying));
        lofiStatusText.textContent = lofiIsPlaying ? 'Live Now' : 'Radio Ready';
        updateTrackNameDisplay(LOFI_STATIONS[lofiCurrentIndex].title);
        lofiWidget.classList.toggle('playing', lofiIsPlaying);
    } else {
        ostPlayIcon.innerHTML = ostIsPlaying ? PAUSE_SVG : PLAY_SVG;
        ostMusicBars.forEach(b => b.classList.toggle('playing', ostIsPlaying));
        lofiStatusText.textContent = ostIsPlaying
            ? 'Now Playing'
            : (ostAudio.currentTime > 0 ? 'Paused' : 'Ready');
        const track = OST_TRACKS[ostCurrentIndex];
        if (track) updateTrackNameDisplay(track.title);
        lofiWidget.classList.toggle('playing', ostIsPlaying);
    }

    if (persist) saveSettings({ musicMode });
}

modeOstBtn.addEventListener('click', () => setMusicMode('ost'));
modeLofiBtn.addEventListener('click', () => setMusicMode('lofi'));

// Overriding main play button for dual mode
ostPlayBtn.addEventListener('click', () => {
    if (musicMode === 'ost') {
        if (!ostAudio.src || ostAudio.src === window.location.href) {
            loadTrack(0);
            if (ostShuffleOn) generateShuffleQueue();
            playTrack();
        } else if (ostIsPlaying) {
            pauseTrack();
        } else {
            playTrack();
        }
    } else {
        if (lofiIsPlaying) {
            pauseLofi();
        } else {
            loadLofiStation(lofiCurrentIndex);
            playLofi();
        }
    }
});

/* =============================================================
   FIREFLY PARTICLE SYSTEM
   ============================================================= */
const canvas = document.getElementById('particle-canvas');
const ctx = canvas.getContext('2d');
let particles = [];
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = reduceMotionQuery.matches;
const PARTICLE_COUNTS = { off: 0, subtle: 14, normal: 35 };
let particleMode = FWSettings.PARTICLES_MODES.includes(fwSettings.particles)
    ? fwSettings.particles
    : 'normal';

function refreshParticleColor() {
    const color = getComputedStyle(document.documentElement)
        .getPropertyValue('--particle-color')
        .trim();
    if (color) particleColor = color;
}

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', () => {
    resizeCanvas();
    if (reduceMotion && particleMode !== 'off') drawParticles(false);
});

class Firefly {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2.5 + 1;
        this.speedX = (Math.random() - 0.5) * 0.4;
        this.speedY = (Math.random() - 0.5) * 0.3;
        this.opacity = 0;
        this.targetOpacity = Math.random() * 0.6 + 0.2;
        this.fadeSpeed = Math.random() * 0.008 + 0.003;
        this.fadingIn = true;
        this.life = Math.random() * 400 + 200;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;

        if (this.fadingIn) {
            this.opacity += this.fadeSpeed;
            if (this.opacity >= this.targetOpacity) this.fadingIn = false;
        } else {
            this.life--;
            if (this.life <= 0) {
                this.opacity -= this.fadeSpeed * 2;
                if (this.opacity <= 0) this.reset();
            }
        }
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = particleColor.replace(/[\d.]+\)$/, `${this.opacity})`);
        ctx.shadowBlur = this.size * 6;
        ctx.shadowColor = particleColor.replace(/[\d.]+\)$/, `${this.opacity * 0.8})`);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

function drawParticles(update = true) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (particleMode === 'off') return;
    particles.forEach(p => {
        if (update) p.update();
        p.draw();
    });
}

function applyParticleMode(mode, options = {}) {
    const { redraw = true } = options;
    particleMode = FWSettings.PARTICLES_MODES.includes(mode) ? mode : 'normal';
    const target = PARTICLE_COUNTS[particleMode];

    while (particles.length < target) particles.push(new Firefly());
    if (particles.length > target) particles.length = target;
    particles.forEach(p => {
        if (p.opacity <= 0) p.opacity = p.targetOpacity;
    });

    if (redraw) drawParticles(false);
}

function animateParticles() {
    if (particleMode !== 'off' && !reduceMotion && !document.hidden) {
        drawParticles(true);
    }
    requestAnimationFrame(animateParticles);
}

refreshParticleColor();
window.__fwRedrawParticles = () => {
    if (reduceMotion && particleMode !== 'off') drawParticles(false);
};

applyParticleMode(particleMode, { redraw: false });

if (reduceMotion) {
    // Respect reduced motion: draw a calm, static field of fireflies.
    particles.forEach(p => { p.opacity = p.targetOpacity; });
    drawParticles(false);
} else {
    animateParticles();
}

if (typeof reduceMotionQuery.addEventListener === 'function') {
    reduceMotionQuery.addEventListener('change', (event) => {
        reduceMotion = event.matches;
        if (reduceMotion && particleMode !== 'off') {
            particles.forEach(p => { p.opacity = p.targetOpacity; });
            drawParticles(false);
        }
    });
}

/* =============================================================
   BACKGROUND CONTROLLER
   Two opaque layers crossfade, so only the current and next image
   are ever fetched. The 96-frame lake uses the same mechanism.
   ============================================================= */
const bgLayers = Array.from(document.querySelectorAll('.bg-layer'));
let activeBgLayer = 0;
let currentBgUrl = null;
let bgSwapToken = 0;
let sceneFrameIndex = null;
let autoThemeBucket = null;

function phaseForBackground() {
    // `sceneMode` pins the lake. Auto mode always follows the real clock.
    const sceneMode = fwSettings.backgroundMode === 'scene' ? fwSettings.sceneMode : 'auto';
    return FWScene.phaseAt(new Date(), sceneMode);
}

function initBackground(url) {
    if (!bgLayers.length || !url) return;
    const absolute = assetUrl(url);
    bgSwapToken++;
    bgLayers.forEach((layer, index) => {
        layer.style.transition = 'none';
        layer.style.backgroundImage = index === 0 ? `url("${absolute}")` : 'none';
        layer.style.opacity = index === 0 ? '1' : '0';
        layer.style.zIndex = index === 0 ? '2' : '1';
    });
    activeBgLayer = 0;
    currentBgUrl = url;
    root.style.setProperty('--bg-image', `url("${absolute}")`);
}

function setBackground(url, options = {}) {
    if (!bgLayers.length || !url) return;

    const { snap = false, duration = 800 } = options;
    if (url === currentBgUrl) return;

    const token = ++bgSwapToken;

    const swap = () => {
        if (token !== bgSwapToken) return;

        const absolute = assetUrl(url);
        const nextIndex = 1 - activeBgLayer;
        const nextLayer = bgLayers[nextIndex];
        const oldLayer = bgLayers[activeBgLayer];
        const fade = snap || reduceMotion ? 0 : Math.max(250, duration);

        nextLayer.style.transition = 'none';
        nextLayer.style.backgroundImage = `url("${absolute}")`;
        nextLayer.style.zIndex = '3';
        nextLayer.style.opacity = '0';
        oldLayer.style.zIndex = '2';
        oldLayer.style.opacity = '1';

        // Force a style flush so the fade always starts from opacity 0.
        void nextLayer.offsetWidth;

        if (fade) {
            nextLayer.style.transition = `opacity ${fade}ms ease-in-out`;
            oldLayer.style.transition = `opacity ${fade}ms ease-in-out`;
        } else {
            nextLayer.style.transition = 'none';
            oldLayer.style.transition = 'none';
        }

        nextLayer.style.opacity = '1';
        oldLayer.style.opacity = '0';

        activeBgLayer = nextIndex;
        currentBgUrl = url;
        root.style.setProperty('--bg-image', `url("${absolute}")`);

        window.setTimeout(() => {
            if (token !== bgSwapToken) return;
            nextLayer.style.zIndex = '2';
            oldLayer.style.zIndex = '1';
            nextLayer.style.transition = '';
            oldLayer.style.transition = '';
        }, fade + 80);
    };

    if (snap || reduceMotion) {
        swap();
        return;
    }

    // Wait for the image before fading, otherwise the layer flashes empty.
    const preload = new Image();
    preload.onload = swap;
    preload.onerror = swap;
    preload.src = assetUrl(url);
}

function refreshBackground(options = {}) {
    if (!bgLayers.length) return;
    const { snap = false, initial = false } = options;
    const phase = phaseForBackground();
    const mode = fwSettings.backgroundMode;

    const theme = mode === 'auto' ? FWSettings.themeForBucket(phase.bucket) : fwSettings.theme;
    if (currentDomTheme !== theme) applyDomTheme(theme);

    const url = mode === 'scene'
        ? FWScene.frameSrc(phase.index)
        : FWSettings.themeWallpaper(theme);

    sceneFrameIndex = phase.index;
    autoThemeBucket = phase.bucket;

    if (initial) initBackground(url);
    else setBackground(url, { snap });
}

function tickBackground() {
    if (!bgLayers.length || document.hidden) return;
    const mode = fwSettings.backgroundMode;
    if (mode === 'wallpaper') return;

    const phase = phaseForBackground();

    if (mode === 'scene') {
        if (phase.index === sceneFrameIndex) return;
        const jump = sceneFrameIndex === null
            ? 0
            : FWScene.frameDistance(sceneFrameIndex, phase.index);
        // A large jump means the tab slept or the clock changed: snap instead
        // of spending nine seconds fading through the wrong part of the day.
        const snap = jump === 0 || jump > 2;
        sceneFrameIndex = phase.index;
        setBackground(FWScene.frameSrc(phase.index), {
            snap,
            duration: snap ? 0 : 9000
        });
        return;
    }

    // Auto theme: four wallpaper moods, changed at the bucket boundaries.
    if (phase.bucket === autoThemeBucket) return;
    autoThemeBucket = phase.bucket;
    const theme = FWSettings.themeForBucket(phase.bucket);
    applyDomTheme(theme);
    setBackground(FWSettings.themeWallpaper(theme), { duration: 1200 });
}

/* =============================================================
   SETTINGS DIALOG
   ============================================================= */
const settingsDialog = document.getElementById('settings-dialog');
const settingsCloseBtn = document.getElementById('settings-close');
const themeGrid = document.getElementById('theme-grid');
const settingsThemeBlock = document.getElementById('settings-theme-block');
const settingsSceneBlock = document.getElementById('settings-scene-block');
const settingsScrim = document.getElementById('settings-scrim');
const settingsScrimValue = document.getElementById('settings-scrim-value');
const settingsFormat = document.getElementById('settings-format');
const settingsSeconds = document.getElementById('settings-seconds');
const settingsDate = document.getElementById('settings-date');
const settingsMusicMode = document.getElementById('settings-music-mode');
const settingsChime = document.getElementById('settings-chime');
const settingsResetClockXY = document.getElementById('settings-reset-clockxy');
const settingsStorage = document.getElementById('settings-storage');
const settingsImportFile = document.getElementById('settings-import-file');
let lastFocusedBeforeSettings = null;

function buildThemeGrid() {
    if (!themeGrid) return;
    themeGrid.textContent = '';

    FWSettings.THEMES.forEach((theme) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-card';
        button.dataset.themeId = theme.id;
        button.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-label', `Use the ${theme.name} theme`);

        const image = document.createElement('img');
        image.src = theme.thumb;
        image.alt = '';
        image.width = 320;
        image.height = 180;
        image.loading = 'lazy';
        image.decoding = 'async';

        const label = document.createElement('span');
        label.textContent = theme.name;

        button.append(image, label);
        button.addEventListener('click', () => chooseTheme(theme.id));
        themeGrid.appendChild(button);
    });
}

function setBackgroundMode(mode) {
    if (!FWSettings.BACKGROUND_MODES.includes(mode)) return;
    const previous = fwSettings.backgroundMode;
    const patch = { backgroundMode: mode };

    // Leaving auto freezes the mood that was on screen as the new theme.
    if (previous === 'auto' && mode !== 'auto') {
        const phase = FWScene.phaseAt(new Date(), 'auto');
        patch.theme = FWSettings.themeForBucket(phase.bucket);
    }

    saveSettings(patch);
    refreshBackground({ snap: false });
    syncSettingsUI();
}

function setSceneMode(mode) {
    if (!FWScene.SCENE_MODES.some((entry) => entry.id === mode)) return;
    saveSettings({ sceneMode: mode });
    if (fwSettings.backgroundMode === 'scene') {
        refreshBackground({ snap: true });
    }
    syncSettingsUI();
}

function syncSettingsUI() {
    if (!settingsDialog) return;

    document.querySelectorAll('#settings-bg-modes [data-bg-mode]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.bgMode === fwSettings.backgroundMode));
    });

    document.querySelectorAll('#settings-particles [data-particles]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.particles === fwSettings.particles));
    });

    document.querySelectorAll('#scene-mode-row [data-scene-mode]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.sceneMode === fwSettings.sceneMode));
    });

    document.querySelectorAll('#settings-clock-pos [data-pos]').forEach((button) => {
        const pressed = !fwSettings.clockXY && button.dataset.pos === fwSettings.clockPos;
        button.setAttribute('aria-pressed', String(pressed));
    });

    if (themeGrid) {
        themeGrid.querySelectorAll('[data-theme-id]').forEach((button) => {
            const pressed = fwSettings.backgroundMode === 'wallpaper' &&
                button.dataset.themeId === fwSettings.theme;
            button.setAttribute('aria-pressed', String(pressed));
        });
    }

    if (settingsThemeBlock) settingsThemeBlock.hidden = fwSettings.backgroundMode !== 'wallpaper';
    if (settingsSceneBlock) settingsSceneBlock.hidden = fwSettings.backgroundMode !== 'scene';

    if (settingsScrim) settingsScrim.value = String(fwSettings.scrim);
    if (settingsScrimValue) settingsScrimValue.textContent = `${fwSettings.scrim}%`;
    if (settingsFormat) settingsFormat.value = fwSettings.use24h ? '24' : '12';
    if (settingsSeconds) settingsSeconds.checked = !!fwSettings.showSeconds;
    if (settingsDate) settingsDate.checked = !!fwSettings.showDate;
    if (settingsMusicMode) settingsMusicMode.value = fwSettings.musicMode;
    if (settingsChime) settingsChime.checked = fwSettings.pomoSoundOn !== false;
    if (settingsResetClockXY) settingsResetClockXY.disabled = !fwSettings.clockXY;

    updateStorageStatus();
}

function openSettings() {
    if (!settingsDialog) return;
    lastFocusedBeforeSettings = document.activeElement;
    closeAllPanels();
    if (typeof closeInfo === 'function') closeInfo();
    syncSettingsUI();
    if (!settingsDialog.open) settingsDialog.showModal();
    document.body.classList.add('settings-open');
    window.setTimeout(() => {
        if (settingsCloseBtn) settingsCloseBtn.focus();
    }, 0);
}

function closeSettings() {
    if (settingsDialog && settingsDialog.open) settingsDialog.close();
}

buildThemeGrid();

if (settingsDialog) {
    settingsDialog.addEventListener('close', () => {
        document.body.classList.remove('settings-open');
        const fallback = document.getElementById('btn-settings');
        const target = lastFocusedBeforeSettings &&
            lastFocusedBeforeSettings !== document.body &&
            typeof lastFocusedBeforeSettings.focus === 'function'
            ? lastFocusedBeforeSettings
            : fallback;
        if (target) target.focus();
    });

    settingsDialog.addEventListener('click', (event) => {
        if (event.target === settingsDialog) closeSettings();
    });
}

if (settingsCloseBtn) settingsCloseBtn.addEventListener('click', closeSettings);
const settingsOpenBtn = document.getElementById('btn-settings');
if (settingsOpenBtn) settingsOpenBtn.addEventListener('click', openSettings);

document.querySelectorAll('#settings-bg-modes [data-bg-mode]').forEach((button) => {
    button.addEventListener('click', () => setBackgroundMode(button.dataset.bgMode));
});

document.querySelectorAll('#scene-mode-row [data-scene-mode]').forEach((button) => {
    button.addEventListener('click', () => setSceneMode(button.dataset.sceneMode));
});

document.querySelectorAll('#settings-particles [data-particles]').forEach((button) => {
    button.addEventListener('click', () => {
        saveSettings({ particles: button.dataset.particles });
        applyParticleMode(fwSettings.particles);
        syncSettingsUI();
    });
});

document.querySelectorAll('#settings-clock-pos [data-pos]').forEach((button) => {
    button.addEventListener('click', () => setClockPosition(button.dataset.pos));
});

if (settingsScrim) {
    settingsScrim.addEventListener('input', () => {
        const value = Math.min(70, Math.max(0, parseInt(settingsScrim.value, 10) || 0));
        saveSettings({ scrim: value });
        if (settingsScrimValue) settingsScrimValue.textContent = `${value}%`;
        root.style.setProperty('--scrim', String(value / 100));
    });
}

if (settingsFormat) {
    settingsFormat.addEventListener('change', () => {
        setClockFormat(settingsFormat.value === '24');
    });
}

if (settingsSeconds) {
    settingsSeconds.addEventListener('change', () => {
        saveSettings({ showSeconds: settingsSeconds.checked });
        root.setAttribute('data-show-seconds', fwSettings.showSeconds ? 'true' : 'false');
        updateClock();
    });
}

if (settingsDate) {
    settingsDate.addEventListener('change', () => {
        saveSettings({ showDate: settingsDate.checked });
        root.setAttribute('data-show-date', fwSettings.showDate ? 'true' : 'false');
        updateClock();
    });
}

if (settingsResetClockXY) {
    settingsResetClockXY.addEventListener('click', () => {
        if (typeof window.__resetClockPosition === 'function') {
            window.__resetClockPosition();
        }
        if (dashboard) dashboard.setAttribute('data-clock-pos', fwSettings.clockPos);
        syncSettingsUI();
    });
}

if (settingsMusicMode) {
    settingsMusicMode.addEventListener('change', () => {
        setMusicMode(settingsMusicMode.value === 'lofi' ? 'lofi' : 'ost');
        syncSettingsUI();
    });
}

if (settingsChime) {
    settingsChime.addEventListener('change', () => {
        pomoSoundOn = settingsChime.checked;
        saveSettings({ pomoSoundOn });
        syncPomoSoundButton();
    });
}

/* --- Backup, restore, reset --- */
function exportBackup() {
    const backup = {
        app: 'Firewatch Dashboard',
        version: 2,
        exportedAt: new Date().toISOString(),
        settings: fwSettings,
        pomodoro: readJSON(POMO_KEY, null),
        ranger: readJSON(RANGER_KEY, null)
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `firewatch-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resetToDefaults() {
    if (!window.confirm('Reset settings to their defaults? Your Ranger Log and timers are kept.')) return;
    try {
        localStorage.removeItem(SETTINGS_KEY);
        localStorage.removeItem(LEGACY_SETTINGS_KEY);
    } catch (error) {
        /* Storage can be unavailable. */
    }
    window.location.reload();
}

function clearAllData() {
    if (!window.confirm('Clear all Firewatch data in this browser? This cannot be undone.')) return;
    try {
        [SETTINGS_KEY, LEGACY_SETTINGS_KEY, POMO_KEY, RANGER_KEY].forEach((key) => localStorage.removeItem(key));
        sessionStorage.removeItem('fw-visited');
    } catch (error) {
        /* Storage can be unavailable. */
    }
    window.location.reload();
}

function importBackupFile(file) {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const data = JSON.parse(String(reader.result));
            if (!data || typeof data !== 'object') throw new Error('Invalid backup');

            const incoming = data.settings || data.settingsV2 || data.settingsV1;
            if (incoming && typeof incoming === 'object') {
                writeJSON(SETTINGS_KEY, FWSettings.migrateSettings(incoming, null));
            }

            if (data.pomodoro && typeof data.pomodoro === 'object') {
                writeJSON(POMO_KEY, data.pomodoro);
            }

            const ranger = data.ranger || data.rangerlog;
            if (Array.isArray(ranger)) {
                writeJSON(RANGER_KEY, { items: ranger, updatedAt: Date.now() });
            } else if (ranger && Array.isArray(ranger.items)) {
                writeJSON(RANGER_KEY, ranger);
            }

            window.location.reload();
        } catch (error) {
            if (settingsStorage) {
                settingsStorage.textContent = 'That file could not be imported.';
            }
        }
    };
    reader.readAsText(file);
}

const settingsExportBtn = document.getElementById('settings-export');
const settingsImportBtn = document.getElementById('settings-import');
const settingsResetBtn = document.getElementById('settings-reset');
const settingsClearBtn = document.getElementById('settings-clear');

if (settingsExportBtn) settingsExportBtn.addEventListener('click', exportBackup);
if (settingsImportBtn && settingsImportFile) {
    settingsImportBtn.addEventListener('click', () => settingsImportFile.click());
    settingsImportFile.addEventListener('change', () => {
        const file = settingsImportFile.files && settingsImportFile.files[0];
        importBackupFile(file);
        settingsImportFile.value = '';
    });
}
if (settingsResetBtn) settingsResetBtn.addEventListener('click', resetToDefaults);
if (settingsClearBtn) settingsClearBtn.addEventListener('click', clearAllData);

/* =============================================================
   ABOUT / ATTRIBUTION MODAL
   ============================================================= */
const infoOverlay = document.getElementById('info-overlay');
const infoCloseBtn = document.getElementById('info-close');
const infoYearEl = document.getElementById('info-year');
const infoButton = document.getElementById('btn-info');
let lastFocusedBeforeInfo = null;

if (infoYearEl) {
    infoYearEl.textContent = `\u00a9 ${new Date().getFullYear()}`;
}

function openInfo() {
    if (!infoOverlay) return;
    lastFocusedBeforeInfo = document.activeElement;
    closeAllPanels();
    if (settingsDialog && settingsDialog.open) settingsDialog.close();
    infoOverlay.classList.add('open');
    infoOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('info-open');
    window.setTimeout(() => infoCloseBtn.focus(), 0);
}

function closeInfo() {
    if (!infoOverlay || !infoOverlay.classList.contains('open')) return;
    infoOverlay.classList.remove('open');
    infoOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('info-open');
    const focusTarget = lastFocusedBeforeInfo && lastFocusedBeforeInfo !== document.body
        ? lastFocusedBeforeInfo
        : infoButton;
    if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus();
    }
}

if (infoButton) infoButton.addEventListener('click', openInfo);
if (infoCloseBtn) infoCloseBtn.addEventListener('click', closeInfo);

if (infoOverlay) {
    infoOverlay.addEventListener('click', (e) => {
        if (e.target === infoOverlay) closeInfo();
    });

    // Keep keyboard focus inside the dialog while it is open.
    infoOverlay.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        const focusable = infoOverlay.querySelectorAll(
            'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });
}

/* =============================================================
   KEYBOARD SHORTCUTS
   ============================================================= */
function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

document.addEventListener('keydown', (e) => {
    // The native modal owns Escape and traps Tab; do not close panels behind it.
    if (settingsDialog && settingsDialog.open) return;

    // Escape closes the topmost surface.
    if (e.key === 'Escape') {
        if (infoOverlay && infoOverlay.classList.contains('open')) {
            e.preventDefault();
            closeInfo();
            return;
        }

        const visiblePanel = document.querySelector('.panel.visible');
        const panelName = visiblePanel
            ? Object.keys(panels).find((name) => panels[name] === visiblePanel)
            : null;
        closeAllPanels();
        if (panelName) {
            const trigger = document.getElementById('btn-' + panelName);
            if (trigger) trigger.focus();
        }
        return;
    }

    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (infoOverlay && infoOverlay.classList.contains('open')) return;
    if (welcomeIsVisible()) return;
    if (isTypingTarget(e.target)) return;

    const key = e.key.toLowerCase();

    if (key === 'g') openSettings();
    else if (key === 't') cycleTheme();
    else if (key === 'm') cycleClockPosition();
    else if (key === 'p') togglePanel('pomodoro');
    else if (key === 's') togglePanel('stopwatch');
    else if (key === 'o') togglePanel('music');
    else if (key === 'r') togglePanel('ranger');
    else if (key === 'i') openInfo();
    else if (key === 'f') document.getElementById('btn-fullscreen').click();
    else if (key === ' ') {
        // Don't double-fire when a button or link already handles Space.
        if (e.target.closest('button, a, [role="button"]')) return;
        e.preventDefault();
        ostPlayBtn.click();
    }
});

/* =============================================================
   FULLSCREEN TOGGLE
   ============================================================= */
const fullscreenBtn = document.getElementById('btn-fullscreen');
const fullscreenIcon = document.getElementById('fullscreen-icon');

const FS_EXPAND_SVG = '<polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" /><line x1="21" y1="3" x2="14" y2="10" /><line x1="3" y1="21" x2="10" y2="14" />';
const FS_CONTRACT_SVG = '<polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" /><line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" />';

function updateFullscreenIcon() {
    const isFS = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
    fullscreenIcon.innerHTML = isFS ? FS_CONTRACT_SVG : FS_EXPAND_SVG;
    fullscreenBtn.title = isFS ? 'Exit Fullscreen' : 'Fullscreen';
}

fullscreenBtn.addEventListener('click', () => {
    const isFS = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
    if (!isFS) {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else if (el.mozRequestFullScreen) el.mozRequestFullScreen();
        else if (el.msRequestFullscreen) el.msRequestFullscreen();
    } else {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
        else if (document.msExitFullscreen) document.msExitFullscreen();
    }
});

document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);
document.addEventListener('mozfullscreenchange', updateFullscreenIcon);
document.addEventListener('MSFullscreenChange', updateFullscreenIcon);

/* =============================================================
   BOOT — apply saved state after every module is ready
   ============================================================= */
root.setAttribute('data-show-seconds', fwSettings.showSeconds ? 'true' : 'false');
root.setAttribute('data-show-date', fwSettings.showDate ? 'true' : 'false');
root.style.setProperty('--scrim', String((Number(fwSettings.scrim) || 0) / 100));

setClockFormat(use24h, { persist: false, animate: false });
updateThemeColor();
updateClock();
refreshBackground({ initial: true });
syncSettingsUI();

if (typeof window.__restoreClockPosition === 'function' && fwSettings.clockXY) {
    window.__restoreClockPosition();
}

restorePomodoro();
applyVolume(fwSettings.volume);
loadTrack(ostCurrentIndex);
loadLofiStation(lofiCurrentIndex);
setMusicMode(fwSettings.musicMode === 'lofi' ? 'lofi' : 'ost', false);
updateStorageStatus();

window.setInterval(tickBackground, 15000);

document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    updateClock();
    tickBackground();
});

const panelParam = new URLSearchParams(window.location.search).get('panel');
if (panelParam === 'settings') {
    openSettings();
} else if (panelParam && panels[panelParam]) {
    togglePanel(panelParam);
}
