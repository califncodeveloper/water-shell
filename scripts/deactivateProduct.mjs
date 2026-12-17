/**
 * Sets active:false on ONE product so the app hides it (reversible; nothing is deleted).
 * Usage: GOOGLE_APPLICATION_CREDENTIALS=<service-account.json> FIREBASE_PROJECT_ID=<id> node scripts/deactivateProduct.mjs [productId]
 * Default productId: prod-170471 (the "demo" product with the EDU YOU logo).
 * To undo: set active back to true in the admin panel.
 */
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const here = path.dirname(fileURLToPath(import.meta.url));
const admin = createRequire(path.join(here, '..', 'functions', 'package.json'))('firebase-admin');

const id = process.argv[2] || 'prod-170471';
const projectId = process.env.FIREBASE_PROJECT_ID || process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error('Set FIREBASE_PROJECT_ID');
admin.initializeApp({ projectId });

const ref = admin.firestore().collection('products').doc(id);
const snap = await ref.get();
if (!snap.exists) throw new Error(`products/${id} not found`);
const { name, active } = snap.data();
console.log(`Found ${id}: "${name}" (active=${active})`);
if (active === false) {
  console.log('Already inactive, nothing to do.');
} else {
  await ref.update({ active: false, updatedAt: new Date().toISOString() });
  console.log('Deactivated. The app will stop showing it.');
}
