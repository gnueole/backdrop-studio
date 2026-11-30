// ==============================================================================
// 🎯 Backdrop Studio - preview-guides.js
// Description : Video-call guides drawn over the configurator preview only
//               (person silhouette, call UI zones, mirrored self-view).
//               Nothing here is ever rendered into exports or the OBS URL.
// ==============================================================================

const STORAGE_KEY = 'backdrop-studio-guides';
const VIEW_W = 1600;   // guides SVG viewBox
const VIEW_H = 900;
const CROP_X = [200, 1400];           // 4:3 centre crop used by some mobile layouts
const NAME_ZONE = { x: 0, y: 805, w: 450, h: 95 };   // Teams / Zoom name label

let ctx = null;
let state = { person: false, ui: false, mirror: false };

function loadState() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        state = { ...state, ...saved };
    } catch (e) {}
}

function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

// Text block rectangle, in guide (1600x900) coordinates
function getTextRect() {
    try {
        const win = ctx.iframe.contentWindow;
        const doc = ctx.iframe.contentDocument;
        const el = doc && doc.getElementById('backdrop-text-container');
        if (!el || !win.innerWidth) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        const sx = VIEW_W / win.innerWidth;
        const sy = VIEW_H / win.innerHeight;
        return { x: r.left * sx, y: r.top * sy, w: r.width * sx, h: r.height * sy };
    } catch (e) {
        return null;
    }
}

// Share of the text block covered by the silhouette (sampled grid)
function personOverlap(rect) {
    const svg = document.getElementById('preview-guides');
    const head = svg && svg.querySelector('ellipse.guide-person');
    const body = document.getElementById('guide-person-body');
    if (!head || !body || typeof body.isPointInFill !== 'function') return 0;
    const steps = 12;
    let inside = 0;
    for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps; j++) {
            const p = new DOMPoint(rect.x + (rect.w * i) / steps, rect.y + (rect.h * j) / steps);
            if (body.isPointInFill(p) || head.isPointInFill(p)) inside++;
        }
    }
    return inside / ((steps + 1) * (steps + 1));
}

function intersects(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function outsideCropShare(rect) {
    const left = Math.max(0, Math.min(rect.x + rect.w, CROP_X[0]) - rect.x);
    const right = Math.max(0, rect.x + rect.w - Math.max(rect.x, CROP_X[1]));
    return (left + right) / rect.w;
}

function hintText() {
    const en = ctx.getLang() === 'en';
    if (ctx.getFormat() !== '169') {
        return (state.person || state.ui)
            ? (en ? 'Guides are shown for the 16:9 format only.' : 'Les guides ne s’affichent qu’au format 16:9.')
            : '';
    }
    const msgs = [];
    const rect = getTextRect();
    if (rect) {
        if (state.person && personOverlap(rect) > 0.04) {
            msgs.push(en ? 'Your text sits behind you: move it to a side.' : 'Le texte passe derrière vous : décalez-le sur un côté.');
        }
        if (state.ui && intersects(rect, NAME_ZONE)) {
            msgs.push(en ? 'Your text overlaps the name label shown by Teams and Zoom.' : 'Le texte chevauche le nom affiché par Teams et Zoom.');
        }
        if (state.ui && outsideCropShare(rect) > 0.5) {
            msgs.push(en ? 'Most of the text may be cropped on mobile.' : 'Une grande partie du texte peut être coupée sur mobile.');
        }
    }
    if (state.mirror) {
        msgs.push(en ? 'Mirrored view: this is your own self-view. Others see the text the right way round.'
                     : 'Vue miroir : c’est votre propre retour vidéo. Les autres voient le texte à l’endroit.');
    }
    if (!msgs.length && (state.person || state.ui) && rect) {
        msgs.push(en ? 'Placement looks clear.' : 'Placement dégagé.');
    }
    return msgs.join(' ');
}

export function refreshPreviewGuides() {
    if (!ctx) return;
    const stage = document.getElementById('preview-stage');
    const hint = document.getElementById('preview-hint');
    const is169 = ctx.getFormat() === '169';
    stage.classList.toggle('show-person', state.person && is169);
    stage.classList.toggle('show-ui', state.ui && is169);
    stage.classList.toggle('mirror', state.mirror);
    document.querySelectorAll('.guide-chip').forEach(chip => {
        const on = !!state[chip.dataset.guide];
        chip.classList.toggle('active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (hint) {
        const text = hintText();
        hint.textContent = text;
        hint.classList.toggle('visible', !!text);
    }
}

export function initPreviewGuides(options) {
    ctx = options;
    loadState();
    document.querySelectorAll('.guide-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const key = chip.dataset.guide;
            state[key] = !state[key];
            saveState();
            refreshPreviewGuides();
        });
    });
    // Text size and fonts settle after the iframe loads: re-check a little later
    ctx.iframe.addEventListener('load', () => setTimeout(refreshPreviewGuides, 600));
    window.addEventListener('resize', () => refreshPreviewGuides());
    document.querySelectorAll('.lang-btn').forEach(b => b.addEventListener('click', () => setTimeout(refreshPreviewGuides, 50)));
    refreshPreviewGuides();
}
