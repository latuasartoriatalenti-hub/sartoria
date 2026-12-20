import { auth, db } from './firebase.js';
import { onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import {
    collection, doc, onSnapshot, query, orderBy, limit, setDoc, updateDoc, deleteDoc,
    writeBatch, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import {
    REACTIONS, REACTION_BY_ID, QUICK_COMMENTS, CMS_DEFAULTS, SERVICE_COUNT, DAYS, DEFAULT_HOURS,
    h, $, $$, waLink, telLink, mapsLink, mapsEmbed, safeImageSrc, timeAgo, toDate, openStatus,
    toast, friendlyError, reducedMotion
} from './common.js';

// ════════════════════════════════════════════════════════════════
//  Stato
// ════════════════════════════════════════════════════════════════
const S = {
    uid: null,
    authFailed: false,
    cms: { ...CMS_DEFAULTS },
    hours: DEFAULT_HOURS,
    works: [],
    reactions: new Map(),   // id -> {workId, uid, type}
    comments: [],           // [{id, ...}]
    votes: new Map(),       // id -> {cid, uid, v}
    ratings: new Map(),     // uid -> {stars}
    openWork: null,
    replyTo: null,
    lastPost: 0
};
const COMMENT_GAP_MS = 15000;
const SITE_ID = '__site';

// ════════════════════════════════════════════════════════════════
//  Autenticazione anonima (nessuna registrazione per i visitatori)
// ════════════════════════════════════════════════════════════════
let authReady;
const authPromise = new Promise(res => { authReady = res; });
onAuthStateChanged(auth, user => {
    if (user) { S.uid = user.uid; authReady(user); rerenderInteractive(); return; }
    signInAnonymously(auth).catch(e => {
        S.authFailed = true;
        console.warn('Accesso anonimo non disponibile:', e.code);
        authReady(null);
    });
});
async function ensureAuth() {
    const u = await authPromise;
    if (!u || !S.uid) { toast(friendlyError({ code: 'admin-restricted-operation' }), 'error'); return false; }
    return true;
}

// ════════════════════════════════════════════════════════════════
//  Contenuti (CMS), orari, banner, SEO, tema
// ════════════════════════════════════════════════════════════════
function cms(key) {
    const v = S.cms[key];
    return (v === undefined || v === null || v === '') ? (CMS_DEFAULTS[key] ?? '') : v;
}
function applyCMS() {
    $$('[data-cms]').forEach(el => { el.textContent = cms(el.dataset.cms); });
    applyContactLinks();
    renderPrices();
    const addr = cms('contact-address');
    const mf = $('#mapFrame');
    const src = mapsEmbed(addr);
    if (mf.getAttribute('src') !== src) mf.setAttribute('src', src);
    $('#mapsLink').href = mapsLink(addr);
    $('#cMap').href = mapsLink(addr);
}
function applyContactLinks() {
    const waNumber = cms('contact-whatsapp') || cms('contact-natalia-phone');
    $$('[data-wa]').forEach(a => {
        const link = waLink(waNumber, a.dataset.waText || cms('wa-message'));
        if (link) a.href = link;
    });
    const tel = telLink(cms('contact-natalia-phone'));
    if (tel) $('#cTel').href = tel;
    $('#cMail').href = 'mailto:' + cms('contact-email').trim();
}
function renderPrices() {
    const list = $('#priceList');
    list.replaceChildren();
    for (let i = 1; i <= SERVICE_COUNT; i++) {
        const name = cms(`svc-name-${i}`);
        if (!name.trim()) continue;
        list.append(h('li', { class: 'price' },
            h('div', { class: 'price-head' },
                h('span', { class: 'price-name', text: name }),
                h('span', { class: 'price-dots', 'aria-hidden': 'true' }),
                h('span', { class: 'price-val', text: cms(`svc-price-${i}`) })),
            cms(`svc-sub-${i}`) ? h('p', { class: 'price-sub', text: cms(`svc-sub-${i}`) }) : null,
            h('p', { class: 'price-desc', text: cms(`svc-desc-${i}`) })));
    }
}
function renderHours() {
    const dl = $('#hoursList');
    dl.replaceChildren();
    const st = openStatus(S.hours);
    for (const [key, label] of DAYS) {
        const d = S.hours[key] || {};
        const slots = [d.mattina, d.pomeriggio].filter(Boolean).map(s => s.replace('-', '–'));
        const closed = d.chiuso || !slots.length;
        const today = key === st.today;
        dl.append(
            h('dt', { class: today ? 'today' : null }, label + (today ? ' (oggi)' : '')),
            h('dd', { class: [closed ? 'closed' : '', today ? 'today' : ''].join(' ').trim() || null }, closed ? 'Chiuso' : slots.join('   '))
        );
    }
    const pill = $('#openPill');
    pill.classList.toggle('open', st.open);
    pill.querySelector('.txt').textContent = st.text;
    const hs = $('#heroStatus');
    hs.classList.toggle('open', st.open);
    hs.textContent = st.open ? 'Aperto ora' : 'Ora chiuso';
}
function applyBanner(b) {
    const el = $('#siteBanner');
    if (!b?.enabled || !b.text) { el.hidden = true; return; }
    el.className = 'site-banner ' + (['warn', 'dark'].includes(b.type) ? b.type : '');
    const link = String(b.link || '').trim();
    const safe = /^(https:\/\/|#)[^\s"<>]*$/i.test(link) ? link : '';
    el.replaceChildren(safe ? h('a', { href: safe, ...(safe.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}), text: b.text }) : b.text);
    el.hidden = false;
}
function applySEO(s) {
    if (!s) return;
    if (s.title) { document.title = s.title; setMeta('property', 'og:title', s.title); }
    if (s.description) { setMeta('name', 'description', s.description); setMeta('property', 'og:description', s.description); }
    if (s.ogImage && safeImageSrc(s.ogImage)) setMeta('property', 'og:image', safeImageSrc(s.ogImage));
}
function setMeta(attr, key, value) {
    let m = document.head.querySelector(`meta[${attr}="${key}"]`);
    if (!m) { m = h('meta', { [attr]: key }); document.head.append(m); }
    m.setAttribute('content', value);
}
export function applyTheme(t) {
    const hex = String(t?.accent || '');
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const mix = (k, c) => Math.round(c * k).toString(16).padStart(2, '0');
    const tint = (c) => Math.round(c + (255 - c) * .92).toString(16).padStart(2, '0');
    const root = document.documentElement.style;
    root.setProperty('--red', hex);
    root.setProperty('--red-deep', '#' + mix(.74, r) + mix(.74, g) + mix(.74, b));
    root.setProperty('--red-tint', '#' + tint(r) + tint(g) + tint(b));
    $('meta[name="theme-color"]')?.setAttribute('content', hex);
}

// ════════════════════════════════════════════════════════════════
//  Statistiche derivate
// ════════════════════════════════════════════════════════════════
function reactionStats(workId) {
    const counts = Object.fromEntries(REACTIONS.map(r => [r.id, 0]));
    let mine = null, total = 0;
    for (const r of S.reactions.values()) {
        if (r.workId !== workId || !counts.hasOwnProperty(r.type)) continue;
        counts[r.type]++; total++;
        if (r.uid === S.uid) mine = r.type;
    }
    return { counts, mine, total };
}
function commentsFor(workId) {
    const ids = new Set();
    const all = S.comments.filter(c => c.workId === workId);
    all.forEach(c => ids.add(c.id));
    // le risposte il cui commento padre è stato eliminato non vengono mostrate
    return all.filter(c => !c.parentId || ids.has(c.parentId));
}
function voteStats(cid) {
    let up = 0, down = 0, mine = 0;
    for (const v of S.votes.values()) {
        if (v.cid !== cid) continue;
        if (v.v === 1) up++; else if (v.v === -1) down++;
        if (v.uid === S.uid) mine = v.v;
    }
    return { up, down, mine };
}

// ════════════════════════════════════════════════════════════════
//  Galleria lavori
// ════════════════════════════════════════════════════════════════
const cards = new Map();
function visibleWorks() { return S.works.filter(w => w.published !== false && safeImageSrc(w.image)); }

function renderWorks() {
    const grid = $('#worksGrid');
    const works = visibleWorks();
    $('#worksEmpty')?.remove();
    if (!works.length) {
        cards.forEach(c => c.remove()); cards.clear();
        grid.replaceChildren(h('div', { class: 'works-empty', id: 'worksEmpty', text: 'Nuovi lavori in arrivo. Torna a trovarci presto!' }));
        return;
    }
    const keep = new Set(works.map(w => w.id));
    for (const [id, el] of cards) if (!keep.has(id)) { el.remove(); cards.delete(id); }
    works.forEach((w, i) => {
        let card = cards.get(w.id);
        if (!card) {
            card = buildCard(w.id);
            card.style.setProperty('--i', String(Math.min(i, 8)));
            cards.set(w.id, card);
        }
        updateCard(card, w);
        grid.append(card); // append mantiene l'ordine senza ricreare gli elementi
    });
    const hero = $('#heroPhoto img');
    const first = safeImageSrc(works[0].image);
    if (hero && first && hero.getAttribute('src') !== first) { hero.src = first; hero.alt = works[0].title; }
}
function buildCard(id) {
    const card = h('article', { class: 'work', dataset: { id } },
        h('button', { class: 'work-photo', type: 'button', onclick: () => openWork(id) },
            h('img', { loading: 'lazy', decoding: 'async', alt: '' }),
            h('span', { class: 'work-cat', hidden: true })),
        h('div', { class: 'work-meta' },
            h('h3', { class: 'work-title' }),
            h('div', { class: 'work-stats' })),
        h('div', { class: 'react-bar' }));
    return card;
}
function updateCard(card, w) {
    const img = card.querySelector('.work-photo img');
    const src = safeImageSrc(w.image);
    if (img.getAttribute('src') !== src) img.src = src;
    img.alt = w.title || 'Lavoro';
    card.querySelector('.work-photo').setAttribute('aria-label', `Apri “${w.title}”`);
    const cat = card.querySelector('.work-cat');
    cat.hidden = !w.category; cat.textContent = w.category || '';
    card.querySelector('.work-title').textContent = w.title || 'Lavoro';
    const st = reactionStats(w.id);
    const nComments = commentsFor(w.id).length;
    card.querySelector('.work-stats').replaceChildren(
        h('span', { title: 'Reazioni' }, h('span', { 'aria-hidden': 'true' }, '♥'), String(st.total)),
        h('span', { title: 'Commenti', html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-chat"/></svg>' }, String(nComments)));
    renderReactBar(card.querySelector('.react-bar'), w.id, st);
}
function renderReactBar(bar, workId, st) {
    const top = REACTIONS.filter(r => st.counts[r.id] > 0 || r.id === st.mine)
        .sort((a, b) => st.counts[b.id] - st.counts[a.id]).slice(0, 3);
    const shown = top.length ? top : REACTIONS.slice(0, 3);
    bar.replaceChildren(
        ...shown.map(r => h('button', {
            class: 'react-chip' + (st.mine === r.id ? ' mine' : ''), type: 'button',
            title: r.label, 'aria-label': `${r.label} (${st.counts[r.id]})`, 'aria-pressed': String(st.mine === r.id),
            onclick: (e) => toggleReaction(workId, r.id, e.currentTarget)
        }, h('span', { class: 'e', 'aria-hidden': 'true' }, r.emoji), st.counts[r.id] ? String(st.counts[r.id]) : '')),
        h('button', {
            class: 'react-chip react-add', type: 'button', 'aria-label': 'Tutte le reazioni', title: 'Tutte le reazioni',
            'aria-haspopup': 'dialog', html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-plus"/></svg>',
            onclick: (e) => openReactPop(workId, e.currentTarget)
        }));
}

// ── Pannello reazioni completo ──────────────────────────────────
function buildReactPanel(container, workId) {
    const st = reactionStats(workId);
    const groups = [['pos', 'Positive'], ['neu', 'Neutrali'], ['neg', 'Critiche']];
    container.replaceChildren(
        ...groups.map(([tone, label]) => h('div', { class: 'react-group' },
            h('p', { class: 'react-group-label', text: label }),
            h('div', { class: 'react-options' }, ...REACTIONS.filter(r => r.tone === tone).map(r =>
                h('button', {
                    class: 'react-opt' + (st.mine === r.id ? ' mine' : ''), type: 'button', dataset: { r: r.id },
                    'aria-pressed': String(st.mine === r.id),
                    onclick: (e) => toggleReaction(workId, r.id, e.currentTarget)
                }, h('span', { class: 'e', 'aria-hidden': 'true' }, r.emoji), r.label, h('span', { class: 'n' }, String(st.counts[r.id] || '')))))
        )),
        h('p', { class: 'react-hint', text: st.mine ? 'Tocca di nuovo la tua reazione per toglierla, o scegline un’altra.' : `${st.total} ${st.total === 1 ? 'reazione' : 'reazioni'} · scegli la tua` })
    );
}
let pop = null;
function openReactPop(workId, anchor) {
    closeReactPop();
    pop = h('div', { class: 'react-panel react-pop', role: 'dialog', 'aria-label': 'Reazioni', dataset: { work: workId } });
    buildReactPanel(pop, workId);
    document.body.append(pop);
    const r = anchor.getBoundingClientRect();
    const w = pop.offsetWidth;
    const left = Math.max(12, Math.min(window.scrollX + r.left - w / 2 + r.width / 2, window.scrollX + document.documentElement.clientWidth - w - 12));
    let top = window.scrollY + r.bottom + 8;
    if (r.bottom + pop.offsetHeight + 16 > window.innerHeight) {
        const minTop = window.scrollY + $('#topbar').offsetHeight + 8;
        top = Math.max(minTop, window.scrollY + r.top - pop.offsetHeight - 8);
    }
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop.querySelector('button')?.focus({ preventScroll: true });
    setTimeout(() => document.addEventListener('click', outsidePop), 0);
}
function outsidePop(e) { if (pop && !pop.contains(e.target)) closeReactPop(); }
function closeReactPop() {
    if (!pop) return;
    pop.remove(); pop = null;
    document.removeEventListener('click', outsidePop);
}

async function toggleReaction(workId, type, btn) {
    if (!(await ensureAuth())) return;
    const rid = `${workId}_${S.uid}`;
    const ref = doc(db, 'reactions', rid);
    const cur = S.reactions.get(rid);
    try {
        if (cur && cur.type === type) {
            await deleteDoc(ref);
        } else if (cur) {
            await updateDoc(ref, { type, at: serverTimestamp() });
            burst(btn, REACTION_BY_ID[type].emoji);
        } else {
            await setDoc(ref, { workId, uid: S.uid, type, at: serverTimestamp() });
            burst(btn, REACTION_BY_ID[type].emoji);
        }
    } catch (e) {
        toast(e.code?.includes('permission') ? 'Un attimo: stai cambiando reazione troppo in fretta.' : friendlyError(e), 'error');
    }
}
function burst(btn, emoji) {
    if (!btn || reducedMotion()) return;
    const r = btn.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + Math.random() * .6;
        const d = 34 + Math.random() * 26;
        const el = h('span', { class: 'burst', 'aria-hidden': 'true', text: emoji });
        el.style.left = (r.left + r.width / 2 - 10) + 'px';
        el.style.top = (r.top + r.height / 2 - 12) + 'px';
        el.style.setProperty('--dx', Math.cos(a) * d + 'px');
        el.style.setProperty('--dy', Math.sin(a) * d - 20 + 'px');
        document.body.append(el);
        setTimeout(() => el.remove(), 850);
    }
}

// ════════════════════════════════════════════════════════════════
//  Modale dettaglio lavoro
// ════════════════════════════════════════════════════════════════
const modal = $('#workModal');
function openWork(id) {
    const w = S.works.find(x => x.id === id);
    if (!w) return;
    S.openWork = id; S.replyTo = null;
    $('#wmImg').src = safeImageSrc(w.image);
    $('#wmImg').alt = w.title;
    $('#wmTitle').textContent = w.title;
    $('#wmDesc').textContent = w.description || '';
    renderModalLive();
    setReply(null);
    if (!modal.open) modal.showModal();
    history.replaceState(null, '', '#lavoro-' + encodeURIComponent(id));
}
function closeWork() {
    if (modal.open) modal.close();
}
modal.addEventListener('close', () => {
    S.openWork = null;
    if (location.hash.startsWith('#lavoro-')) history.replaceState(null, '', location.pathname + location.search);
});
modal.addEventListener('click', e => {
    if (e.target === modal || e.target.closest('[data-close]')) closeWork();
});
function renderModalLive() {
    const id = S.openWork;
    if (!id) return;
    if (!S.works.some(w => w.id === id)) { closeWork(); return; }
    buildReactPanel($('#wmReactions'), id);
    const list = commentsFor(id);
    $('#wmCount').textContent = list.length ? `(${list.length})` : '';
    renderComments($('#wmList'), id, 'Nessun commento ancora. Sii il primo!');
}
$('#wmQuick').append(...QUICK_COMMENTS.map(q => h('button', {
    type: 'button', text: q,
    onclick: () => S.openWork && postComment(S.openWork, q, getName(), null, true)
})));
$('#wmReplyTo button').addEventListener('click', () => setReply(null));
function setReply(c) {
    S.replyTo = c ? c.id : null;
    const box = $('#wmReplyTo');
    box.hidden = !c;
    if (c) {
        box.querySelector('span').textContent = `Rispondi a ${c.name || 'Visitatore'}`;
        $('#wmForm textarea').focus();
    }
}

// ════════════════════════════════════════════════════════════════
//  Commenti
// ════════════════════════════════════════════════════════════════
function getName() { try { return localStorage.getItem('st_name') || ''; } catch { return ''; } }
function setName(n) { try { localStorage.setItem('st_name', n); } catch { /* storage non disponibile */ } }

function renderComments(ul, workId, emptyText) {
    const all = commentsFor(workId);
    const top = all.filter(c => !c.parentId).sort((a, b) => ms(b.at) - ms(a.at));
    const kids = new Map();
    all.filter(c => c.parentId).sort((a, b) => ms(a.at) - ms(b.at))
        .forEach(c => { if (!kids.has(c.parentId)) kids.set(c.parentId, []); kids.get(c.parentId).push(c); });
    if (!top.length) { ul.replaceChildren(h('li', { class: 'empty', text: emptyText })); return; }
    ul.replaceChildren(...top.map(c => commentEl(c, workId, kids.get(c.id) || [], true)));
}
function ms(ts) { const d = toDate(ts); return d ? d.getTime() : Date.now(); }
const AV_COLORS = ['#C0021A', '#8E0013', '#1E1517', '#6E2A35', '#A33B4A', '#4B3A3E'];
function avatarFor(c) {
    const name = (c.name || 'V').trim();
    let hsh = 0; for (const ch of c.uid || name) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    return h('span', { class: 'avatar', 'aria-hidden': 'true', style: { background: AV_COLORS[hsh % AV_COLORS.length] }, text: name[0].toUpperCase() });
}
function commentEl(c, workId, replies, canReply) {
    const vs = voteStats(c.id);
    const own = c.uid === S.uid;
    const li = h('li', { class: 'comment' },
        h('div', { class: 'comment-head' },
            avatarFor(c),
            h('span', { class: 'comment-name', text: c.name || 'Visitatore' }),
            own ? h('span', { class: 'comment-you', text: 'tu' }) : null,
            h('span', { class: 'comment-time', text: timeAgo(c.at) })),
        h('p', { class: 'comment-text', text: c.text }),
        h('div', { class: 'comment-actions' },
            h('button', {
                class: 'c-act' + (vs.mine === 1 ? ' on' : ''), type: 'button', 'aria-pressed': String(vs.mine === 1), 'aria-label': 'Mi piace',
                html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-up"/></svg>',
                onclick: () => vote(c.id, 1)
            }, vs.up ? String(vs.up) : ''),
            h('button', {
                class: 'c-act down' + (vs.mine === -1 ? ' on' : ''), type: 'button', 'aria-pressed': String(vs.mine === -1), 'aria-label': 'Non mi piace',
                html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-down"/></svg>',
                onclick: () => vote(c.id, -1)
            }, vs.down ? String(vs.down) : ''),
            canReply && !c.parentId ? h('button', {
                class: 'c-act', type: 'button', html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-reply"/></svg>',
                onclick: () => startReply(c, workId)
            }, 'Rispondi') : null,
            own ? h('button', {
                class: 'c-act', type: 'button', 'aria-label': 'Elimina il mio commento',
                html: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-trash"/></svg>',
                onclick: () => removeComment(c.id)
            }) : null));
    if (replies.length) li.append(h('ul', { class: 'replies' }, ...replies.map(r => commentEl(r, workId, [], false))));
    return li;
}
function startReply(c, workId) {
    if (workId === SITE_ID) {
        siteReplyTo = c.id;
        const f = $('#siteOpinionForm');
        f.text.placeholder = `Rispondi a ${c.name || 'Visitatore'}…`;
        f.text.focus();
        return;
    }
    setReply(c);
}
async function postComment(workId, text, name, parentId, quick = false) {
    text = String(text || '').trim().slice(0, 500);
    name = String(name || '').trim().slice(0, 40);
    if (!text) return false;
    const wait = COMMENT_GAP_MS - (Date.now() - S.lastPost);
    if (wait > 0) { toast(`Puoi commentare di nuovo tra ${Math.ceil(wait / 1000)} s.`, 'info'); return false; }
    if (!(await ensureAuth())) return false;
    const batch = writeBatch(db);
    const ref = doc(collection(db, 'comments'));
    batch.set(doc(db, 'throttle', S.uid), { lastComment: serverTimestamp(), lastId: ref.id });
    batch.set(ref, { workId, uid: S.uid, name, text, parentId: parentId || null, quick, at: serverTimestamp() });
    try {
        await batch.commit();
        S.lastPost = Date.now();
        if (name) setName(name);
        toast(parentId ? 'Risposta pubblicata' : 'Commento pubblicato', 'success');
        return true;
    } catch (e) {
        toast(e.code?.includes('permission') ? 'Attendi qualche secondo prima di commentare di nuovo.' : friendlyError(e), 'error');
        return false;
    }
}
async function removeComment(id) {
    if (!confirm('Eliminare il tuo commento?')) return;
    try { await deleteDoc(doc(db, 'comments', id)); toast('Commento eliminato', 'success'); }
    catch (e) { toast(friendlyError(e), 'error'); }
}
async function vote(cid, v) {
    if (!(await ensureAuth())) return;
    const vid = `${cid}_${S.uid}`;
    const ref = doc(db, 'votes', vid);
    const cur = S.votes.get(vid);
    try {
        if (cur && cur.v === v) await deleteDoc(ref);
        else if (cur) await updateDoc(ref, { v, at: serverTimestamp() });
        else await setDoc(ref, { cid, uid: S.uid, v, at: serverTimestamp() });
    } catch (e) { toast(e.code?.includes('permission') ? 'Un attimo, troppo veloce!' : friendlyError(e), 'error'); }
}

function wireForm(form, getWorkId, getParent, afterPost) {
    const counter = form.querySelector('.counter');
    form.name.value = getName();
    form.text.addEventListener('input', () => { counter.textContent = `${form.text.value.length}/500`; });
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        const ok = await postComment(getWorkId(), form.text.value, form.name.value, getParent());
        btn.disabled = false;
        if (ok) { form.text.value = ''; counter.textContent = '0/500'; afterPost?.(); }
    });
}
wireForm($('#wmForm'), () => S.openWork, () => S.replyTo, () => setReply(null));
let siteReplyTo = null;
wireForm($('#siteOpinionForm'), () => SITE_ID, () => siteReplyTo, () => {
    siteReplyTo = null; $('#siteOpinionForm').text.placeholder = 'Scrivi la tua opinione…';
});

// ════════════════════════════════════════════════════════════════
//  Valutazione a stelle
// ════════════════════════════════════════════════════════════════
const starsWrap = $('#rateStars');
const starBtns = [1, 2, 3, 4, 5].map(n => h('button', {
    class: 'rate-star', type: 'button', role: 'radio', 'aria-label': `${n} ${n === 1 ? 'stella' : 'stelle'}`, text: '★',
    onclick: () => rate(n),
    onmouseenter: () => paintStars(n), onmouseleave: () => paintStars(myRating())
}));
starsWrap.append(...starBtns);
function myRating() { return S.ratings.get(S.uid)?.stars || 0; }
function paintStars(n) { starBtns.forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i + 1 === myRating())); }); }
const RATE_MSG = ['', 'Grazie, ci impegneremo a migliorare.', 'Grazie del riscontro!', 'Grazie! Faremo ancora meglio.', 'Grazie mille, ci fa piacere!', 'Wow, grazie di cuore!'];
async function rate(n) {
    if (!(await ensureAuth())) return;
    try {
        await setDoc(doc(db, 'ratings', S.uid), { stars: n, at: serverTimestamp() });
        $('#rateMsg').textContent = RATE_MSG[n];
    } catch (e) { toast(e.code?.includes('permission') ? 'Un attimo prima di cambiare voto.' : friendlyError(e), 'error'); }
}
function starString(avg) {
    const full = Math.round(avg);
    return h('span', null, ...[1, 2, 3, 4, 5].map(i => h('span', { class: i <= full ? '' : 'off', text: '★' })));
}
function renderRatings() {
    const vals = [...S.ratings.values()].map(r => r.stars).filter(n => n >= 1 && n <= 5);
    const n = vals.length;
    const avg = n ? vals.reduce((a, b) => a + b, 0) / n : 0;
    $('#rateAvg').textContent = n ? avg.toFixed(1).replace('.', ',') : '—';
    $('#rateAvgStars').replaceChildren(starString(avg));
    $('#rateCount').textContent = `${n} ${n === 1 ? 'valutazione' : 'valutazioni'}`;
    paintStars(myRating());
    if (myRating() && !$('#rateMsg').textContent) $('#rateMsg').textContent = 'Hai già votato. Puoi cambiare il tuo voto quando vuoi.';
    const hr = $('#heroRating');
    hr.hidden = !n;
    if (n) {
        hr.querySelector('.stars').replaceChildren(starString(avg));
        hr.querySelector('.hero-rating-text').textContent = `${avg.toFixed(1).replace('.', ',')} su 5 da ${n} ${n === 1 ? 'visitatore' : 'visitatori'}`;
    }
}

