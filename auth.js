import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    sendPasswordResetEmail,
    updateProfile,
    signOut,
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
    getFirestore,
    doc,
    setDoc
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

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
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
const listeners = new Set();
let allowVerifiedSession = false;

function setStatus(message, isError = false) {
    const statusEl = document.getElementById('auth-status');
    if (!statusEl) return;
    statusEl.textContent = message || '';
    statusEl.style.color = isError ? '#ef4444' : 'var(--text-muted)';
}

function setActiveTab(tabName) {
    const isLogin = tabName === 'login';
    const tabLogin = document.getElementById('tab-login-btn');
    const tabRegister = document.getElementById('tab-register-btn');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    tabLogin?.classList.toggle('active', isLogin);
    tabRegister?.classList.toggle('active', !isLogin);
    tabLogin?.setAttribute('aria-selected', String(isLogin));
    tabRegister?.setAttribute('aria-selected', String(!isLogin));

    loginForm?.classList.toggle('active', isLogin);
    registerForm?.classList.toggle('active', !isLogin);
    setStatus('');
}

function updateUI(user) {
    const panelsBox = document.getElementById('auth-panels');
    const loggedBox = document.getElementById('auth-logged-box');
    const emailLabel = document.getElementById('auth-user-email');

    const activeUser = user && allowVerifiedSession ? user : null;

    if (typeof window.atualizarRodapeContaDocs === 'function') {
        window.atualizarRodapeContaDocs(activeUser);
    }

    if (activeUser) {
        panelsBox?.classList.add('hidden');
        loggedBox?.classList.add('visible');
        if (emailLabel) {
            emailLabel.textContent = activeUser.displayName || activeUser.email || activeUser.uid;
        }
    } else {
        panelsBox?.classList.remove('hidden');
        loggedBox?.classList.remove('visible');
        if (emailLabel) emailLabel.textContent = '';
    }
}

function redirectToEditorIfOnLogin() {
    if (window.location.pathname.endsWith('login.html')) {
        window.location.href = 'index.html';
    }
}

async function loginWithGoogle() {
    setStatus('Abrindo login com Google...');
    const cred = await signInWithPopup(auth, googleProvider);
    const user = cred.user;

    try {
        await setDoc(
            doc(db, 'users', user.uid),
            {
                uid: user.uid,
                nome: user.displayName || '',
                displayName: user.displayName || '',
                email: user.email || '',
                provider: 'google',
                updatedAt: new Date().toISOString()
            },
            { merge: true }
        );
    } catch {
    }

    allowVerifiedSession = true;
    setStatus('Conectado com o Google!');
    redirectToEditorIfOnLogin();
    return user;
}

async function login(email, password) {
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail || !password) {
        setStatus('Preencha e-mail e senha para entrar.', true);
        return null;
    }

    setStatus('Verificando conta...');
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const user = cred.user;

    await user.reload();

    if (!user.emailVerified) {
        allowVerifiedSession = false;
        await sendEmailVerification(user);
        await signOut(auth);
        setStatus(
            'Enviamos um e-mail de verificação do Firebase para ' +
                cleanEmail +
                '. Confirme na sua caixa de entrada (ou spam) e tente entrar novamente.',
            true
        );
        return null;
    }

    allowVerifiedSession = true;
    setStatus('E-mail verificado! Login realizado.');
    redirectToEditorIfOnLogin();
    return user;
}

async function resetPassword(email) {
    const cleanEmail = String(email || '').trim();
    if (!cleanEmail) {
        setStatus('Digite seu e-mail no campo acima para redefinir a senha.', true);
        return;
    }

    setStatus('Enviando e-mail de redefinição de senha...');
    await sendPasswordResetEmail(auth, cleanEmail);
    setStatus(
        'Enviamos um link para redefinir sua senha para ' +
            cleanEmail +
            '. Confira sua caixa de entrada ou spam.'
    );
}

