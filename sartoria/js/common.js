// Utilità condivise tra sito pubblico e pannello admin.
// Regola d'oro anti-XSS: i dati degli utenti entrano nel DOM solo
// tramite textContent / attributi impostati con h(), mai con innerHTML.

export const REACTIONS = [
    { id: 'wow',         emoji: '🔥', label: 'Wow, fantastico!',        tone: 'pos' },
    { id: 'love',        emoji: '❤️', label: 'Mi piace tantissimo!',    tone: 'pos' },
    { id: 'bravo',       emoji: '👏', label: 'Ottimo lavoro!',          tone: 'pos' },
    { id: 'incredible',  emoji: '🤩', label: 'Incredibile!',            tone: 'pos' },
    { id: 'super',       emoji: '👍', label: 'Super!',                  tone: 'pos' },
    { id: 'interesting', emoji: '🤔', label: 'Lavoro interessante',     tone: 'neu' },
    { id: 'idea',        emoji: '💡', label: 'Ho un\'idea per migliorarlo', tone: 'neu' },
    { id: 'meh',         emoji: '👎', label: 'Poteva essere meglio',    tone: 'neg' },
    { id: 'improve',     emoji: '🛠️', label: 'C\'è qualcosa da migliorare', tone: 'neg' }
];
export const REACTION_BY_ID = Object.fromEntries(REACTIONS.map(r => [r.id, r]));

export const QUICK_COMMENTS = [
    '😍 Che lavoro bellissimo!',
    '🔥 Wow, spettacolare!',
    '👏 Bravi, ottimo lavoro!',
    '💎 Qualità eccellente!',
    '✨ Perfetto, mi piace!',
    '👌 Precisione assoluta!'
];

export const CMS_DEFAULTS = {
    'hero-brand': 'La tua Sartoria',
    'hero-tagline': 'Eleganza • Precisione • Tradizione',
    'about-lead': 'Siamo una sartoria nel cuore di zona Talenti, dove la tradizione sartoriale incontra la cura moderna per ogni tessuto. Da anni lavoriamo con passione per restituire vita ai vostri capi preferiti — e per crearne di nuovi, su misura.',
    'about-p2': 'Il nostro motto è semplice: Per ogni tessuto, abbiamo la soluzione. Che si tratti di un abito da cerimonia da restaurare, di tendaggi da rinnovare o di una pelliccia da rimettere a modello — il nostro team è pronto ad accogliere ogni sfida con competenza e precisione.',
    'about-p3': 'Nataliya guida la sartoria con anni di esperienza nel cucito e nelle modifiche sartoriali, seguendo ogni dettaglio con passione e maestria artigianale. Ogni capo che entra in sartoria viene esaminato con attenzione: il tessuto, il taglio, la vestibilità — prima ancora di prendere ago e filo, capiamo davvero cosa serve a quel capo per tornare perfetto.',
    'about-p4': 'Lavoriamo sia con i clienti di sempre, che ci affidano i capi della famiglia da anni, sia con chi ci scopre per la prima volta: il livello di cura è lo stesso per tutti. Piccole modifiche o progetti su misura, ogni lavoro esce dalla sartoria controllato a mano, capo per capo.',
    'about-p5': 'Ogni cliente è unico. Ogni lavoro merita attenzione, rispetto e qualità.',
    'svc-name-1': 'Orlo a macchina', 'svc-sub-1': '', 'svc-price-1': '8€',
    'svc-desc-1': 'Accorciamo o allunghiamo pantaloni, gonne, abiti e maniche con rifinitura a macchina. Rapido, preciso e duraturo.',
    'svc-name-2': 'Orlo classico a mano', 'svc-sub-2': '', 'svc-price-2': '10€',
    'svc-desc-2': 'Per pantaloni eleganti e capi sartoriali, eseguiamo esclusivamente l\'orlo a mano — invisibile all\'esterno, impeccabile al tatto.',
    'svc-name-3': 'Orlo originale jeans', 'svc-sub-3': '', 'svc-price-3': '12€',
    'svc-desc-3': 'Accorciamo i jeans mantenendo l\'orlo vintage originale, con cuciture che conservano l\'estetica autentica del capo.',
    'svc-name-4': 'Cambio cerniera (lampo)', 'svc-sub-4': '', 'svc-price-4': 'da 10€',
    'svc-desc-4': 'Sostituiamo cerniere rotte o difettose su pantaloni, jeans, gonne, giacche e giacconi — con materiali resistenti e finiture curate.',
    'svc-name-5': 'Lavorazione ecopelle & pelle', 'svc-sub-5': '', 'svc-price-5': 'da concordare',
    'svc-desc-5': 'Riparazione e sostituzione di inserti in ecopelle o pelle rovinati: cuciture, rinforzi su giacche, cappotti.',
    'svc-name-6': 'Pellicce — Rimessa a modello', 'svc-sub-6': '', 'svc-price-6': 'da concordare',
    'svc-desc-6': 'Modernizziamo e trasformiamo pellicce vintage: dall\'accorciamento al rifacimento completo della silhouette.',
    'svc-name-7': 'Cappi & Accessori su misura', 'svc-sub-7': '', 'svc-price-7': 'da concordare',
    'svc-desc-7': 'Realizziamo accessori in tessuto personalizzati utilizzando i materiali forniti dal cliente. Tu scegli il materiale, il colore e le misure, al resto pensiamo noi.',
    'contact-natalia-label': 'Natalia Sarta',
    'contact-natalia-phone': '+39 351 903 8722',
    'contact-whatsapp': '+39 351 903 8722',
    'contact-email': 'latuasartoriatalenti@gmail.com',
    'contact-address': 'Via Giuseppe Rovani 10, Roma 00137',
    'wa-message': 'Buongiorno! Vi scrivo dal sito della Sartoria Talenti.'
};
export const SERVICE_COUNT = 7;

