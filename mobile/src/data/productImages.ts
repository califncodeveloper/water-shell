import { Image } from 'react-native';
import type { Product } from '@/types';

// Bundled photos for products added without a hosted image URL.
// Used only when the product has no imageUrl; a URL set in the admin panel wins.
const BUNDLED: Record<string, number> = {
  'AP-WP-062': require('../../assets/products/niwa-silk-blue.jpg'),
  'AP-WP-063': require('../../assets/products/niwa-urban-grey.jpg'),
  'AP-WP-064': require('../../assets/products/niwa-charcoal-black.jpg'),
  'AP-WP-065': require('../../assets/products/lexpure-grace.jpg'),
  'AP-PM-031': require('../../assets/products/supreme-pump.jpg'),
  'AP-PM-032': require('../../assets/products/supreme-pump.jpg'),
  'AP-PM-033': require('../../assets/products/crystal-pump.jpg'),
};

export function withBundledImage(product: Product): Product {
  if (product.imageUrl) return product;
  const asset = BUNDLED[product.id];
  if (!asset) return product;
  const uri = Image.resolveAssetSource(asset)?.uri;
  if (!uri) return product;
  return { ...product, imageUrl: uri, gallery: product.gallery?.length ? product.gallery : [uri] };
}
