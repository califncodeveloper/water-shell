import { Image } from 'react-native';
import type { Product } from '@/types';

// Bundled photos keyed by product id (generated from the curated catalog images).
// A hosted absolute imageUrl set in the admin panel wins; empty or relative paths use the bundled photo.
const BUNDLED: Record<string, number> = {
  'AP-WP-001': require('../../assets/products/AP-WP-001.jpg'),
  'AP-WP-002': require('../../assets/products/AP-WP-002.jpg'),
  'AP-WP-003': require('../../assets/products/AP-WP-003.jpg'),
  'AP-WP-004': require('../../assets/products/AP-WP-004.jpg'),
  'AP-WP-005': require('../../assets/products/AP-WP-005.jpg'),
  'AP-WP-006': require('../../assets/products/AP-WP-006.jpg'),
  'AP-WP-007': require('../../assets/products/AP-WP-007.jpg'),
  'AP-WP-008': require('../../assets/products/AP-WP-008.jpg'),
  'AP-WP-009': require('../../assets/products/AP-WP-009.jpg'),
  'AP-WP-010': require('../../assets/products/AP-WP-010.jpg'),
  'AP-WP-011': require('../../assets/products/AP-WP-011.jpg'),
  'AP-WP-012': require('../../assets/products/AP-WP-012.jpg'),
  'AP-WP-013': require('../../assets/products/AP-WP-013.jpg'),
  'AP-WP-014': require('../../assets/products/AP-WP-014.jpg'),
  'AP-WP-015': require('../../assets/products/AP-WP-015.jpg'),
  'AP-WP-016': require('../../assets/products/AP-WP-016.jpg'),
  'AP-WP-017': require('../../assets/products/AP-WP-017.jpg'),
  'AP-WP-018': require('../../assets/products/AP-WP-018.jpg'),
  'AP-WP-019': require('../../assets/products/AP-WP-019.jpg'),
  'AP-WP-020': require('../../assets/products/AP-WP-020.jpg'),
  'AP-WP-021': require('../../assets/products/AP-WP-021.jpg'),
  'AP-WP-022': require('../../assets/products/AP-WP-022.jpg'),
  'AP-WP-023': require('../../assets/products/AP-WP-023.jpg'),
  'AP-WP-024': require('../../assets/products/AP-WP-024.jpg'),
  'AP-WP-025': require('../../assets/products/AP-WP-025.jpg'),
  'AP-WP-026': require('../../assets/products/AP-WP-026.jpg'),
  'AP-WD-001': require('../../assets/products/AP-WD-001.jpg'),
  'AP-PM-001': require('../../assets/products/AP-PM-001.jpg'),
  'AP-SM-001': require('../../assets/products/AP-SM-001.jpg'),
  'AP-FC-001': require('../../assets/products/AP-FC-001.jpg'),
  'AP-FC-002': require('../../assets/products/AP-FC-002.jpg'),
  'AP-FC-003': require('../../assets/products/AP-FC-003.jpg'),
};

const BUNDLED_EXTRA: Record<string, number[]> = {
  'AP-WP-001': [require('../../assets/products/AP-WP-001_2.jpg'), require('../../assets/products/AP-WP-001_3.jpg'), require('../../assets/products/AP-WP-001_4.jpg'), require('../../assets/products/AP-WP-001_5.jpg'), require('../../assets/products/AP-WP-001_6.jpg'), require('../../assets/products/AP-WP-001_7.jpg')],
  'AP-WP-002': [require('../../assets/products/AP-WP-002_2.jpg'), require('../../assets/products/AP-WP-002_3.jpg'), require('../../assets/products/AP-WP-002_4.jpg'), require('../../assets/products/AP-WP-002_5.jpg'), require('../../assets/products/AP-WP-002_6.jpg')],
  'AP-WP-003': [require('../../assets/products/AP-WP-003_2.jpg')],
  'AP-WP-004': [require('../../assets/products/AP-WP-004_2.jpg'), require('../../assets/products/AP-WP-004_3.jpg'), require('../../assets/products/AP-WP-004_4.jpg')],
  'AP-WP-007': [require('../../assets/products/AP-WP-007_2.jpg'), require('../../assets/products/AP-WP-007_3.jpg')],
  'AP-WP-008': [require('../../assets/products/AP-WP-008_2.jpg')],
  'AP-WP-013': [require('../../assets/products/AP-WP-013_2.jpg'), require('../../assets/products/AP-WP-013_3.jpg'), require('../../assets/products/AP-WP-013_4.jpg'), require('../../assets/products/AP-WP-013_5.jpg')],
  'AP-WP-014': [require('../../assets/products/AP-WP-014_2.jpg'), require('../../assets/products/AP-WP-014_3.jpg')],
  'AP-WP-017': [require('../../assets/products/AP-WP-017_2.jpg'), require('../../assets/products/AP-WP-017_3.jpg')],
  'AP-WP-018': [require('../../assets/products/AP-WP-018_2.jpg')],
  'AP-WP-019': [require('../../assets/products/AP-WP-019_2.jpg')],
  'AP-WP-020': [require('../../assets/products/AP-WP-020_2.jpg'), require('../../assets/products/AP-WP-020_3.jpg'), require('../../assets/products/AP-WP-020_4.jpg')],
  'AP-WP-021': [require('../../assets/products/AP-WP-021_2.jpg'), require('../../assets/products/AP-WP-021_3.jpg'), require('../../assets/products/AP-WP-021_4.jpg')],
  'AP-WP-024': [require('../../assets/products/AP-WP-024_2.jpg')],
  'AP-WP-026': [require('../../assets/products/AP-WP-026_2.jpg'), require('../../assets/products/AP-WP-026_3.jpg')],
  'AP-SM-001': [require('../../assets/products/AP-SM-001_2.jpg')],
  'AP-FC-001': [require('../../assets/products/AP-FC-001_2.jpg'), require('../../assets/products/AP-FC-001_3.jpg')],
  'AP-FC-002': [require('../../assets/products/AP-FC-002_2.jpg')],
};

export function withBundledImage(product: Product): Product {
  if (product.imageUrl && !product.imageUrl.startsWith('/')) return product;
  const asset = BUNDLED[product.id];
  if (!asset) return product;
  const uri = Image.resolveAssetSource(asset)?.uri;
  if (!uri) return product;
  const extra = (BUNDLED_EXTRA[product.id] ?? [])
    .map((a) => Image.resolveAssetSource(a)?.uri)
    .filter((u): u is string => !!u);
  return { ...product, imageUrl: uri, gallery: product.gallery?.length ? product.gallery : [uri, ...extra] };
}