async function register({ name, displayName, email, password, passwordConfirm }) {
    const cleanName = String(name || '').trim();
    const cleanDisplayName = String(displayName || '').trim();
    const cleanEmail = String(email || '').trim();

    if (!cleanName || !cleanDisplayName || !cleanEmail || !password || !passwordConfirm) {
        setStatus('Preencha todos os campos para criar a conta.', true);
        return null;
    }

    if (password !== passwordConfirm) {
        setStatus('A senha e a confirmação não coincidem.', true);
        return null;
    }

    setStatus('Criando conta...');
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const user = cred.user;

    await updateProfile(user, { displayName: cleanDisplayName });

    try {
        await setDoc(
            doc(db, 'users', user.uid),
            {
                uid: user.uid,
                nome: cleanName,
                displayName: cleanDisplayName,
                email: cleanEmail,
                provider: 'password',
                createdAt: new Date().toISOString()
            },
            { merge: true }
        );
    } catch {
    }

    allowVerifiedSession = true;
    setStatus('Conta criada com sucesso.');
    redirectToEditorIfOnLogin();
    return user;
}

async function logout() {
    allowVerifiedSession = false;
    setStatus('Saindo...');
    await signOut(auth);
    setStatus('Sessão encerrada.');
}

function bindEvents() {
    const googleBtn = document.getElementById('auth-google-btn');
    const tabLoginBtn = document.getElementById('tab-login-btn');
    const tabRegisterBtn = document.getElementById('tab-register-btn');

    const loginEmailInput = document.getElementById('login-email');
    const loginPassInput = document.getElementById('login-password');
    const forgotBtn = document.getElementById('auth-forgot-btn');
    const loginBtn = document.getElementById('auth-login-btn');

    const registerNameInput = document.getElementById('register-name');
    const registerDisplayNameInput = document.getElementById('register-display-name');
    const registerEmailInput = document.getElementById('register-email');
    const registerPassInput = document.getElementById('register-password');
    const registerPassConfirmInput = document.getElementById('register-password-confirm');
    const registerBtn = document.getElementById('auth-register-btn');

    const logoutBtn = document.getElementById('auth-logout-btn');

    googleBtn?.addEventListener('click', async () => {
        try {
            await loginWithGoogle();
        } catch (err) {
            setStatus(err.message || 'Erro ao entrar com Google.', true);
        }
    });

    tabLoginBtn?.addEventListener('click', () => setActiveTab('login'));
    tabRegisterBtn?.addEventListener('click', () => setActiveTab('register'));

    forgotBtn?.addEventListener('click', async () => {
        try {
            await resetPassword(loginEmailInput?.value || '');
        } catch (err) {
            setStatus(err.message || 'Erro ao enviar e-mail de redefinição.', true);
        }
    });

    loginBtn?.addEventListener('click', async () => {
        try {
            await login(loginEmailInput?.value || '', loginPassInput?.value || '');
        } catch (err) {
            setStatus(err.message || 'Erro ao entrar.', true);
        }
    });

    registerBtn?.addEventListener('click', async () => {
        try {
            await register({
                name: registerNameInput?.value || '',
                displayName: registerDisplayNameInput?.value || '',
                email: registerEmailInput?.value || '',
                password: registerPassInput?.value || '',
                passwordConfirm: registerPassConfirmInput?.value || ''
            });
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
    if (user && user.emailVerified) {
        allowVerifiedSession = true;
    } else if (!user) {
        allowVerifiedSession = false;
    }

    const effectiveUser = user && allowVerifiedSession ? user : null;
    updateUI(effectiveUser);

    listeners.forEach(fn => {
        try {
            fn(effectiveUser);
        } catch {
        }
    });
});

window.CalishAuth = {
    app,
    auth,
    login,
    loginWithGoogle,
    register,
    resetPassword,
    logout,
    getUser: () => (auth.currentUser && allowVerifiedSession ? auth.currentUser : null),
    onAuthChange: callback => {
        listeners.add(callback);
        const current = auth.currentUser && allowVerifiedSession ? auth.currentUser : null;
        callback(current);
        return () => listeners.delete(callback);
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEvents);
} else {
    bindEvents();
}
