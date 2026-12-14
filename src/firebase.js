// Firebase (weboldal-9630f). A webes config nyilvános azonosító, nem titok:
// az adatokat a Firestore szabályai (firestore.rules) védik.
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth'
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'

const app = initializeApp({
  apiKey: 'AIzaSyDUvCg_IRVM1mttlqxkG3U7bWHd0w6fgfc',
  authDomain: 'weboldal-9630f.firebaseapp.com',
  projectId: 'weboldal-9630f',
  storageBucket: 'weboldal-9630f.firebasestorage.app',
  messagingSenderId: '37641167721',
  appId: '1:37641167721:web:8116d21c8197bf3d5c13f8',
})

export const auth = getAuth(app)
auth.languageCode = 'hu'
const db = getFirestore(app)

export const login = () => signInWithPopup(auth, new GoogleAuthProvider())
export const logout = () => signOut(auth)
export const watchUser = cb => onAuthStateChanged(auth, cb)

export async function loadProfile(uid) {
  const snap = await getDoc(doc(db, 'profiles', uid))
  return snap.exists() ? snap.data() : null
}

export async function saveProfile(uid, data, isNew) {
  const extra = isNew ? { createdAt: serverTimestamp() } : {}
  await setDoc(doc(db, 'profiles', uid), { ...data, ...extra, updatedAt: serverTimestamp() }, { merge: true })
}
