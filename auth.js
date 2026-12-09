import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-analytics.js';
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const firebaseConfig = {
    apiKey: 'AIzaSyA3ymqYhh-2e4AwdehBi70oZ_-7TJeBU8k',
    authDomain: 'autenticacao-f787f.firebaseapp.com',
    projectId: 'autenticacao-f787f',
    storageBucket: 'autenticacao-f787f.firebasestorage.app',
    messagingSenderId: '505467588693',
    appId: '1:505467588693:web:e70e7a4bad0a77d76c44dc',
    measurementId: 'G-47478KRQQH'
};

const app = initializeApp(firebaseConfig);
try {
    getAnalytics(app);
} catch {
}

const auth = getAuth(app);
const listeners = new Set();

function setStatus(message, isError = false) {
    const statusEl = document.getElementById('auth-status');
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.style.color = isError ? '#ef4444' : 'var(--text-muted)';
}

function updateUI(user) {
    const formBox = document.getElementById('auth-form');
    const loggedBox = document.getElementById('auth-logged-box');
    const emailLabel = document.getElementById('auth-user-email');
    const cloudCta = document.getElementById('docs-cloud-cta');

    if (cloudCta) {
        cloudCta.classList.toggle('hidden', Boolean(user));
    }

    if (user) {
        formBox?.classList.add('hidden');
        loggedBox?.classList.add('visible');
        if (emailLabel) emailLabel.textContent = user.email || user.uid;
    } else {
        formBox?.classList.remove('hidden');
        loggedBox?.classList.remove('visible');
        if (emailLabel) emailLabel.textContent = '';
    }
}

function redirectToEditorIfOnLogin() {
    if (window.location.pathname.endsWith('login.html')) {
        window.location.href = 'index.html';
    }
}

async function login(email, password) {
    setStatus('Entrando...');
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    setStatus('Login realizado.');
    redirectToEditorIfOnLogin();
    return cred.user;
}

async function register(email, password) {
    setStatus('Criando conta...');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    setStatus('Conta criada com sucesso.');
    redirectToEditorIfOnLogin();
    return cred.user;
}

async function logout() {
    setStatus('Saindo...');
    await signOut(auth);
    setStatus('Sessão encerrada.');
}

function bindEvents() {
    const emailInput = document.getElementById('auth-email');
    const passInput = document.getElementById('auth-password');
    const loginBtn = document.getElementById('auth-login-btn');
    const registerBtn = document.getElementById('auth-register-btn');
    const logoutBtn = document.getElementById('auth-logout-btn');

    loginBtn?.addEventListener('click', async () => {
        try {
            await login(emailInput?.value || '', passInput?.value || '');
        } catch (err) {
            setStatus(err.message || 'Erro ao entrar.', true);
        }
    });

    registerBtn?.addEventListener('click', async () => {
        try {
            await register(emailInput?.value || '', passInput?.value || '');
        } catch (err) {
            setStatus(err.message || 'Erro ao criar conta.', true);
        }
    });

    logoutBtn?.addEventListener('click', async () => {
        try {
            await logout();
        } catch (err) {
            setStatus(err.message || 'Erro ao sair.', true);
        }
    });
}

onAuthStateChanged(auth, user => {
    updateUI(user || null);
    listeners.forEach(fn => {
        try {
            fn(user || null);
        } catch {
        }
    });
});

window.CalishAuth = {
    app,
    auth,
    login,
    register,
    logout,
    getUser: () => auth.currentUser,
    onAuthChange: callback => {
        listeners.add(callback);
        callback(auth.currentUser || null);
        return () => listeners.delete(callback);
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
} else {
    bindEvents();
}
