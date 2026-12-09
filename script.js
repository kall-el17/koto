let boldToggleActive = false;
let isRestoring = false;

let docHistory = [];
let docRedoStack = [];

const MAX_HISTORY = 30;
const AVAILABLE_THEMES = ['light', 'dark', 'dracula', 'parchment', 'forest', 'midnight'];

const FORMAT_MARKERS = {
    bold: '**',
    italic: '*',
    underline: '__',
    strike: '~',
    'toggle-bold': '**'
};

let saveTimer = null;
let viewportRaf = null;

function getThemePreference() {
    const savedTheme = localStorage.getItem('cales_theme');
    if (savedTheme && AVAILABLE_THEMES.includes(savedTheme)) {
        return savedTheme;
    }
    return 'auto';
}

function setThemePreference(mode) {
    if (mode === 'auto') {
        localStorage.removeItem('cales_theme');
    } else if (AVAILABLE_THEMES.includes(mode)) {
        localStorage.setItem('cales_theme', mode);
    }
    syncBrowserTheme();
}

function syncBrowserTheme() {
    const pref = getThemePreference();
    const root = document.documentElement;

    if (pref === 'auto') {
        root.removeAttribute('data-theme');
        root.style.colorScheme = 'light dark';
        return;
    }

    root.dataset.theme = pref;
    root.style.colorScheme = pref === 'light' || pref === 'parchment' ? 'light' : 'dark';
}

function getContainer() {
    return document.getElementById('editor-container') || document.body;
}

function getFlowElement() {
    let flow = document.getElementById('doc-flow');
    if (!flow) {
        flow = document.createElement('div');
        flow.id = 'doc-flow';
        flow.className = 'doc-flow';
        flow.setAttribute('data-placeholder', 'Digite aqui...');
        getContainer().appendChild(flow);
    }
    flow.setAttribute('contenteditable', 'true');
    return flow;
}

function getDocumentHTML() {
    return getFlowElement().innerHTML.trim();
}

