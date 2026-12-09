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

const db = getFirestore();
let currentUser = null;
let saveTimer = null;

function docsRef(uid) {
    return collection(db, 'users', uid, 'docs');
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

function scheduleSaveDoc(docPayload, delay = 1000) {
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

function hookEditorSync() {
    const originalSync = window.sincronizarDocumentoAtualNaLista;
    if (typeof originalSync !== 'function' || originalSync.__nuvemHooked) return;

    const wrapped = function (html, downloadJson = false) {
        const payload = originalSync.apply(this, arguments);
        if (payload && currentUser) {
            if (downloadJson) {
                saveDoc(payload).catch(err => console.warn('[Nuvem]', err.message));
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
    removeDoc
};

function init() {
    hookEditorSync();
    window.CalishAuth?.onAuthChange(user => {
        currentUser = user || null;
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}