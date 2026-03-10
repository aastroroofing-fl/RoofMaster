import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAhv3qAzGNKSXgQRquYoOzAI5iL-GtVHlQ",
  authDomain: "roofmaster-8a271.firebaseapp.com",
  projectId: "roofmaster-8a271",
  storageBucket: "roofmaster-8a271.firebasestorage.app",
  messagingSenderId: "191820788192",
  appId: "1:191820788192:web:65733b26686aeb33fdfb85",
  measurementId: "G-FHRMMP334R"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
