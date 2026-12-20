import { auth, db } from './firebase.js';
import {
    onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut,
    setPersistence, browserSessionPersistence
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    collection, doc, getDoc, onSnapshot, query, orderBy, setDoc, updateDoc, deleteDoc, writeBatch,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import {
    REACTIONS, REACTION_BY_ID, CMS_DEFAULTS, SERVICE_COUNT, DAYS, DEFAULT_HOURS, DEFAULT_THEME,
    h, $, $$, waLink, safeImageSrc, timeAgo, toDate, toast
} from './common.js';

// ════════════════════════════════════════════════════════════════
//  Icone (markup statico)
// ════════════════════════════════════════════════════════════════
const P = {
    dash: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
    photo: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5 8.4 8.4 0 0 1 8.5 8z"/>',
    text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flag: '<path d="M4 22V4s1-1 4-1 5 2 8 2 4-1 4-1v11s-1 1-4 1-5-2-8-2-4 1-4 1"/>',
    brush: '<circle cx="13.5" cy="6.5" r="2.5"/><circle cx="19" cy="13" r="2"/><circle cx="6" cy="12" r="2.5"/><circle cx="10" cy="19" r="2"/><path d="M12 22a10 10 0 1 1 10-10c0 2-1.5 3-3 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 22z"/>',
    tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M17.9 17.9A10 10 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.2 3.2M1 1l22 22"/>',
    trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
};
const icon = (name, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;
const iconBtn = (name, label, onclick, extra = '') => h('button', { class: 'icon-btn ' + extra, type: 'button', title: label, 'aria-label': label, html: icon(name), onclick });

// ════════════════════════════════════════════════════════════════
//  Accesso amministratore
//  - Password gestite e cifrate da Firebase Authentication (mai nel codice).
//  - I permessi sono verificati sul server dalle Firestore Rules.
//  - Sessione limitata alla scheda + logout dopo 30 minuti di inattività.
// ════════════════════════════════════════════════════════════════
const views = { boot: $('#boot'), login: $('#loginView'), denied: $('#deniedView'), app: $('#appView') };
function show(name) { for (const [k, el] of Object.entries(views)) el.hidden = k !== name; }

const LOCK_KEY = 'st_admin_lock';
function lockState() { try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } }
function saveLock(s) { try { localStorage.setItem(LOCK_KEY, JSON.stringify(s)); } catch { /* ignora */ } }
function registerFail() {
    const s = lockState(); s.n++;
    if (s.n >= 5) s.until = Date.now() + 30000 * 2 ** Math.min(s.n - 5, 6);
    saveLock(s);
}
function lockedFor() { return Math.max(0, lockState().until - Date.now()); }

const authErr = (e) => {
    const c = e?.code || '';
    if (c.includes('too-many-requests')) return 'Troppi tentativi: l\'accesso è temporaneamente bloccato. Riprova più tardi.';
    if (c.includes('popup-closed') || c.includes('cancelled-popup')) return '';
    if (c.includes('network')) return 'Connessione assente.';
    return 'Accesso non riuscito. Riprova.';
};

const persistenceReady = setPersistence(auth, browserSessionPersistence).catch(() => {});

$('#googleBtn').addEventListener('click', async () => {
    $('#loginErr').textContent = '';
    try { await persistenceReady; await signInWithPopup(auth, new GoogleAuthProvider()); saveLock({ n: 0, until: 0 }); }
    catch (ex) { $('#loginErr').textContent = authErr(ex); }
});
$('#deniedLogout').addEventListener('click', () => signOut(auth));
$('#copyUid').addEventListener('click', () => navigator.clipboard?.writeText($('#deniedUid').textContent).then(() => toast('UID copiato', 'success')));
$('#logoutBtn').addEventListener('click', () => logout());

async function logout(reason) {
    stopData();
    await signOut(auth);
    if (reason) toast(reason, 'info');
}

let idleTimer;
const IDLE_MS = 30 * 60 * 1000;
function bumpIdle() { clearTimeout(idleTimer); idleTimer = setTimeout(() => logout('Sessione chiusa per inattività.'), IDLE_MS); }

let started = false;
onAuthStateChanged(auth, async user => {
    if (!user || user.isAnonymous) { stopData(); started = false; show('login'); return; }
    show('boot');
    let ok = false;
    try { ok = (await getDoc(doc(db, 'admins', user.uid))).exists(); } catch { ok = false; }
    if (!ok) { $('#deniedUid').textContent = user.uid; show('denied'); return; }
    $('#meEmail').textContent = user.email || 'Amministratore';
    ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, bumpIdle, { passive: true }));
    bumpIdle();
    if (!started) { started = true; await startData(); }
    show('app');
    route();
});

// ════════════════════════════════════════════════════════════════
//  Dati in tempo reale
// ════════════════════════════════════════════════════════════════
const D = {
    works: [], reactions: [], comments: [], votes: [], ratings: [], banned: new Map(),
    site: { content: {}, hours: null, banner: {}, seo: {}, theme: {} }
};
let unsubs = [];
function stopData() { unsubs.forEach(u => u()); unsubs = []; clearTimeout(idleTimer); }
function listen(ref, onData) {
    return new Promise(resolve => {
        let first = true;
        unsubs.push(onSnapshot(ref, s => { onData(s); if (first) { first = false; resolve(); } else liveRefresh(); },
            e => { console.warn('Lettura non riuscita:', e.code); if (first) { first = false; resolve(); } }));
    });
}
async function startData() {
    const list = (s) => s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
    await Promise.all([
        listen(query(collection(db, 'works'), orderBy('order', 'asc')), s => { D.works = list(s); }),
        listen(collection(db, 'reactions'), s => { D.reactions = list(s); }),
        listen(collection(db, 'comments'), s => { D.comments = list(s); }),
        listen(collection(db, 'votes'), s => { D.votes = list(s); }),
        listen(collection(db, 'ratings'), s => { D.ratings = list(s); }),
        listen(collection(db, 'banned'), s => { D.banned = new Map(s.docs.map(d => [d.id, d.data()])); }),
        ...['content', 'hours', 'banner', 'seo', 'theme'].map(k => listen(doc(db, 'site', k), s => { D.site[k] = s.data() || (k === 'hours' ? null : {}); }))
    ]);
}