// ════════════════════════════════════════════════════════════════
//  Render complessivo (con coalescenza dei frame)
// ════════════════════════════════════════════════════════════════
let raf = 0;
function rerenderInteractive() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
        raf = 0;
        renderWorks();
        renderModalLive();
        renderComments($('#siteOpinions'), SITE_ID, 'Ancora nessuna opinione. Scrivi la prima!');
        renderRatings();
        if (pop) { const id = pop.dataset.work; if (S.works.some(w => w.id === id)) buildReactPanel(pop, id); else closeReactPop(); }
    });
}

// ════════════════════════════════════════════════════════════════
//  Ascolto dati in tempo reale
// ════════════════════════════════════════════════════════════════
const warn = (what) => (e) => console.warn(`Lettura "${what}" non riuscita:`, e.code || e);
onSnapshot(doc(db, 'site', 'content'), s => { S.cms = { ...CMS_DEFAULTS, ...(s.data() || {}) }; applyCMS(); }, warn('content'));
onSnapshot(doc(db, 'site', 'hours'), s => { S.hours = s.exists() ? { ...DEFAULT_HOURS, ...s.data() } : DEFAULT_HOURS; renderHours(); }, warn('hours'));
onSnapshot(doc(db, 'site', 'banner'), s => applyBanner(s.data()), warn('banner'));
onSnapshot(doc(db, 'site', 'seo'), s => applySEO(s.data()), warn('seo'));
onSnapshot(doc(db, 'site', 'theme'), s => applyTheme(s.data()), warn('theme'));
onSnapshot(query(collection(db, 'works'), orderBy('order', 'asc')), s => {
    S.works = s.docs.map(d => ({ id: d.id, ...d.data() }));
    rerenderInteractive();
    deepLink();
}, e => { warn('works')(e); $('#worksEmpty') && ($('#worksEmpty').textContent = 'Impossibile caricare i lavori. Riprova più tardi.'); });
onSnapshot(collection(db, 'reactions'), s => {
    S.reactions = new Map(s.docs.map(d => [d.id, d.data()])); rerenderInteractive();
}, warn('reactions'));
onSnapshot(query(collection(db, 'comments'), orderBy('at', 'desc'), limit(1500)), s => {
    S.comments = s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })); rerenderInteractive();
}, warn('comments'));
onSnapshot(collection(db, 'votes'), s => {
    S.votes = new Map(s.docs.map(d => [d.id, d.data()])); rerenderInteractive();
}, warn('votes'));
onSnapshot(collection(db, 'ratings'), s => {
    S.ratings = new Map(s.docs.map(d => [d.id, d.data()])); rerenderInteractive();
}, warn('ratings'));

let deepLinked = false;
function deepLink() {
    if (deepLinked) return;
    deepLinked = true;
    const m = location.hash.match(/^#lavoro-(.+)$/);
    if (m) openWork(decodeURIComponent(m[1]));
}

// ════════════════════════════════════════════════════════════════
//  UI: menu, scroll, animazioni
// ════════════════════════════════════════════════════════════════
const burger = $('#burger'), nav = $('#nav');
function setMenu(open) { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Chiudi menu' : 'Apri menu'); }
burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { setMenu(false); closeReactPop(); } });

const topbar = $('#topbar');
addEventListener('scroll', () => topbar.classList.toggle('scrolled', scrollY > 8), { passive: true });

const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
}), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
$$('.reveal').forEach(el => io.observe(el));

const navLinks = $$('.nav a');
const spy = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id]').forEach(s => spy.observe(s));

// Il filo rosso: un unico gesto all'apertura della pagina.
(function sewThread() {
    const svg = $('.hero-thread');
    if (!svg || reducedMotion() || !svg.animate) return;
    svg.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }],
        { duration: 2400, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both', delay: 200 });
})();

$('#year').textContent = new Date().getFullYear();
applyCMS();
renderHours();
setInterval(renderHours, 60000);
