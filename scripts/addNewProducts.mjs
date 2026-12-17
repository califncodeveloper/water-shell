/**
 * Adds ONLY the given catalog IDs to Firestore, and only if they do not exist yet.
 * Never updates or deletes existing products (unlike syncCatalog.mjs).
 * Usage: GOOGLE_APPLICATION_CREDENTIALS=<service-account.json> node scripts/addNewProducts.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const here = path.dirname(fileURLToPath(import.meta.url));
const admin = createRequire(path.join(here, '..', 'functions', 'package.json'))('firebase-admin');
const catalog = JSON.parse(fs.readFileSync(path.join(here, '..', 'functions', 'catalogData.json'), 'utf8'));
const NEW_IDS = ['AP-WP-062', 'AP-WP-063', 'AP-WP-064', 'AP-WP-065', 'AP-PM-031', 'AP-PM-032', 'AP-PM-033'];

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId) throw new Error('Set FIREBASE_PROJECT_ID');
admin.initializeApp({ projectId });
const db = admin.firestore();

for (const id of NEW_IDS) {
  const product = catalog.find((p) => p.id === id);
  if (!product) throw new Error(`${id} missing from catalogData.json`);
  const ref = db.collection('products').doc(id);
  try {
    await ref.create(product); // fails if the doc already exists
    console.log(`created ${id} (${product.active ? 'active' : 'inactive, no price yet'})`);
  } catch (e) {
    if (e.code === 6) console.log(`skipped ${id}: already exists`);
    else throw e;
  }
}
