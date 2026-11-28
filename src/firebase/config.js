
import { initializeApp, getApps, getApp } from 'firebase/app'
import { getDatabase } from 'firebase/database'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: 'AIzaSyCu06wuPmHfxi9qAbKEMkOdBC0mnqfTJRs',
  authDomain: 'savori-app.firebaseapp.com',
  databaseURL: 'https://savori-app-default-rtdb.firebaseio.com',
  projectId: 'savori-app',
  storageBucket: 'savori-app.firebasestorage.app',
  messagingSenderId: '1087987667840',
  appId: '1:1087987667840:web:a804211d63e890234ea765',
}

// Firebase utama untuk admin
const app = getApps().some((item) => item.name === '[DEFAULT]')
  ? getApp()
  : initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const database = getDatabase(app)

// Firebase terpisah untuk pelanggan
const customerApp = getApps().some(
  (item) => item.name === 'savori-customer'
)
  ? getApp('savori-customer')
  : initializeApp(firebaseConfig, 'savori-customer')

export const customerAuth = getAuth(customerApp)
export const customerDatabase = getDatabase(customerApp)

export default app
