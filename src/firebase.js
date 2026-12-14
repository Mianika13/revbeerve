// Firebase (weboldal-9630f). A webes config nyilvános azonosító, nem titok:
// az adatokat a Firestore szabályai (firestore.rules) védik.
import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth'
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, query, where, orderBy, onSnapshot, deleteDoc, Timestamp } from 'firebase/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'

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
const fns = getFunctions(app, 'europe-west1')

export const ADMIN_EMAIL = 'aniko@revbeerve.hu'
export const isAdmin = u => !!u && u.email === ADMIN_EMAIL && u.emailVerified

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

// ---- Foglalás ----
const snapList = (q, cb, onErr) => onSnapshot(q, s => cb(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => { console.error(e); onErr?.(e) })

// elérhetőség és alkalomtípusok (nyilvános olvasás, admin írás)
export const watchSettings = cb => onSnapshot(doc(db, 'settings', 'availability'), s => cb(s.exists() ? s.data() : {}), e => { console.error(e); cb({}) })
export const saveSettings = data => setDoc(doc(db, 'settings', 'availability'), { ...data, updatedAt: serverTimestamp() })
export const watchEventTypes = cb => snapList(query(collection(db, 'eventTypes'), orderBy('order')), cb, () => cb([]))
export const saveEventType = (id, data) => setDoc(id ? doc(db, 'eventTypes', id) : doc(collection(db, 'eventTypes')), { ...data, updatedAt: serverTimestamp() }, { merge: true })
export const deleteEventType = id => deleteDoc(doc(db, 'eventTypes', id))

// foglalt idősávok (zárak) a mostani időponttól
export const watchBusy = (cb, onErr) =>
  snapList(query(collection(db, 'slots'), where('end', '>=', Timestamp.now())), cb, onErr)

export const watchMyBookings = (uid, cb) =>
  snapList(query(collection(db, 'bookings'), where('uid', '==', uid)), list => cb(list.sort((a, b) => b.start.toMillis() - a.start.toMillis())))

export const watchEntitlement = (uid, cb) =>
  onSnapshot(doc(db, 'entitlements', uid), s => cb(s.exists() ? s.data() : {}), e => { console.error(e); cb({}) })

export const watchBooking = (id, cb) => onSnapshot(doc(db, 'bookings', id), s => cb(s.exists() ? { id, ...s.data() } : null), () => cb(null))

export const bookSlot = (eventTypeId, start) => httpsCallable(fns, 'bookSlot')({ eventTypeId, start: start.getTime() }).then(r => r.data)
export const releaseBooking = bookingId => httpsCallable(fns, 'releaseBooking')({ bookingId }).then(r => r.data)

// ---- Admin ----
export const watchAllBookings = cb => snapList(query(collection(db, 'bookings'), orderBy('start', 'desc')), cb)
