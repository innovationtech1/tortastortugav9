// auth.js — Lógica completa de autenticación Firebase para Tortas Tortuga
import { auth, db } from './firebase-config.js';
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    GoogleAuthProvider,
    sendPasswordResetEmail,
    sendEmailVerification,
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {
    doc, setDoc, getDoc, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const googleProvider = new GoogleAuthProvider();

// ── Exponer para script no-módulo (cajero login) ──────────────
window._authInstance = auth;
window._dbInstance   = db;
window._signInWithEmailAndPassword = signInWithEmailAndPassword;
window._signOut = signOut;

// ─── DETECTAR MÓVIL ──────────────────────────────────────────────
const esMobil = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

// ─── MANEJAR RESULTADO DE REDIRECT (para móviles) ────────────────
// Cuando Google redirige de vuelta, capturar el resultado aquí
getRedirectResult(auth).then(async (result) => {
    if (!result) return; // no hay redirect pendiente
    const user = result.user;
    const username = user.email.split('@')[0]
        .replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20) || 'usuario';
    // guardarPerfil no toca un perfil que ya exista
    try {
        await guardarPerfil(user.uid, {
            nombre: user.displayName || 'Usuario',
            username: username + Math.floor(Math.random() * 99),
            telefono: '',
            email: user.email,
            metodo: 'google'
        });
    } catch (e) { console.warn('No se pudo guardar el perfil:', e.code || e.message); }
    window.location.href = '../ordenar.html';
}).catch((err) => {
    // Ignorar errores normales de "no hay redirect pendiente"
    if (err.code && err.code !== 'auth/no-auth-event') {
        console.warn('Redirect result error:', err.code);
    }
});

// ─── GUARD: Si ya tiene sesión, redirigir al menú ────────────────
// Mientras se está creando una cuenta o entrando con Google, se espera: irse a Ordenar en ese instante
// cortaba el guardado del perfil.
let guardandoPerfil = false;
onAuthStateChanged(auth, (user) => {
    if (user) {
        if (guardandoPerfil) return;
        // No redirigir si es un login de cajero — el módulo cajero maneja la redirección
        if (sessionStorage.getItem('tt_cajero_logging_in') === 'true') return;
        window.location.href = '../ordenar.html';
    }
});

// ─── CÓDIGO DE CLIENTE TT-XXXXXX ────────────────────────────────
// Es solo para enseñárselo al cliente; el perfil se guarda con el uid de su cuenta.
function generarCodigo() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let id = 'TT-';
    for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
    return id;
}

// ─── GUARDAR PERFIL EN FIRESTORE ─────────────────────────────────
// El perfil vive en usuarios/{uid}, igual que en «Entrar», «Mi perfil» y los puntos, y como lo piden las
// reglas de Firestore: cada quien lee y escribe solo el suyo, y se crea con rol «cliente».
// Antes se guardaba en usuarios/TT-XXXXXX con un índice aparte (uid_index) y las reglas lo rechazaban todo.
// Si la cuenta ya tiene perfil (por ejemplo, entró antes con Google en «Mi perfil»), no se toca.
async function guardarPerfil(uid, datos) {
    const ref = doc(db, 'usuarios', uid);
    const ya = await getDoc(ref);
    if (ya.exists()) return ya.data().codigo || '';
    const codigo = generarCodigo();
    await setDoc(ref, {
        uid,
        codigo,
        nombre: datos.nombre,
        username: datos.username.toLowerCase(),
        telefono: datos.telefono || '',
        email: datos.email,
        metodo: datos.metodo || 'email',
        rol: 'cliente',
        activo: true,
        creado: serverTimestamp(),
        pedidos: []
    });
    return codigo;
}

// ─── OBTENER PERFIL POR UID ──────────────────────────────────────
async function obtenerPerfil(uid) {
    const perfilSnap = await getDoc(doc(db, 'usuarios', uid));
    return perfilSnap.exists() ? { id: uid, ...perfilSnap.data() } : null;
}

// ─── TABS ────────────────────────────────────────────────────────
window.switchTab = function(tab) {
    // Ocultar todos los forms
    document.querySelectorAll('.auth-form').forEach(f => {
        f.classList.remove('active');
        f.style.display = 'none';
    });
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));

    // Mostrar el form seleccionado
    const targetForm = document.getElementById(`form-${tab}`);
    if (targetForm) {
        targetForm.classList.add('active');
        targetForm.style.display = 'flex';
    }
    if (tab !== 'forgot') document.getElementById(`tab-${tab}`)?.classList.add('active');
    clearMessages();

    // Focus primer input
    if (tab === 'cajero') setTimeout(() => document.getElementById('cajero-id')?.focus(), 100);
    if (tab === 'login')  setTimeout(() => document.getElementById('login-email')?.focus(), 100);
};