export const DAYS = [
    ['lun', 'Lunedì'], ['mar', 'Martedì'], ['mer', 'Mercoledì'], ['gio', 'Giovedì'],
    ['ven', 'Venerdì'], ['sab', 'Sabato'], ['dom', 'Domenica']
];
export const DEFAULT_HOURS = {
    lun: { mattina: '09:00-13:00', pomeriggio: '15:00-19:00', chiuso: false },
    mar: { mattina: '09:00-13:00', pomeriggio: '15:00-19:00', chiuso: false },
    mer: { mattina: '09:00-13:00', pomeriggio: '15:00-19:00', chiuso: false },
    gio: { mattina: '09:00-13:00', pomeriggio: '15:00-19:00', chiuso: false },
    ven: { mattina: '09:00-13:00', pomeriggio: '15:00-19:00', chiuso: false },
    sab: { mattina: '09:00-13:00', pomeriggio: '', chiuso: false },
    dom: { mattina: '', pomeriggio: '', chiuso: true }
};

export const DEFAULT_THEME = { accent: '#C0021A' };

// ── DOM builder sicuro ─────────────────────────────────────────
export function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
        for (const [k, v] of Object.entries(attrs)) {
            if (v === null || v === undefined || v === false) continue;
            if (k === 'class') el.className = v;
            else if (k === 'text') el.textContent = v;
            else if (k === 'html') el.innerHTML = v; // SOLO per markup statico (icone)
            else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
            else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
            else if (k === 'dataset') Object.assign(el.dataset, v);
            else el.setAttribute(k, v === true ? '' : v);
        }
    }
    for (const c of children.flat()) {
        if (c === null || c === undefined || c === false) continue;
        el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ── Telefono / WhatsApp ─────────────────────────────────────────
// Causa del vecchio bug: numeri scritti a mano in 5 punti diversi,
// non aggiornati dal CMS, e pulsante fisso nascosto su mobile.
// Ora tutti i link vengono generati da qui partendo da un solo valore.
export function phoneDigits(phone, defaultCc = '39') {
    let d = String(phone || '').replace(/[^\d+]/g, '');
    if (d.startsWith('+')) d = d.slice(1);
    else if (d.startsWith('00')) d = d.slice(2);
    else if (d.length > 0 && d.length <= 10) d = defaultCc + d; // numero italiano senza prefisso
    return d.replace(/\D/g, '');
}
export function waLink(phone, message) {
    const n = phoneDigits(phone);
    if (n.length < 8) return null;
    const q = message ? '?text=' + encodeURIComponent(message) : '';
    // wa.me apre l'app su mobile e WhatsApp Web / Desktop su computer.
    return `https://wa.me/${n}${q}`;
}
export function telLink(phone) {
    const n = phoneDigits(phone);
    return n ? `tel:+${n}` : null;
}
export function mapsLink(address) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address || '');
}
export function mapsEmbed(address) {
    return 'https://www.google.com/maps?q=' + encodeURIComponent(address || '') + '&output=embed';
}

