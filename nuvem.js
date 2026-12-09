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

const db = window.CalishAuth?.app ? getFirestore(window.CalishAuth.app) : getFirestore();
let currentUser = null;
let saveTimer = null;

function docsRef(uid) {
    return collection(db, 'users', uid, 'docs');
}

function readLocalDocs() {
    if (typeof window.obterDocumentosLocais === 'function') {
        return window.obterDocumentosLocais();
    }
    try {
        const list = JSON.parse(localStorage.getItem('cales_documentos_salvos') || '[]');
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function writeLocalDocs(docs) {
    if (typeof window.salvarDocumentosLocais === 'function') {
        window.salvarDocumentosLocais(docs);
    } else {
        localStorage.setItem('cales_documentos_salvos', JSON.stringify(docs));
    }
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
}

async function syncAndRenderCloudDocs() {
    const localDocs = readLocalDocs();
    if (!currentUser) {
        if (typeof window.renderizarListaDocumentos === 'function') {
            window.renderizarListaDocumentos(localDocs);
        }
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

    writeLocalDocs(merged);
    if (typeof window.renderizarListaDocumentos === 'function') {
        window.renderizarListaDocumentos(merged);
    }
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

window.CalishNuvem = {
    saveDoc,
    listDocs,
    removeDoc,
    syncNow: syncAndRenderCloudDocs
};

function init() {
    hookEditorSync();

    window.CalishAuth?.onAuthChange(user => {
        currentUser = user || null;
        if (typeof window.atualizarRodapeContaDocs === 'function') {
            window.atualizarRodapeContaDocs(currentUser);
        }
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