function clearMessages() {
    document.querySelectorAll('.auth-message').forEach(m => m.innerHTML = '');
    document.querySelectorAll('.field-error').forEach(e => e.textContent = '');
    document.querySelectorAll('.field-input').forEach(i => i.classList.remove('input-ok', 'input-error'));
}

function showMsg(id, msg, tipo = 'error') {
    const el = document.getElementById(id);
    el.innerHTML = msg;
    el.className = `auth-message msg-${tipo}`;
}

function setFieldError(inputId, errId, msg) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    input.classList.add('input-error');
    input.classList.remove('input-ok');
    if (err) err.textContent = msg;
}

function setFieldOk(inputId, errId) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    input.classList.remove('input-error');
    input.classList.add('input-ok');
    if (err) err.textContent = '';
}

function setLoading(btnId, loading) {
    const btn = document.getElementById(btnId);
    btn.querySelector('.btn-text').style.display = loading ? 'none' : 'inline';
    btn.querySelector('.btn-spinner').style.display = loading ? 'inline' : 'none';
    btn.disabled = loading;
}

// ─── TOGGLE CONTRASEÑA ───────────────────────────────────────────
window.togglePass = function(inputId, btn) {
    const input = document.getElementById(inputId);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? '👁️' : '🙈';
};

// ─── FORTALEZA DE CONTRASEÑA ─────────────────────────────────────
document.getElementById('reg-password')?.addEventListener('input', (e) => {
    const val = e.target.value;
    const fill = document.getElementById('strength-fill');
    const label = document.getElementById('strength-label');
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val)) score++;
    if (/[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;

    const levels = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
    const colors = ['', '#ff4444', '#ff9944', '#ffcc00', '#25D366'];
    const pcts   = ['0%', '25%', '50%', '75%', '100%'];

    fill.style.width = pcts[score];
    fill.style.background = colors[score];
    label.textContent = levels[score];
    label.style.color = colors[score];
});

// ─── VALIDACIÓN USERNAME EN TIEMPO REAL ─────────────────────────
let usernameTimer;
document.getElementById('reg-username')?.addEventListener('input', (e) => {
    const val = e.target.value.trim();
    const status = document.getElementById('username-status');
    const err = document.getElementById('err-reg-username');
    clearTimeout(usernameTimer);

    if (val.length < 4) {
        status.textContent = '';
        err.textContent = val.length > 0 ? 'Mínimo 4 caracteres' : '';
        setFieldError('reg-username', 'err-reg-username', val.length > 0 ? 'Mínimo 4 caracteres' : '');
        return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(val)) {
        setFieldError('reg-username', 'err-reg-username', 'Solo letras, números y _');
        return;
    }

    // Solo se revisa la forma. Compararlo con los de otros clientes exigiría dejar que cualquiera lea la
    // lista de clientes, y las reglas de la base no lo permiten (esa consulta era la que rebotaba).
    status.textContent = '✅';
    setFieldOk('reg-username', 'err-reg-username');
});

// ─── GOOGLE SIGN-IN (LOGIN Y REGISTRO) ───────────────────────────
async function loginConGoogle() {
    try {
        if (esMobil) {
            // En móvil usar redirect (más confiable en Safari/Chrome iOS)
            await signInWithRedirect(auth, googleProvider);
            return; // la página recarga — getRedirectResult() lo maneja
        }
        // En escritorio usar popup
        guardandoPerfil = true;
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        const username = user.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').toLowerCase().slice(0, 20) || 'usuario';
        // guardarPerfil no toca un perfil que ya exista
        try {
            await guardarPerfil(user.uid, {
                nombre: user.displayName || 'Usuario',
                username: username + Math.floor(Math.random() * 99),
                telefono: '',
                email: user.email,
                metodo: 'google'
            });
        } catch (e) { console.warn('No se pudo guardar el perfil:', e.code || e.message); }
        window.location.href = '../ordenar.html';
    } catch (err) {
        guardandoPerfil = false;
        if (err.code === 'auth/popup-blocked' || err.code === 'auth/cancelled-popup-request') {
            // Popup bloqueado — intentar con redirect como fallback
            try {
                await signInWithRedirect(auth, googleProvider);
            } catch(e2) {
                showMsg('msg-login', '⚠️ No se pudo abrir Google. Verifica que los popups no estén bloqueados.');
            }
            return;
        }
        const msgTxt = err.code === 'auth/popup-closed-by-user'
            ? 'Cerraste la ventana de Google antes de completar el login.'
            : 'Error con Google Sign-In. Intenta de nuevo.';
        showMsg('msg-login', '⚠️ ' + msgTxt);
    }
}

document.getElementById('btn-google-login')?.addEventListener('click', loginConGoogle);
document.getElementById('btn-google-register')?.addEventListener('click', loginConGoogle);