function exportDocumentJSON(customHtml) {
    const html = (typeof customHtml === 'string' ? customHtml : getDocumentHTML()).trim();
    const payload = {
        app: 'cales-writer',
        savedAt: new Date().toISOString(),
        theme: getThemePreference(),
        settings: {
            autocap: getSetting('autocap'),
            autolink: getSetting('autolink')
        },
        vocabulary: getVocabulary(),
        counters: getCounters(),
        contentCales: htmlToCales(html).trim(),
        contentHtml: html
    };

    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);

    const a = document.createElement('a');
    a.href = url;
    a.download = `cales-documento-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function autoSave(syncList = false) {
    if (isRestoring) return;
    const html = getDocumentHTML();
    localStorage.setItem('cales_documento_html', html);
    if (syncList && typeof window.sincronizarDocumentoAtualNaLista === 'function') {
        window.sincronizarDocumentoAtualNaLista(html, false);
    }
}

function scheduleAutoSave() {
    if (isRestoring) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        autoSave(false);
        saveHistoryState();
    }, 350);
}

function saveHistoryState() {
    const html = getDocumentHTML();
    if (docHistory.at(-1) === html) return;

    docHistory.push(html);
    if (docHistory.length > MAX_HISTORY) {
        docHistory.shift();
    }
    docRedoStack = [];
}

function restoreDocument(html) {
    isRestoring = true;
    clearTimeout(saveTimer);
    const flow = getFlowElement();
    flow.innerHTML = html || '';
    flow.setAttribute('contenteditable', 'true');
    localStorage.setItem('cales_documento_html', flow.innerHTML.trim());
    isRestoring = false;
}

function undo() {
    if (docHistory.length <= 1) return false;
    docRedoStack.push(docHistory.pop());
    restoreDocument(docHistory.at(-1));
    return true;
}

function redo() {
    if (!docRedoStack.length) return false;
    const state = docRedoStack.pop();
    docHistory.push(state);
    restoreDocument(state);
    return true;
}

function getSetting(key) {
    return localStorage.getItem('cales_' + key) === 'on';
}

function setSetting(key, value) {
    localStorage.setItem('cales_' + key, value);
}

function getStore(type) {
    const key = type === 'word' ? 'cales_vocabulario' : 'cales_contadores';
    try {
        return JSON.parse(localStorage.getItem(key) || '{}');
    } catch {
        return {};
    }
}

function saveStore(type, data) {
    const key = type === 'word' ? 'cales_vocabulario' : 'cales_contadores';
    localStorage.setItem(key, JSON.stringify(data));
}

function getVocabulary() {
    return getStore('word');
}

function saveVocabulary(vocab) {
    saveStore('word', vocab);
}

function getCounters() {
    return getStore('counter');
}

function saveCounters(counters) {
    saveStore('counter', counters);
}

function activateEditor(element, placeAtEnd = true) {
    element.setAttribute('contenteditable', 'true');
    element.focus({ preventScroll: true });

    if (!placeAtEnd) return;
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(element);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
}

function htmlToCales(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html || '';

    function serializeInline(node) {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.nodeValue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return '';

        const tag = node.tagName;
        if (tag === 'BR') return '\n';

        const inner = Array.from(node.childNodes).map(serializeInline).join('');

        if (tag === 'STRONG' || tag === 'B') return `**${inner}**`;
        if (tag === 'EM' || tag === 'I') return `*${inner}*`;
        if (tag === 'U') return `__${inner}__`;
        if (tag === 'DEL' || tag === 'S') return `~${inner}~`;
        if (node.classList.contains('code-inline') || tag === 'CODE') return `\`${inner}\``;
        if (tag === 'A') {
            const href = node.getAttribute('href') || '';
            return inner.trim() && inner.trim() !== href ? `@${href} | ${inner.trim()}` : `@${href}`;
        }
        return inner;
    }

    const blocks = [];

    for (const node of temp.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
            const txt = node.nodeValue.trim();
            if (txt) blocks.push(txt);
            continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        const tag = node.tagName;

        if (/^H[1-6]$/.test(tag)) {
            const level = Number(tag.slice(1));
            blocks.push(`${'#'.repeat(level)} ${serializeInline(node).trim()}`);
        } else if (tag === 'HR') {
            blocks.push('---');
        } else if (tag === 'UL' || tag === 'OL') {
            node.querySelectorAll(':scope > li').forEach(li => {
                blocks.push(`> ${serializeInline(li).trim()}`);
            });
        } else if (node.classList.contains('aviso-box')) {
            const avisoEl = node.querySelector('.aviso-texto');
            const avisoTxt = avisoEl ? serializeInline(avisoEl).trim() : '';
            blocks.push(`-! ${avisoTxt} !-`);
        } else if (tag === 'TABLE') {
            const headers = [...node.querySelectorAll('th')].map(th => serializeInline(th).trim());
            const rows = [...node.querySelectorAll('tbody tr')];
            const cols = headers.map(() => []);
            rows.forEach(tr => {
                [...tr.querySelectorAll('td')].forEach((td, i) => {
                    if (cols[i]) cols[i].push(serializeInline(td).trim());
                });
            });
            blocks.push('tab ' + headers.map((h, i) => `${h}: ${cols[i].join('/')}`).join(' | '));
        } else if (tag === 'IMG' || tag === 'VIDEO') {
            const src = node.getAttribute('src') || '';
            if (src) blocks.push(`@${src}`);
        } else {
            const inline = serializeInline(node).trim();
            if (inline) blocks.push(inline);
        }
    }

    return blocks.join('\n\n');
}

function updateToggleBoldUI() {
    const btn = document.querySelector('.fmt-toggle-bold');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(boldToggleActive));
}

function setBoldToggle(state) {
    boldToggleActive = Boolean(state);
    updateToggleBoldUI();
}

function applyFormatMarker(formatType) {
    const marker = FORMAT_MARKERS[formatType];
    if (!marker) return;

    const isToggle = formatType === 'toggle-bold';
    if (isToggle) {
        setBoldToggle(!boldToggleActive);
    }

    const flow = getFlowElement();
    if (document.activeElement !== flow && !flow.contains(document.activeElement)) {
        flow.focus({ preventScroll: true });
    }

    if (isToggle && !boldToggleActive) return;

    const sel = window.getSelection();
    const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;

    if (!range || !flow.contains(range.commonAncestorContainer)) {
        const textNode = document.createTextNode(marker + marker);
        flow.appendChild(textNode);

        const nextRange = document.createRange();
        nextRange.setStart(textNode, marker.length);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
        scheduleAutoSave();
        return;
    }

    const selectedText = range.toString();
    range.deleteContents();

    const wrapped = selectedText ? `${marker}${selectedText}${marker}` : marker + marker;
    const node = document.createTextNode(wrapped);
    range.insertNode(node);

    const cursorRange = document.createRange();
    if (selectedText) {
        cursorRange.setStartAfter(node);
    } else {
        cursorRange.setStart(node, marker.length);
    }
    cursorRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(cursorRange);
    scheduleAutoSave();
}

