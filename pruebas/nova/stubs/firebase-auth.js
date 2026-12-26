const A = {currentUser:null};
export function getAuth(){ return A; }
export function onAuthStateChanged(a, cb){ setTimeout(() => cb(null), 0); return () => {}; }
export async function signOut(){}
export async function getRedirectResult(){ return null; }
export class GoogleAuthProvider { setCustomParameters(){} addScope(){} }
export async function sendPasswordResetEmail(){}
export async function sendEmailVerification(){}
export async function signInWithEmailAndPassword(){ throw new Error('stub'); }
export async function createUserWithEmailAndPassword(){ throw new Error('stub'); }
export async function signInWithPopup(){ throw new Error('stub'); }
export async function signInWithRedirect(){ throw new Error('stub'); }
export async function updateProfile(){}
export async function signInAnonymously(){ throw new Error('stub'); }
export async function setPersistence(){}
export const browserLocalPersistence = {}, browserSessionPersistence = {}, inMemoryPersistence = {};