// ════════════════════════════════════════════════════════════════
//  Routing e navigazione
// ════════════════════════════════════════════════════════════════
const ROUTES = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dash', render: viewDashboard, live: true },
    { id: 'lavori', label: 'Lavori e foto', icon: 'photo', render: viewWorks, live: true },
    { id: 'commenti', label: 'Commenti', icon: 'chat', render: viewComments, live: true },
    { id: 'testi', label: 'Testi e contatti', icon: 'text', render: viewTexts },
    { id: 'prezzi', label: 'Servizi e prezzi', icon: 'tag', render: viewPrices },
    { id: 'orari', label: 'Orari', icon: 'clock', render: viewHours },
    { id: 'banner', label: 'Banner avvisi', icon: 'flag', render: viewBanner },
    { id: 'aspetto', label: 'Aspetto e SEO', icon: 'brush', render: viewLook },
    { id: 'strumenti', label: 'Strumenti', icon: 'tool', render: viewTools, live: true }
];
let current = null;
const sideNav = $('#sideNav');
sideNav.append(...ROUTES.map(r => h('a', { class: 'side-link', href: '#' + r.id, dataset: { id: r.id }, html: icon(r.icon) }, h('span', { text: r.label }))));
addEventListener('hashchange', route);
function route() {
    if (views.app.hidden) return;
    const id = location.hash.slice(1);
    const r = ROUTES.find(x => x.id === id) || ROUTES[0];
    current = r;
    $$('.side-link').forEach(a => a.classList.toggle('active', a.dataset.id === r.id));
    $('#viewTitle').textContent = r.label;
    document.title = `${r.label} — Area riservata`;
    $('#view').replaceChildren(...[r.render()].flat());
    $('#view').focus({ preventScroll: true });
    scrollTo({ top: 0 });
    setSide(false);
    updateBadge();
}
let liveRaf = 0;
function liveRefresh() {
    updateBadge();
    if (!current?.live || $('dialog[open]') || liveRaf) return;
    liveRaf = requestAnimationFrame(() => {
        liveRaf = 0;
        const view = $('#view');
        const y = scrollY;
        const keep = current.keep?.(); // stato dei filtri da preservare
        view.replaceChildren(...[current.render(keep)].flat());
        $$('.view > *').forEach(el => { el.style.animation = 'none'; });
        scrollTo({ top: y });
    });
}
function updateBadge() {
    const link = $('.side-link[data-id="commenti"]');
    link.querySelector('.badge')?.remove();
    const week = D.comments.filter(c => Date.now() - ms(c.at) < 864e5).length;
    if (week) link.append(h('span', { class: 'badge', title: 'Commenti nelle ultime 24 ore', text: String(week) }));
}
const sideEl = $('#side'), sideBtn = $('#sideToggle');
function setSide(open) { sideEl.classList.toggle('open', open); sideBtn.setAttribute('aria-expanded', String(open)); }
sideBtn.addEventListener('click', () => setSide(!sideEl.classList.contains('open')));

// ════════════════════════════════════════════════════════════════
//  Helper
// ════════════════════════════════════════════════════════════════
function ms(ts) { const d = toDate(ts); return d ? d.getTime() : 0; }
const workTitle = (id) => id === '__site' ? 'Opinioni sul sito' : (D.works.find(w => w.id === id)?.title || 'Lavoro eliminato');
const card = (title, ...children) => h('section', { class: 'card' }, title ? h('div', { class: 'card-head' }, h('h2', { text: title })) : null, ...children);
const field = (label, input, cls = '', hint) => h('label', { class: 'field ' + cls }, label, input, hint ? h('span', { class: 'hint', text: hint }) : null);
const input = (attrs) => h('input', { type: 'text', ...attrs });
function confirmDlg(title, message, okLabel = 'Conferma', extra) {
    return new Promise(resolve => {
        const dlg = h('dialog', { class: 'dlg' },
            h('div', { class: 'dlg-body' }, h('h2', { text: title }), h('p', { text: message }), extra || null,
                h('div', { class: 'actions' },
                    h('button', { class: 'btn btn-line', type: 'button', onclick: () => dlg.close('no') }, 'Annulla'),
                    h('button', { class: 'btn btn-red', type: 'button', onclick: () => dlg.close('ok') }, okLabel))));
        dlg.addEventListener('close', () => { resolve(dlg.returnValue === 'ok'); dlg.remove(); });
        document.body.append(dlg);
        dlg.showModal();
    });
}
async function commitInChunks(ops) {
    for (let i = 0; i < ops.length; i += 450) {
        const b = writeBatch(db);
        ops.slice(i, i + 450).forEach(fn => fn(b));
        await b.commit();
    }
}
async function guarded(btn, fn, okMsg) {
    if (btn) btn.disabled = true;
    try { await fn(); if (okMsg) toast(okMsg, 'success'); return true; }
    catch (e) {
        console.warn(e);
        toast(e.code?.includes('permission') ? 'Permesso negato dal server: controlla le regole Firestore e l\'elenco admins.' : 'Salvataggio non riuscito. Riprova.', 'error');
        return false;
    } finally { if (btn) btn.disabled = false; }
}
// Tooltip grafici
const tip = $('#tip');
function attachTip(el, text) {
    el.addEventListener('mousemove', e => { tip.textContent = text; tip.hidden = false; tip.style.left = (e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 34) + 'px'; });
    el.addEventListener('mouseleave', () => { tip.hidden = true; });
}