// ─── LOGIN CON EMAIL ─────────────────────────────────────────────
document.getElementById('form-login')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    let ok = true;

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
        setFieldError('login-email', 'err-login-email', 'Ingresa un correo válido');
        ok = false;
    }
    if (!password) {
        setFieldError('login-password', 'err-login-password', 'Ingresa tu contraseña');
        ok = false;
    }
    if (!ok) return;

    setLoading('btn-login', true);
    try {
        await signInWithEmailAndPassword(auth, email, password);
        window.location.href = '../ordenar.html';
    } catch (err) {
        const mensajes = {
            'auth/user-not-found': 'No existe una cuenta con ese correo.',
            'auth/wrong-password': 'Contraseña incorrecta.',
            'auth/invalid-credential': 'Correo o contraseña incorrectos.',
            'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
            'auth/user-disabled': 'Esta cuenta ha sido deshabilitada.'
        };
        showMsg('msg-login', '❌ ' + (mensajes[err.code] || 'Error al iniciar sesión. Intenta de nuevo.'));
    } finally {
        setLoading('btn-login', false);
    }
});

// ─── REGISTRO CON EMAIL ──────────────────────────────────────────
document.getElementById('form-register')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages();

    const nombre    = document.getElementById('reg-nombre').value.trim();
    const username  = document.getElementById('reg-username').value.trim();
    const telefono  = document.getElementById('reg-telefono').value.trim().replace(/\D/g, '');
    const email     = document.getElementById('reg-email').value.trim();
    const password  = document.getElementById('reg-password').value;
    const confirm   = document.getElementById('reg-confirm').value;
    let ok = true;

    // Validar nombre
    if (nombre.length < 2) {
        setFieldError('reg-nombre', 'err-reg-nombre', 'Ingresa tu nombre completo');
        ok = false;
    } else setFieldOk('reg-nombre', 'err-reg-nombre');

    // Validar username
    if (username.length < 4 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        setFieldError('reg-username', 'err-reg-username', 'Username inválido (min 4 chars, solo letras/números/_)');
        ok = false;
    }

    // Validar teléfono
    if (telefono.length !== 10) {
        setFieldError('reg-telefono', 'err-reg-telefono', 'Ingresa 10 dígitos');
        ok = false;
    } else setFieldOk('reg-telefono', 'err-reg-telefono');

    // Validar email
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
        setFieldError('reg-email', 'err-reg-email', 'Ingresa un correo válido');
        ok = false;
    } else setFieldOk('reg-email', 'err-reg-email');

    // Validar contraseña
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        setFieldError('reg-password', 'err-reg-password', 'Mínimo 8 caracteres, 1 mayúscula y 1 número');
        ok = false;
    } else setFieldOk('reg-password', 'err-reg-password');

    // Confirmar contraseña
    if (password !== confirm) {
        setFieldError('reg-confirm', 'err-reg-confirm', 'Las contraseñas no coinciden');
        ok = false;
    } else if (confirm) setFieldOk('reg-confirm', 'err-reg-confirm');

    if (!ok) return;

    setLoading('btn-register', true);
    guardandoPerfil = true;
    try {
        // Crear usuario en Firebase Auth
        const cred = await createUserWithEmailAndPassword(auth, email, password);

        // Guardar perfil en Firestore
        const id = await guardarPerfil(cred.user.uid, { nombre, username, telefono, email, metodo: 'email' });

        // Enviar verificación de email (si falla, la cuenta ya quedó creada)
        try { await sendEmailVerification(cred.user); } catch (e) { console.warn('No se pudo enviar el correo de verificación:', e.code || e.message); }

        showMsg('msg-register',
            `✅ ¡Cuenta creada! Tu ID es <strong>${id}</strong>.<br>
             Revisa tu correo para verificar tu cuenta.`,
            'success'
        );

        setTimeout(() => window.location.href = '../ordenar.html', 3000);

    } catch (err) {
        guardandoPerfil = false;
        const mensajes = {
            'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
            'auth/weak-password': 'La contraseña es muy débil.',
            'auth/invalid-email': 'El correo no es válido.'
        };
        showMsg('msg-register', '❌ ' + (mensajes[err.code] || err.message));
    } finally {
        setLoading('btn-register', false);
    }
});

// ─── RECUPERAR CONTRASEÑA ────────────────────────────────────────
document.getElementById('form-forgot')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearMessages();
    const email = document.getElementById('forgot-email').value.trim();

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
        setFieldError('forgot-email', 'err-forgot-email', 'Ingresa un correo válido');
        return;
    }

    setLoading('btn-forgot', true);
    try {
        await sendPasswordResetEmail(auth, email);
        showMsg('msg-forgot',
            '📧 Te enviamos un correo de recuperación. Revisa tu bandeja (y spam).',
            'success'
        );
        document.getElementById('forgot-email').value = '';
    } catch (err) {
        const mensajes = {
            'auth/user-not-found': 'No hay cuenta registrada con ese correo.',
            'auth/invalid-email': 'El correo no es válido.'
        };
        showMsg('msg-forgot', '❌ ' + (mensajes[err.code] || 'Error. Intenta de nuevo.'));
    } finally {
        setLoading('btn-forgot', false);
    }
});