function positionToolbarAboveKeyboard() {
    if (viewportRaf) return;
    viewportRaf = requestAnimationFrame(() => {
        viewportRaf = null;
        const toolbar = document.getElementById('format-toolbar');
        if (!toolbar) return;

        const vv = window.visualViewport;
        if (!vv) {
            toolbar.style.transform = 'translate3d(0, 0, 0)';
            return;
        }

        const offsetBottom = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        toolbar.style.transform = `translate3d(0, -${offsetBottom}px, 0)`;
    });
}

function commitFlowDocument(flow, keepEditing = false) {
    if (isRestoring || typeof interpretarDocumentoCorrido !== 'function') return;
    clearTimeout(saveTimer);

    const rawText = htmlToCales(flow.innerHTML).replace(/\r\n?/g, '\n').trim();

    if (!rawText) {
        flow.innerHTML = '';
        flow.setAttribute('contenteditable', 'true');
        autoSave(true);
        saveHistoryState();
        if (keepEditing) flow.focus({ preventScroll: true });
        return;
    }

    interpretarDocumentoCorrido(flow, rawText);
    flow.setAttribute('contenteditable', 'true');
    autoSave(true);
    saveHistoryState();

    if (keepEditing) {
        activateEditor(flow, true);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    syncBrowserTheme();

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    mediaQuery?.addEventListener?.('change', syncBrowserTheme);

    const flow = getFlowElement();
    const saved = localStorage.getItem('cales_documento_html');

    if (saved?.trim()) {
        flow.innerHTML = saved;
    }

    saveHistoryState();
    positionToolbarAboveKeyboard();

    flow.addEventListener('input', scheduleAutoSave);

    const toolbar = document.getElementById('format-toolbar');
    toolbar?.addEventListener('pointerdown', event => {
        const btn = event.target.closest('.fmt-btn');
        if (!btn) return;
        event.preventDefault();
        applyFormatMarker(btn.dataset.fmt);
    });

    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', positionToolbarAboveKeyboard, { passive: true });
        window.visualViewport.addEventListener('scroll', positionToolbarAboveKeyboard, { passive: true });
    }
    window.addEventListener('resize', positionToolbarAboveKeyboard, { passive: true });
});

document.addEventListener('pointerdown', event => {
    if (event.target.closest('#format-toolbar, #docs-menu-btn, #docs-drawer, #docs-backdrop')) return;

    const flow = getFlowElement();
    if (!flow.contains(event.target)) {
        if (document.activeElement === flow) {
            flow.blur();
        }
        commitFlowDocument(flow, false);
    }
});

document.addEventListener('keydown', event => {
    const flow = getFlowElement();
    if (!flow.contains(event.target) && document.activeElement !== flow) return;

    const isEnter = event.key === 'Enter' || event.keyCode === 13;
    if (isEnter && !event.shiftKey) {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return;

        const range = sel.getRangeAt(0);
        const startNode = range.startContainer;
        const currentBlock =
            startNode.nodeType === Node.TEXT_NODE ? startNode.parentElement : startNode;

        const isCurrentBlockEmpty =
            currentBlock &&
            currentBlock !== flow &&
            currentBlock.textContent.replace(/\u200B/g, '').trim() === '';

        if (isCurrentBlockEmpty) {
            event.preventDefault();
            currentBlock.remove();
            commitFlowDocument(flow, true);
        }
    }
});

document.addEventListener('focusout', event => {
    if (event.relatedTarget?.closest?.('#format-toolbar, #docs-menu-btn, #docs-drawer, #docs-backdrop')) return;

    const flow = getFlowElement();
    if (event.target === flow && !flow.contains(event.relatedTarget)) {
        commitFlowDocument(flow, false);
    }
});