// ════════════════════════════════════════════════════════════════
//  Dashboard
// ════════════════════════════════════════════════════════════════
function viewDashboard() {
    const week = Date.now() - 7 * 864e5;
    const pub = D.works.filter(w => w.published !== false).length;
    const drafts = D.works.length - pub;
    const rWeek = D.reactions.filter(r => ms(r.at) > week).length;
    const cWeek = D.comments.filter(c => ms(c.at) > week).length;
    const stars = D.ratings.map(r => r.stars).filter(Boolean);
    const avg = stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length) : 0;
    const stat = (ic, label, value, note) => h('div', { class: 'stat' },
        h('div', { class: 'stat-label', html: icon(ic) }, label), h('div', { class: 'stat-value', text: value }), h('div', { class: 'stat-note' }, ...note));

    const stats = h('div', { class: 'stats' },
        stat('photo', 'Foto pubblicate', String(pub), [drafts ? `${drafts} in bozza` : 'Nessuna bozza']),
        stat('heart', 'Reazioni', String(D.reactions.length), [h('b', { text: `+${rWeek}` }), ' negli ultimi 7 giorni']),
        stat('chat', 'Commenti', String(D.comments.length), [h('b', { text: `+${cWeek}` }), ' negli ultimi 7 giorni']),
        stat('star', 'Valutazione sito', stars.length ? avg.toFixed(1).replace('.', ',') : '—', [`${stars.length} ${stars.length === 1 ? 'voto' : 'voti'}`]));

    // Attività ultimi 14 giorni (reazioni + commenti + voti)
    const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 13 + i); return d; });
    const counts = days.map(() => 0);
    for (const x of [...D.reactions, ...D.comments, ...D.ratings]) {
        const t = ms(x.at); if (!t) continue;
        const idx = days.findIndex((d, i) => t >= d.getTime() && (i === 13 || t < days[i + 1].getTime()));
        if (idx >= 0) counts[idx]++;
    }
    const max = Math.max(1, ...counts);
    const chart = h('div', { class: 'chart', role: 'img', 'aria-label': 'Interazioni dei visitatori negli ultimi 14 giorni' },
        ...counts.map((n, i) => {
            const col = h('div', { class: 'chart-col' }, h('div', { class: 'chart-bar' + (n ? '' : ' zero'), style: { height: (n / max * 100) + '%', '--i': i } }));
            attachTip(col, `${days[i].toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}: ${n} ${n === 1 ? 'interazione' : 'interazioni'}`);
            return col;
        }));
    const xAxis = h('div', { class: 'chart-x', 'aria-hidden': 'true' }, ...days.map((d, i) => h('span', { text: (i % 2 === 1 || i === 13) ? String(d.getDate()) : '' })));

    // Reazioni per tipo
    const byType = REACTIONS.map(r => ({ r, n: D.reactions.filter(x => x.type === r.id).length })).sort((a, b) => b.n - a.n);
    const maxT = Math.max(1, ...byType.map(x => x.n));
    const hbars = D.reactions.length ? h('div', { class: 'hbars' }, ...byType.map(({ r, n }, i) => {
        const row = h('div', { class: 'hbar' },
            h('span', { class: 'hbar-label' }, h('span', { 'aria-hidden': 'true', text: r.emoji }), r.label),
            h('div', { class: 'hbar-track' }, h('div', { class: 'hbar-fill', style: { width: (n / maxT * 100) + '%', animationDelay: (i * 40) + 'ms' } })),
            h('span', { class: 'hbar-n', text: String(n) }));
        attachTip(row, `${r.label}: ${n}`);
        return row;
    })) : h('div', { class: 'empty', text: 'Ancora nessuna reazione.' });

    // Lavori più apprezzati
    const score = D.works.map(w => ({ w, r: D.reactions.filter(x => x.workId === w.id).length, c: D.comments.filter(x => x.workId === w.id).length }))
        .sort((a, b) => (b.r + b.c) - (a.r + a.c)).slice(0, 5);
    const top = score.length ? h('ul', { class: 'feed' }, ...score.map(({ w, r, c }) => h('li', null,
        h('img', { src: safeImageSrc(w.image), alt: '', style: { width: '40px', height: '40px', borderRadius: '8px', objectFit: 'cover' } }),
        h('div', { class: 'feed-body' }, h('p', null, h('b', { text: w.title })), h('span', { class: 'feed-time', text: `${r} reazioni · ${c} commenti` })))))
        : h('div', { class: 'empty', text: 'Aggiungi il primo lavoro dalla sezione Lavori e foto.' });

    // Ultime attività
    const events = [
        ...D.comments.map(c => ({ t: ms(c.at), ic: '💬', text: [h('b', { text: c.name || 'Visitatore' }), ` ha commentato “${workTitle(c.workId)}”: `, h('span', { class: 'muted', text: c.text.length > 90 ? c.text.slice(0, 90) + '…' : c.text })] })),
        ...D.reactions.map(r => ({ t: ms(r.at), ic: REACTION_BY_ID[r.type]?.emoji || '♥', text: [`Nuova reazione “${REACTION_BY_ID[r.type]?.label || r.type}” su `, h('b', { text: workTitle(r.workId) })] })),
        ...D.ratings.map(r => ({ t: ms(r.at), ic: '⭐', text: [`Valutazione del sito: `, h('b', { text: '★'.repeat(r.stars || 0) })] }))
    ].filter(e => e.t).sort((a, b) => b.t - a.t).slice(0, 12);
    const feed = events.length ? h('ul', { class: 'feed' }, ...events.map(e => h('li', null,
        h('span', { class: 'feed-ic', 'aria-hidden': 'true', text: e.ic }),
        h('div', { class: 'feed-body' }, h('p', null, ...e.text), h('span', { class: 'feed-time', text: timeAgo(e.t) })))))
        : h('div', { class: 'empty', text: 'Le attività dei visitatori appariranno qui.' });

    return [stats,
        h('div', { class: 'grid-2' },
            card('Interazioni negli ultimi 14 giorni', chart, xAxis),
            card('Reazioni per tipo', hbars)),
        h('div', { class: 'grid-2', style: { marginTop: '18px' } },
            card('Ultime attività dei visitatori', feed),
            card('Lavori più apprezzati', top))];
}

// ════════════════════════════════════════════════════════════════
//  Lavori
// ════════════════════════════════════════════════════════════════
// Ridimensiona la foto nel browser e la salva come JPEG (data URL) dentro il documento.
const MAX_SIDE = 1200, JPEG_Q = 0.8, MAX_FILE = 15 * 1024 * 1024;
async function fileToDataUrl(file) {
    if (!/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) throw new Error('Scegli un file immagine (JPG, PNG o WebP).');
    if (file.size > MAX_FILE) throw new Error('Il file è troppo grande (massimo 15 MB).');
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error('Impossibile leggere questa immagine. Prova con un JPG o PNG.'); }
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    let q = JPEG_Q, out = c.toDataURL('image/jpeg', q);
    while (out.length > 650000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
    if (out.length > 650000) throw new Error('Foto troppo pesante anche dopo la compressione.');
    return out;
}

