import {
    getFirestore,
    collection,
    doc,
    setDoc,
    getDocs,
    deleteDoc,
    query,
    orderBy
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const STORAGE_DOCS_KEY = 'cales_documentos_salvos';
const STORAGE_ACTIVE_ID_KEY = 'cales_documento_ativo_id';

const db = getFirestore();
let currentUser = null;
let saveTimer = null;

function docsRef(uid) {
    return collection(db, 'users', uid, 'docs');
}

function getLocalDocs() {
    try {
        const list = JSON.parse(localStorage.getItem(STORAGE_DOCS_KEY) || '[]');
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function setLocalDocs(docs) {
    localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs));
}

async function saveDoc(docPayload) {
    if (!currentUser || !docPayload || !docPayload.contentHtml) return null;

    const id = String(docPayload.id || `doc_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const data = {
        ...docPayload,
        id,
        uid: currentUser.uid,
        syncedAt: new Date().toISOString()
    };

    await setDoc(doc(docsRef(currentUser.uid), id), data, { merge: true });
    return data;
}

function scheduleSaveDoc(docPayload, delay = 800) {
    if (!currentUser || !docPayload) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        saveDoc(docPayload).catch(err => console.warn('[Nuvem]', err.message));
    }, delay);
}

async function listDocs() {
    if (!currentUser) return [];
    const q = query(docsRef(currentUser.uid), orderBy('savedAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function removeDoc(docId) {
    if (!currentUser || !docId) return;
    await deleteDoc(doc(docsRef(currentUser.uid), docId));

    const filtered = getLocalDocs().filter(d => d.id !== docId);
    setLocalDocs(filtered);
    if (localStorage.getItem(STORAGE_ACTIVE_ID_KEY) === docId) {
        localStorage.removeItem(STORAGE_ACTIVE_ID_KEY);
    }
    renderMergedDocs(filtered);
}

function openCloudOrLocalDoc(targetDoc) {
    if (!targetDoc) return;
    localStorage.setItem(STORAGE_ACTIVE_ID_KEY, targetDoc.id);

    if (typeof restoreDocument === 'function') {
        restoreDocument(targetDoc.contentHtml || '');
    } else {
        const flow = document.getElementById('doc-flow');
        if (flow) flow.innerHTML = targetDoc.contentHtml || '';
        localStorage.setItem('cales_documento_html', targetDoc.contentHtml || '');
    }

    if (typeof docHistory !== 'undefined' && Array.isArray(docHistory)) {
        docHistory.length = 0;
        if (typeof docRedoStack !== 'undefined') docRedoStack.length = 0;
        if (typeof saveHistoryState === 'function') saveHistoryState();
    }

    document.getElementById('docs-drawer')?.classList.remove('open');
    document.getElementById('docs-backdrop')?.classList.remove('open');
}

function renderMergedDocs(docs) {
    const listEl = document.getElementById('saved-docs-list');
    if (!listEl) return;

    const activeId = localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
    listEl.innerHTML = '';

    if (!docs.length) {
        const empty = document.createElement('p');
        empty.className = 'docs-empty-msg';
        empty.textContent = 'Sem documentos para listar :/';
        listEl.appendChild(empty);
        return;
    }

    docs.forEach(docItem => {
        const item = document.createElement('div');
        item.className = 'saved-doc-item' + (docItem.id === activeId ? ' active' : '');
        item.setAttribute('role', 'button');
        item.setAttribute('tabindex', '0');

        const titleSpan = document.createElement('span');
        titleSpan.className = 'saved-doc-title';
        titleSpan.textContent = docItem.title || 'Documento';

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'saved-doc-del';
        delBtn.title = 'Remover da lista e da nuvem';
        delBtn.textContent = '×';
        delBtn.addEventListener('click', async e => {
            e.stopPropagation();
            if (currentUser) {
                await removeDoc(docItem.id).catch(err => console.warn('[Nuvem]', err.message));
            } else {
                const next = getLocalDocs().filter(d => d.id !== docItem.id);
                setLocalDocs(next);
                renderMergedDocs(next);
            }
        });

        item.addEventListener('click', () => openCloudOrLocalDoc(docItem));
        item.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openCloudOrLocalDoc(docItem);
            }
        });

        item.append(titleSpan, delBtn);
        listEl.appendChild(item);
    });
}

async function syncAndRenderCloudDocs() {
    const localDocs = getLocalDocs();
    if (!currentUser) {
        renderMergedDocs(localDocs);
        return localDocs;
    }

    const cloudDocs = await listDocs();
    const map = new Map();

    localDocs.forEach(d => {
        if (d && d.id) map.set(d.id, d);
    });

    cloudDocs.forEach(remote => {
        if (!remote || !remote.id) return;
        const existing = map.get(remote.id);
        const remoteTime = Date.parse(remote.syncedAt || remote.savedAt || 0);
        const localTime = Date.parse(existing?.syncedAt || existing?.savedAt || 0);
        if (!existing || remoteTime >= localTime) {
            map.set(remote.id, remote);
        }
    });

    const merged = Array.from(map.values()).sort(
        (a, b) => Date.parse(b.savedAt || 0) - Date.parse(a.savedAt || 0)
    );

    setLocalDocs(merged);
    renderMergedDocs(merged);
    return merged;
}

function hookEditorSync() {
    const originalSync = window.sincronizarDocumentoAtualNaLista;
    if (typeof originalSync !== 'function' || originalSync.__nuvemHooked) return;

    const wrapped = function (html, downloadJson = false) {
        const payload = originalSync.apply(this, arguments);
        if (payload && currentUser) {
            if (downloadJson) {
                saveDoc(payload)
                    .then(() => syncAndRenderCloudDocs())
                    .catch(err => console.warn('[Nuvem]', err.message));
            } else {
                scheduleSaveDoc(payload);
            }
        }
        return payload;
    };

    wrapped.__nuvemHooked = true;
    window.sincronizarDocumentoAtualNaLista = wrapped;
}

function observeDrawerOpen() {
    const menuBtn = document.getElementById('docs-menu-btn');
    menuBtn?.addEventListener('click', () => {
        if (currentUser) {
            setTimeout(() => {
                syncAndRenderCloudDocs().catch(err => console.warn('[Nuvem]', err.message));
            }, 60);
        }
    });
}

window.CalishNuvem = {
    saveDoc,
    listDocs,
    removeDoc,
    syncNow: syncAndRenderCloudDocs
};

function init() {
    hookEditorSync();
    observeDrawerOpen();

    window.CalishAuth?.onAuthChange(user => {
        currentUser = user || null;
        if (currentUser) {
            syncAndRenderCloudDocs().catch(err => console.warn('[Nuvem]', err.message));
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
            }
            