// Le immagini possono essere un file del sito (es. "Foto1.png"), un URL https o una foto caricata dal pannello.
export function safeImageSrc(src) {
    const s = String(src || '').trim();
    if (/^https:\/\/[^\s"<>]+$/.test(s)) return s;
    if (s.length < 700000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(s)) return s; // foto caricata dal pannello
    if (/^[A-Za-z0-9_./ -]+$/.test(s) && !s.includes('..')) return s;
    return '';
}

// ── Tempo ───────────────────────────────────────────────────────
export function toDate(ts) {
    if (!ts) return null;
    if (ts instanceof Date) return ts;
    if (typeof ts.toDate === 'function') return ts.toDate();
    if (typeof ts === 'number') return new Date(ts);
    return null;
}
export function timeAgo(ts) {
    const d = toDate(ts);
    if (!d) return 'adesso';
    const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
    if (s < 60) return 'adesso';
    if (s < 3600) return `${Math.floor(s / 60)} min fa`;
    if (s < 86400) return `${Math.floor(s / 3600)} h fa`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)} g fa`;
    return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Orari ───────────────────────────────────────────────────────
function parseRange(r) {
    const m = String(r || '').match(/^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return [(+m[1]) * 60 + (+m[2]), (+m[3]) * 60 + (+m[4])];
}
export function openStatus(hours, now = new Date()) {
    const keys = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
    const today = keys[now.getDay()];
    const day = hours?.[today];
    const mins = now.getHours() * 60 + now.getMinutes();
    if (day && !day.chiuso) {
        for (const r of [day.mattina, day.pomeriggio].map(parseRange).filter(Boolean)) {
            if (mins >= r[0] && mins < r[1]) {
                const close = `${String(Math.floor(r[1] / 60)).padStart(2, '0')}:${String(r[1] % 60).padStart(2, '0')}`;
                return { open: true, today, text: `Aperto ora · chiude alle ${close}` };
            }
        }
    }
    return { open: false, today, text: 'Chiuso in questo momento' };
}

// ── Toast ───────────────────────────────────────────────────────
let toastWrap;
export function toast(message, type = 'info') {
    if (!toastWrap) {
        toastWrap = h('div', { class: 'toast-wrap', role: 'status', 'aria-live': 'polite' });
        document.body.append(toastWrap);
    }
    const t = h('div', { class: `toast toast-${type}` }, h('span', { class: 'toast-dot' }), h('span', { text: message }));
    toastWrap.append(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 3200);
}

// ── Messaggi di errore Firestore leggibili ──────────────────────
export function friendlyError(e) {
    const c = e?.code || '';
    if (c.includes('permission-denied')) return 'Azione non consentita. Se hai appena commentato, attendi qualche secondo.';
    if (c.includes('unavailable')) return 'Connessione assente. Riprova tra poco.';
    if (c.includes('too-many-requests')) return 'Troppi tentativi. Riprova più tardi.';
    if (c.includes('admin-restricted-operation') || c.includes('operation-not-allowed')) return 'Accesso anonimo non attivo nel progetto Firebase.';
    return 'Qualcosa non ha funzionato. Riprova.';
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