function workForm(w = {}) {
    let image = w.image || '';
    const f = {
        title: input({ maxlength: 120, value: w.title || '', placeholder: 'es. Abito da sera su misura', required: true }),
        category: input({ maxlength: 60, value: w.category || '', placeholder: 'es. Su misura, Riparazioni, Pellicce' }),
        description: h('textarea', { maxlength: 600, rows: 3, placeholder: 'Breve descrizione del lavoro (facoltativa)' }, w.description || ''),
        published: h('input', { type: 'checkbox', checked: w.published !== false })
    };
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const pick = h('button', { class: 'btn btn-line', type: 'button' }, 'Scegli foto dal computer');
    const status = h('span', { class: 'hint' });
    const preview = h('div', { class: 'preview', text: 'Anteprima foto' });
    const upd = () => {
        const src = safeImageSrc(image);
        preview.replaceChildren(src ? h('img', { src, alt: 'Anteprima', onerror: (e) => { e.target.replaceWith(document.createTextNode('File non trovato: controlla il percorso.')); } }) : document.createTextNode('Anteprima foto'));
        pick.textContent = src ? 'Cambia foto' : 'Scegli foto dal computer';
    };
    pick.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
        const fl = file.files[0]; if (!fl) return;
        status.textContent = 'Preparo la foto…'; pick.disabled = true;
        try { image = await fileToDataUrl(fl); status.textContent = `Foto pronta (${Math.round(image.length * 0.75 / 1024)} KB)`; upd(); }
        catch (ex) { status.textContent = ''; toast(ex.message || 'Foto non valida.', 'error'); }
        finally { pick.disabled = false; file.value = ''; }
    });
    upd();
    const el = h('div', { class: 'fields' },
        field('Titolo *', f.title),
        field('Categoria', f.category),
        h('div', { class: 'field full' }, 'Foto *', h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } }, pick, status, file)),
        h('div', { class: 'full' }, preview),
        field('Descrizione', f.description, 'full'),
        h('label', { class: 'switch full' }, f.published, 'Visibile sul sito'));
    const values = () => ({
        title: f.title.value.trim(), image, category: f.category.value.trim(),
        description: f.description.value.trim(), published: f.published.checked
    });
    const valid = (v) => {
        if (!v.title) { toast('Inserisci un titolo.', 'error'); f.title.focus(); return false; }
        if (!safeImageSrc(v.image)) { toast('Scegli una foto dal computer.', 'error'); pick.focus(); return false; }
        return true;
    };
    return { el, values, valid, reset: () => { f.title.value = f.category.value = f.description.value = ''; image = ''; status.textContent = ''; f.published.checked = true; upd(); } };
}
let addFormState = null;
function viewWorks() {
    const form = workForm(addFormState || {});
    const addBtn = h('button', { class: 'btn btn-red', type: 'button', html: icon('plus') }, 'Aggiungi lavoro');
    addBtn.addEventListener('click', async () => {
        const v = form.values(); if (!form.valid(v)) return;
        const order = D.works.reduce((m, w) => Math.max(m, w.order || 0), 0) + 1;
        const ok = await guarded(addBtn, () => setDoc(doc(collection(db, 'works')), { ...v, order, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }), 'Lavoro aggiunto');
        if (ok) { form.reset(); addFormState = null; }
    });
    // preserva quanto digitato se la vista si aggiorna in tempo reale
    form.el.addEventListener('input', () => { addFormState = form.values(); });

    const rows = D.works.length ? h('div', { class: 'work-rows' }, ...D.works.map((w, i) => workRow(w, i))) : h('div', { class: 'empty', text: 'Nessun lavoro ancora. Aggiungi il primo qui sopra.' });
    return [
        card('Nuovo lavoro', form.el, h('div', { class: 'actions' }, addBtn)),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', { text: `Lavori (${D.works.length})` }), h('span', { class: 'hint', text: 'Usa le frecce per cambiare l\'ordine nella galleria.' })), rows)
    ];
}
function workRow(w, i) {
    const reacts = REACTIONS.map(r => ({ r, n: D.reactions.filter(x => x.workId === w.id && x.type === r.id).length })).filter(x => x.n);
    const nC = D.comments.filter(c => c.workId === w.id).length;
    return h('div', { class: 'work-row' },
        h('img', { class: 'work-thumb', src: safeImageSrc(w.image), alt: '', loading: 'lazy' }),
        h('div', { class: 'work-info' },
            h('h3', null, w.title, w.published === false ? h('span', { class: 'tag draft', text: 'Nascosto' }) : null, w.category ? h('span', { class: 'tag', text: w.category }) : null),
            h('p', { text: String(w.image).startsWith('data:') ? 'Foto caricata' : w.image }),
            h('div', { class: 'mini-reacts' },
                ...(reacts.length ? reacts.map(({ r, n }) => h('span', { title: r.label }, r.emoji, String(n))) : [h('span', { class: 'muted', text: 'Nessuna reazione' })]),
                h('span', { class: 'muted', text: `· ${nC} commenti` }))),
        h('div', { class: 'work-btns' },
            iconBtn('up', 'Sposta su', () => moveWork(i, -1)),
            iconBtn('down', 'Sposta giù', () => moveWork(i, 1)),
            iconBtn(w.published === false ? 'eye' : 'eyeoff', w.published === false ? 'Mostra sul sito' : 'Nascondi dal sito',
                () => guarded(null, () => updateDoc(doc(db, 'works', w.id), { published: w.published === false, updatedAt: serverTimestamp() }), w.published === false ? 'Lavoro visibile' : 'Lavoro nascosto')),
            iconBtn('edit', 'Modifica', () => editWork(w)),
            iconBtn('trash', 'Elimina', () => deleteWork(w), 'danger')));
}
async function moveWork(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= D.works.length) return;
    const list = D.works.slice();
    [list[i], list[j]] = [list[j], list[i]];
    await guarded(null, () => commitInChunks(list.map((w, k) => b => b.update(doc(db, 'works', w.id), { order: k + 1 }))));
}
function editWork(w) {
    const form = workForm(w);
    const save = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva modifiche');
    const dlg = h('dialog', { class: 'dlg' }, h('div', { class: 'dlg-body' }, h('h2', { text: 'Modifica lavoro' }), form.el,
        h('div', { class: 'actions' }, h('button', { class: 'btn btn-line', type: 'button', onclick: () => dlg.close() }, 'Annulla'), save)));
    save.addEventListener('click', async () => {
        const v = form.values(); if (!form.valid(v)) return;
        if (await guarded(save, () => updateDoc(doc(db, 'works', w.id), { ...v, updatedAt: serverTimestamp() }), 'Modifiche salvate')) dlg.close();
    });
    dlg.addEventListener('close', () => { dlg.remove(); liveRefresh(); });
    document.body.append(dlg); dlg.showModal();
}
async function deleteWork(w) {
    const comments = D.comments.filter(c => c.workId === w.id);
    const cids = new Set(comments.map(c => c.id));
    const reacts = D.reactions.filter(r => r.workId === w.id);
    const votes = D.votes.filter(v => cids.has(v.cid));
    if (!await confirmDlg('Eliminare questo lavoro?', `“${w.title}” verrà rimosso dalla galleria insieme a ${reacts.length} reazioni e ${comments.length} commenti. Il file della foto resta nella cartella del sito.`, 'Elimina')) return;
    await guarded(null, () => commitInChunks([
        ...votes.map(v => b => b.delete(doc(db, 'votes', v.id))),
        ...comments.map(c => b => b.delete(doc(db, 'comments', c.id))),
        ...reacts.map(r => b => b.delete(doc(db, 'reactions', r.id))),
        b => b.delete(doc(db, 'works', w.id))
    ]), 'Lavoro eliminato');
}

// ════════════════════════════════════════════════════════════════
//  Commenti
// ════════════════════════════════════════════════════════════════
const cFilter = { work: '', q: '', kind: '' };
function viewComments() {
    const sel = h('select', { 'aria-label': 'Filtra per lavoro', onchange: e => { cFilter.work = e.target.value; liveRefreshForce(); } },
        h('option', { value: '' }, 'Tutti i lavori'), h('option', { value: '__site' }, 'Opinioni sul sito'),
        ...D.works.map(w => h('option', { value: w.id }, w.title)));
    sel.value = cFilter.work;
    const kind = h('select', { 'aria-label': 'Tipo', onchange: e => { cFilter.kind = e.target.value; liveRefreshForce(); } },
        h('option', { value: '' }, 'Tutti i commenti'), h('option', { value: 'text' }, 'Solo scritti'), h('option', { value: 'quick' }, 'Solo rapidi'), h('option', { value: 'banned' }, 'Da visitatori bloccati'));
    kind.value = cFilter.kind;
    const search = h('input', { type: 'search', placeholder: 'Cerca nel testo o nel nome…', value: cFilter.q, 'aria-label': 'Cerca' });
    search.addEventListener('input', () => { cFilter.q = search.value; renderList(); });

    const listWrap = h('div');
    function renderList() {
        const q = cFilter.q.trim().toLowerCase();
        const items = D.comments
            .filter(c => !cFilter.work || c.workId === cFilter.work)
            .filter(c => !cFilter.kind || (cFilter.kind === 'quick' ? c.quick : cFilter.kind === 'text' ? !c.quick : D.banned.has(c.uid)))
            .filter(c => !q || (c.text + ' ' + (c.name || '')).toLowerCase().includes(q))
            .sort((a, b) => ms(b.at) - ms(a.at));
        // ogni risposta subito sotto il suo commento
        const kids = new Map();
        items.filter(c => c.parentId).forEach(c => { if (!kids.has(c.parentId)) kids.set(c.parentId, []); kids.get(c.parentId).push(c); });
        const ordered = [];
        const placed = new Set();
        items.filter(c => !c.parentId).forEach(c => { ordered.push(c); placed.add(c.id); (kids.get(c.id) || []).reverse().forEach(r => { ordered.push(r); placed.add(r.id); }); });
        items.forEach(c => { if (!placed.has(c.id)) ordered.push(c); });
        items.splice(0, items.length, ...ordered);
        listWrap.replaceChildren(items.length ? h('div', null, ...items.slice(0, 300).map(commentRow)) : h('div', { class: 'empty', text: 'Nessun commento con questi filtri.' }));
    }
    renderList();
    return h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', { text: `Commenti (${D.comments.length})` }), h('span', { class: 'hint', text: 'Eliminare un commento rimuove anche le sue risposte.' })),
        h('div', { class: 'toolbar' }, sel, kind, search), listWrap);
}
function liveRefreshForce() { const v = $('#view'); v.replaceChildren(...[current.render()].flat()); }
function commentRow(c) {
    const up = D.votes.filter(v => v.cid === c.id && v.v === 1).length;
    const down = D.votes.filter(v => v.cid === c.id && v.v === -1).length;
    const banned = D.banned.has(c.uid);
    return h('div', { class: 'c-row' + (c.parentId ? ' c-reply' : '') },
        h('div', null,
            h('div', { class: 'c-meta' }, h('b', { text: c.name || 'Visitatore' }), h('span', { text: timeAgo(c.at) }), h('span', { text: 'su ' + workTitle(c.workId) }),
                c.parentId ? h('span', { class: 'pill grey', text: 'risposta' }) : null,
                c.quick ? h('span', { class: 'pill grey', text: 'rapido' }) : null,
                banned ? h('span', { class: 'pill', text: 'bloccato' }) : null,
                h('span', { text: `👍 ${up} · 👎 ${down}` })),
            h('p', { class: 'c-text', text: c.text })),
        h('div', { class: 'c-btns' },
            iconBtn('ban', banned ? 'Sblocca visitatore' : 'Blocca visitatore', () => banned ? unban(c.uid) : ban(c.uid, c.name)),
            iconBtn('trash', 'Elimina commento', () => deleteComment(c), 'danger')));
}
async function deleteComment(c) {
    const replies = D.comments.filter(x => x.parentId === c.id);
    if (!await confirmDlg('Eliminare il commento?', replies.length ? `Verranno eliminate anche ${replies.length} risposte.` : 'L\'operazione non si può annullare.', 'Elimina')) return;
    const ids = new Set([c.id, ...replies.map(r => r.id)]);
    await guarded(null, () => commitInChunks([
        ...D.votes.filter(v => ids.has(v.cid)).map(v => b => b.delete(doc(db, 'votes', v.id))),
        ...[...ids].map(id => b => b.delete(doc(db, 'comments', id)))
    ]), 'Commento eliminato');
}
async function ban(uid, name) {
    const purge = h('input', { type: 'checkbox', checked: true });
    const ok = await confirmDlg('Bloccare questo visitatore?', 'Non potrà più lasciare commenti, reazioni o voti da questo dispositivo.', 'Blocca',
        h('label', { class: 'switch', style: { marginTop: '14px' } }, purge, 'Elimina anche tutti i suoi commenti e reazioni'));
    if (!ok) return;
    const ops = [b => b.set(doc(db, 'banned', uid), { name: name || '', at: serverTimestamp() })];
    if (purge.checked) {
        const cs = D.comments.filter(c => c.uid === uid);
        const ids = new Set(cs.map(c => c.id));
        D.comments.filter(c => ids.has(c.parentId)).forEach(c => ids.add(c.id));
        ops.push(...D.votes.filter(v => ids.has(v.cid) || v.uid === uid).map(v => b => b.delete(doc(db, 'votes', v.id))));
        ops.push(...[...ids].map(id => b => b.delete(doc(db, 'comments', id))));
        ops.push(...D.reactions.filter(r => r.uid === uid).map(r => b => b.delete(doc(db, 'reactions', r.id))));
        if (D.ratings.some(r => r.id === uid)) ops.push(b => b.delete(doc(db, 'ratings', uid)));
    }
    await guarded(null, () => commitInChunks(ops), 'Visitatore bloccato');
}
const unban = (uid) => guarded(null, () => deleteDoc(doc(db, 'banned', uid)), 'Visitatore sbloccato');

// ════════════════════════════════════════════════════════════════
//  Testi e contatti / Prezzi (CMS)
// ════════════════════════════════════════════════════════════════
const cmsVal = (k) => { const v = D.site.content?.[k]; return (v === undefined || v === null) ? (CMS_DEFAULTS[k] ?? '') : v; };
function cmsInputs(keys, spec) {
    const inputs = {};
    const els = keys.map(k => {
        const s = spec[k] || {};
        const el = s.area ? h('textarea', { rows: s.rows || 3, maxlength: 1500 }, cmsVal(k)) : input({ value: cmsVal(k), maxlength: 300 });
        inputs[k] = el;
        return field(s.label || k, el, s.full ? 'full' : '', s.hint);
    });
    return { inputs, els };
}
function cmsSaveBar(inputs, label) {
    const save = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva modifiche');
    const reset = h('button', { class: 'btn btn-line', type: 'button' }, 'Ripristina testi originali');
    save.addEventListener('click', () => {
        const data = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value.trim()]));
        guarded(save, () => setDoc(doc(db, 'site', 'content'), data, { merge: true }), `${label} salvati: il sito è già aggiornato`);
    });
    reset.addEventListener('click', async () => {
        if (!await confirmDlg('Ripristinare i testi originali?', 'I campi torneranno ai testi originali. Premi poi “Salva modifiche” per pubblicarli.', 'Ripristina')) return;
        Object.entries(inputs).forEach(([k, el]) => { el.value = CMS_DEFAULTS[k] ?? ''; el.dispatchEvent(new Event('input')); });
    });
    return h('div', { class: 'actions' }, reset, save);
}
function viewTexts() {
    const t = cmsInputs(['hero-brand', 'hero-tagline', 'about-lead', 'about-p2', 'about-p3', 'about-p4', 'about-p5'], {
        'hero-brand': { label: 'Nome della sartoria' }, 'hero-tagline': { label: 'Motto' },
        'about-lead': { label: 'Chi siamo — introduzione', area: true, full: true },
        'about-p2': { label: 'Chi siamo — paragrafo 2', area: true, full: true },
        'about-p3': { label: 'Chi siamo — paragrafo 3', area: true, full: true },
        'about-p4': { label: 'Chi siamo — paragrafo 4', area: true, full: true },
        'about-p5': { label: 'Chi siamo — frase finale', full: true }
    });
    const c = cmsInputs(['contact-natalia-label', 'contact-natalia-phone', 'contact-whatsapp', 'contact-email', 'contact-address', 'wa-message'], {
        'contact-natalia-label': { label: 'Nome contatto' },
        'contact-natalia-phone': { label: 'Telefono', hint: 'Con prefisso, es. +39 351 903 8722' },
        'contact-whatsapp': { label: 'Numero WhatsApp', hint: 'Il numero su cui arrivano i messaggi WhatsApp.' },
        'contact-email': { label: 'Email' },
        'contact-address': { label: 'Indirizzo', full: true, hint: 'Usato anche per la mappa.' },
        'wa-message': { label: 'Messaggio WhatsApp precompilato', full: true, area: true, rows: 2 }
    });
    const test = h('a', { class: 'btn btn-line', target: '_blank', rel: 'noopener', html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z"/></svg>' }, 'Prova il link WhatsApp');
    const testInfo = h('span', { class: 'hint' });
    const upd = () => {
        const link = waLink(c.inputs['contact-whatsapp'].value || c.inputs['contact-natalia-phone'].value, c.inputs['wa-message'].value);
        if (link) { test.href = link; test.removeAttribute('aria-disabled'); testInfo.textContent = link.split('?')[0]; }
        else { test.removeAttribute('href'); test.setAttribute('aria-disabled', 'true'); testInfo.textContent = 'Numero non valido'; }
    };
    ['contact-whatsapp', 'contact-natalia-phone', 'wa-message'].forEach(k => c.inputs[k].addEventListener('input', upd)); upd();
    return [
        card('Testi della home e di “Chi siamo”', h('div', { class: 'fields' }, ...t.els), cmsSaveBar(t.inputs, 'Testi')),
        card('Contatti e WhatsApp', h('div', { class: 'fields' }, ...c.els),
            h('div', { class: 'actions', style: { justifyContent: 'space-between', alignItems: 'center' } }, h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' } }, test, testInfo), cmsSaveBar(c.inputs, 'Contatti')))
    ];
}
function viewPrices() {
    const all = {};
    const blocks = [];
    for (let i = 1; i <= SERVICE_COUNT; i++) {
        const keys = [`svc-name-${i}`, `svc-price-${i}`, `svc-sub-${i}`, `svc-desc-${i}`];
        const g = cmsInputs(keys, {
            [`svc-name-${i}`]: { label: 'Nome servizio', hint: 'Lascia vuoto per nascondere questo servizio.' },
            [`svc-price-${i}`]: { label: 'Prezzo', hint: 'es. 8€, da 10€, da concordare' },
            [`svc-sub-${i}`]: { label: 'Sottotitolo', full: true },
            [`svc-desc-${i}`]: { label: 'Descrizione', area: true, rows: 2, full: true }
        });
        Object.assign(all, g.inputs);
        const title = h('h2', { text: `Servizio ${i}` });
        g.inputs[`svc-name-${i}`].addEventListener('input', e => { title.textContent = e.target.value || `Servizio ${i} (nascosto)`; });
        title.textContent = cmsVal(`svc-name-${i}`) || `Servizio ${i} (nascosto)`;
        blocks.push(h('section', { class: 'card' }, h('div', { class: 'card-head' }, title), h('div', { class: 'fields' }, ...g.els)));
    }
    return [...blocks, h('div', { class: 'card', style: { position: 'sticky', bottom: '12px', marginTop: '18px', boxShadow: '0 20px 40px -24px rgba(0,0,0,.4)' } }, cmsSaveBar(all, 'Prezzi'))];
}

// ════════════════════════════════════════════════════════════════
//  Orari
// ════════════════════════════════════════════════════════════════
const RANGE = /^\d{2}:\d{2}-\d{2}:\d{2}$/;
function viewHours() {
    const data = { ...DEFAULT_HOURS, ...(D.site.hours || {}) };
    const rows = {};
    const grid = h('div', { class: 'hours-grid' }, ...DAYS.map(([k, label]) => {
        const d = data[k] || {};
        const m = input({ value: d.mattina || '', placeholder: '09:00-13:00', 'aria-label': `${label} mattina`, maxlength: 11 });
        const p = input({ value: d.pomeriggio || '', placeholder: '15:00-19:00', 'aria-label': `${label} pomeriggio`, maxlength: 11 });
        const c = h('input', { type: 'checkbox', checked: !!d.chiuso });
        const row = h('div', { class: 'hour-row' + (d.chiuso ? ' closed' : '') }, h('strong', { text: label }), m, p, h('label', { class: 'switch' }, c, 'Chiuso'));
        c.addEventListener('change', () => row.classList.toggle('closed', c.checked));
        rows[k] = { m, p, c };
        return row;
    }));
    const save = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva orari');
    save.addEventListener('click', () => {
        const out = {};
        for (const [k, label] of DAYS) {
            const r = rows[k];
            const norm = (v) => v.replace(/\s|–/g, (x) => x === '–' ? '-' : '');
            const m = norm(r.m.value), p = norm(r.p.value);
            for (const [v, el] of [[m, r.m], [p, r.p]]) {
                if (v && !RANGE.test(v)) { toast(`${label}: usa il formato 09:00-13:00`, 'error'); el.focus(); return; }
            }
            out[k] = { mattina: m, pomeriggio: p, chiuso: r.c.checked };
        }
        guarded(save, () => setDoc(doc(db, 'site', 'hours'), out), 'Orari salvati');
    });
    return card('Orari di apertura', h('p', { class: 'card-sub', text: 'Formato: 09:00-13:00. Lascia vuoto il pomeriggio se il giorno ha un solo turno. Il sito mostra in automatico “Aperto ora” o “Chiuso”.' }), grid, h('div', { class: 'actions' }, save));
}

// ════════════════════════════════════════════════════════════════
//  Banner
// ════════════════════════════════════════════════════════════════
function viewBanner() {
    const b = D.site.banner || {};
    const en = h('input', { type: 'checkbox', checked: !!b.enabled });
    const text = input({ value: b.text || '', maxlength: 200, placeholder: 'es. Chiusi per ferie dal 10 al 20 agosto' });
    const type = h('select', null, h('option', { value: '' }, 'Rosso (avviso)'), h('option', { value: 'warn' }, 'Arancione (attenzione)'), h('option', { value: 'dark' }, 'Scuro (informazione)'));
    type.value = b.type || '';
    const link = input({ value: b.link || '', maxlength: 300, placeholder: 'https://… oppure #contatti (facoltativo)' });
    const prev = h('div', { class: 'banner-preview' });
    const upd = () => {
        prev.textContent = text.value || 'Anteprima del banner';
        prev.style.background = type.value === 'warn' ? '#B45309' : type.value === 'dark' ? '#1E1517' : 'var(--red)';
        prev.style.opacity = en.checked ? '1' : '.45';
    };
    [en, text, type, link].forEach(x => x.addEventListener('input', upd)); type.addEventListener('change', upd); upd();
    const save = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva banner');
    save.addEventListener('click', () => {
        const l = link.value.trim();
        if (l && !/^(https:\/\/|#)[^\s"<>]*$/i.test(l)) { toast('Il link deve iniziare con https:// oppure #', 'error'); return; }
        if (en.checked && !text.value.trim()) { toast('Scrivi il testo del banner.', 'error'); return; }
        guarded(save, () => setDoc(doc(db, 'site', 'banner'), { enabled: en.checked, text: text.value.trim(), type: type.value, link: l }), en.checked ? 'Banner pubblicato' : 'Banner salvato (non visibile)');
    });
    return card('Banner in cima al sito', h('p', { class: 'card-sub', text: 'Per ferie, promozioni o avvisi importanti.' }),
        h('div', { class: 'fields' }, h('label', { class: 'switch full' }, en, 'Mostra il banner'), field('Testo', text, 'full'), field('Colore', type), field('Link', link)),
        prev, h('div', { class: 'actions' }, save));
}

// ════════════════════════════════════════════════════════════════
//  Aspetto e SEO
// ════════════════════════════════════════════════════════════════
function viewLook() {
    const accent = (D.site.theme?.accent || DEFAULT_THEME.accent).toUpperCase();
    const picker = h('input', { type: 'color', value: accent, 'aria-label': 'Colore principale' });
    const hex = input({ value: accent, maxlength: 7, style: { maxWidth: '130px' } });
    const sync = (v) => { if (/^#[0-9a-f]{6}$/i.test(v)) { picker.value = v; hex.value = v.toUpperCase(); document.documentElement.style.setProperty('--red', v); } };
    picker.addEventListener('input', () => sync(picker.value));
    hex.addEventListener('input', () => sync(hex.value.trim()));
    const sw = h('div', { class: 'swatches' }, ...['#C0021A', '#A3001B', '#D7263D', '#9B1B30', '#B3122E', '#7F0A1E'].map(c => h('button', { type: 'button', title: c, 'aria-label': `Usa ${c}`, style: { background: c }, onclick: () => sync(c) })));
    const saveT = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva colore');
    saveT.addEventListener('click', () => {
        const v = hex.value.trim();
        if (!/^#[0-9a-f]{6}$/i.test(v)) { toast('Colore non valido (es. #C0021A).', 'error'); return; }
        guarded(saveT, () => setDoc(doc(db, 'site', 'theme'), { accent: v.toUpperCase() }), 'Colore salvato');
    });
    const resetT = h('button', { class: 'btn btn-line', type: 'button', onclick: () => sync(DEFAULT_THEME.accent) }, 'Rosso originale');

    const s = D.site.seo || {};
    const title = input({ value: s.title || '', maxlength: 70, placeholder: 'La tua Sartoria — Sartoria Talenti, Roma' });
    const desc = h('textarea', { rows: 3, maxlength: 170, placeholder: 'Sartoria a Roma: orli, cerniere, abiti su misura…' }, s.description || '');
    const og = input({ value: s.ogImage || '', maxlength: 500, placeholder: 'logo.png' });
    const cnt = (el, max) => { const sp = h('span', { class: 'hint' }); const u = () => { sp.textContent = `${el.value.length}/${max} caratteri`; }; el.addEventListener('input', u); u(); return sp; };
    const saveS = h('button', { class: 'btn btn-red', type: 'button' }, 'Salva SEO');
    saveS.addEventListener('click', () => {
        if (og.value.trim() && !safeImageSrc(og.value)) { toast('Immagine di anteprima non valida.', 'error'); return; }
        guarded(saveS, () => setDoc(doc(db, 'site', 'seo'), { title: title.value.trim(), description: desc.value.trim(), ogImage: og.value.trim() }), 'SEO salvato');
    });
    return [
        card('Colore principale', h('p', { class: 'card-sub', text: 'Il rosso usato per pulsanti, dettagli e il filo della home. Il bianco resta il colore di base.' }),
            h('div', { class: 'color-row' }, picker, hex), sw, h('div', { class: 'actions' }, resetT, saveT)),
        card('Motori di ricerca e condivisione', h('div', { class: 'fields' },
            field('Titolo della pagina', title, 'full'), cnt(title, 70),
            field('Descrizione', desc, 'full'), cnt(desc, 170),
            field('Immagine di anteprima', og, 'full', 'Mostrata quando il sito viene condiviso su WhatsApp o social.')),
            h('div', { class: 'actions' }, saveS))
    ];
}

// ════════════════════════════════════════════════════════════════
//  Strumenti: importazione dal vecchio sito, visitatori bloccati
// ════════════════════════════════════════════════════════════════
function readLegacy() {
    const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
    const works = get('works') || {};
    const legacyWorks = Object.entries(works).filter(([, w]) => w && w.title && safeImageSrc(w.image) && !/unsplash/.test(w.image));
    return { works: legacyWorks, cms: get('cmsData'), hours: get('orariData'), banner: get('siteBanner'), seo: get('seoSettings'), colors: get('siteColors') };
}
function viewTools() {
    const L = readLegacy();
    const found = [
        L.works.length && `${L.works.length} lavori`, L.cms && Object.keys(L.cms).length && 'testi e prezzi', L.hours && 'orari',
        L.banner?.text && 'banner', L.seo && 'SEO', L.colors?.primary && 'colore'
    ].filter(Boolean);
    const imp = h('button', { class: 'btn btn-red', type: 'button', disabled: !found.length }, 'Importa nel database');
    imp.addEventListener('click', async () => {
        if (!await confirmDlg('Importare i dati del vecchio sito?', 'I lavori già presenti con lo stesso ID verranno aggiornati. Testi, orari e impostazioni verranno sovrascritti.', 'Importa')) return;
        const ops = [];
        let order = D.works.reduce((m, w) => Math.max(m, w.order || 0), 0);
        for (const [id, w] of L.works) {
            const exists = D.works.find(x => x.id === id);
            ops.push(b => b.set(doc(db, 'works', id), {
                title: String(w.title).slice(0, 120), image: String(w.image).slice(0, 500), description: '', category: '',
                published: true, order: exists?.order ?? ++order, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
            }));
        }
        if (L.cms && typeof L.cms === 'object') {
            const clean = Object.fromEntries(Object.entries(L.cms).filter(([k, v]) => k in CMS_DEFAULTS && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 1500)]));
            ops.push(b => b.set(doc(db, 'site', 'content'), clean, { merge: true }));
        }
        if (L.hours && typeof L.hours === 'object') {
            const out = {};
            for (const [k] of DAYS) { const d = L.hours[k] || DEFAULT_HOURS[k]; out[k] = { mattina: String(d.mattina || ''), pomeriggio: String(d.pomeriggio || ''), chiuso: !!d.chiuso }; }
            ops.push(b => b.set(doc(db, 'site', 'hours'), out));
        }
        if (L.banner?.text) ops.push(b => b.set(doc(db, 'site', 'banner'), {
            enabled: !!L.banner.enabled, text: String(L.banner.text).slice(0, 200), type: /warn/.test(L.banner.type || '') ? 'warn' : '',
            link: /^(https:\/\/|#)/.test(L.banner.link || '') ? L.banner.link : ''
        }));
        if (L.seo) ops.push(b => b.set(doc(db, 'site', 'seo'), { title: String(L.seo.title || ''), description: String(L.seo.description || ''), ogImage: safeImageSrc(L.seo.ogImage) }));
        if (/^#[0-9a-f]{6}$/i.test(L.colors?.primary || '')) ops.push(b => b.set(doc(db, 'site', 'theme'), { accent: L.colors.primary.toUpperCase() }));
        await guarded(imp, () => commitInChunks(ops), 'Dati importati');
    });

    const seed = h('button', { class: 'btn btn-line', type: 'button' }, 'Crea i 2 lavori iniziali');
    seed.addEventListener('click', () => {
        let order = D.works.reduce((m, w) => Math.max(m, w.order || 0), 0);
        const base = [['w1', 'Lavoro sartoriale', 'Foto1.png'], ['w2', 'La nostra sartoria', 'Foto2.png']].filter(([id]) => !D.works.some(w => w.id === id));
        if (!base.length) { toast('I lavori iniziali esistono già.', 'info'); return; }
        guarded(seed, () => commitInChunks(base.map(([id, title, image]) => b => b.set(doc(db, 'works', id), {
            title, image, description: '', category: '', published: true, order: ++order, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        }))), 'Lavori iniziali creati');
    });

    const bannedList = D.banned.size ? h('ul', { class: 'feed' }, ...[...D.banned.entries()].map(([uid, b]) => h('li', null,
        h('span', { class: 'feed-ic', html: icon('ban') }),
        h('div', { class: 'feed-body' }, h('p', null, h('b', { text: b.name || 'Visitatore anonimo' })), h('span', { class: 'feed-time', text: `ID ${uid.slice(0, 10)}… · bloccato ${timeAgo(b.at)}` })),
        h('button', { class: 'btn btn-line btn-sm', type: 'button', onclick: () => unban(uid) }, 'Sblocca'))))
        : h('div', { class: 'empty', text: 'Nessun visitatore bloccato.' });

    return [
        card('Importa dal vecchio sito',
            h('p', { class: 'card-sub', text: 'Il vecchio sito salvava i dati solo nel browser di chi lo usava. Apri questo pannello dallo stesso browser e dallo stesso indirizzo in cui gestivi il vecchio sito: i tuoi lavori, testi, orari e impostazioni verranno copiati nel database online. Commenti e reazioni dei visitatori non sono recuperabili, perché non erano mai stati salvati online.' }),
            h('p', null, found.length ? `Trovato in questo browser: ${found.join(', ')}.` : h('span', { class: 'muted', text: 'Nessun dato del vecchio sito trovato in questo browser.' })),
            h('div', { class: 'actions', style: { justifyContent: 'flex-start' } }, imp, seed)),
        card('Visitatori bloccati', bannedList),
        card('Sicurezza dell\'accesso', h('ul', { class: 'feed' },
            ...[
                ['🔐', 'Password gestita e cifrata da Firebase Authentication: non è scritta da nessuna parte nel codice del sito.'],
                ['🛡️', 'Ogni modifica viene verificata dal server (Firestore Rules): solo gli account nella raccolta “admins” possono scrivere.'],
                ['⏱️', 'La sessione termina alla chiusura della scheda e dopo 30 minuti di inattività.'],
                ['🚫', 'Dopo 5 tentativi errati il modulo di accesso si blocca, e Firebase limita i tentativi anche lato server.']
            ].map(([ic, t]) => h('li', null, h('span', { class: 'feed-ic', text: ic }), h('div', { class: 'feed-body' }, h('p', { text: t }))))))
    ];
}
