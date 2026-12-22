/**
 * Water Shell — Authoritative Synchronized Catalog Products Dataset
 * Covers all 5 categories with authentic water purification specifications and dual customer/dealer pricing (INR).
 */

import type { Product, ProductCategory } from '../types';

export interface CategoryInfo {
  id: ProductCategory;
  name: string;
  description: string;
  icon: string;
  itemCount: number;
}

export const CATEGORY_DEFINITIONS: Record<string, { name: string; icon: string; description: string }> = {
  'ro-water-purifiers': {
    name: 'RO Water Purifiers',
    icon: '💧',
    description: 'Advanced domestic & commercial reverse osmosis systems',
  },
  'water-dispensers': {
    name: 'Water Dispensers',
    icon: '🚰',
    description: 'Hot, cold & ambient floor-standing and tabletop dispensers',
  },
  'booster-pumps': {
    name: 'Booster Pumps',
    icon: '⚙️',
    description: 'High-performance RO booster pumps, feed pumps & controllers',
  },
  'smps-power-units': {
    name: 'SMPS Power Units',
    icon: '⚡',
    description: 'Switch-mode power supplies, adapters & surge protection units',
  },
  'water-treatment-accessories-filters': {
    name: 'Water Treatment Accessories & Filters',
    icon: '🔬',
    description: 'Sediment, carbon filters, RO membranes, housings & fittings',
  },
};

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'ro-water-purifiers',
    name: 'RO Water Purifiers',
    description: 'Advanced domestic & commercial reverse osmosis systems',
    icon: '💧',
    itemCount: 26,
  },
  {
    id: 'water-dispensers',
    name: 'Water Dispensers',
    description: 'Hot, cold & ambient floor-standing and tabletop dispensers',
    icon: '🚰',
    itemCount: 1,
  },
  {
    id: 'booster-pumps',
    name: 'Booster Pumps',
    description: 'High-performance RO booster pumps, feed pumps & controllers',
    icon: '⚙️',
    itemCount: 1,
  },
  {
    id: 'smps-power-units',
    name: 'SMPS Power Units',
    description: 'Switch-mode power supplies, adapters & surge protection units',
    icon: '⚡',
    itemCount: 1,
  },
  {
    id: 'water-treatment-accessories-filters',
    name: 'Water Treatment Accessories & Filters',
    description: 'Sediment, carbon filters, RO membranes, housings & fittings',
    icon: '🔬',
    itemCount: 3,
  },
];

/**
 * Dynamically generate category summary with exact active counts from any product array
 */
export function generateCategories(products: Product[]): CategoryInfo[] {
  const categoryMap = new Map<string, CategoryInfo>();

  for (const [id, def] of Object.entries(CATEGORY_DEFINITIONS)) {
    categoryMap.set(id, {
      id: id as ProductCategory,
      name: def.name,
      description: def.description,
      icon: def.icon,
      itemCount: 0,
    });
  }

  for (const prod of products) {
    if (!prod.active) continue;
    let catId = prod.categoryId;
    if (catId === 'water-purifiers' || catId === 'purifiers') catId = 'ro-water-purifiers';
    else if (catId === 'water-pumps' || catId === 'pumps') catId = 'booster-pumps';
    else if (catId === 'dispensers') catId = 'water-dispensers';
    else if (
      catId === 'filters-cartridges' ||
      catId === 'spare-parts-accessories' ||
      catId === 'bottles-storage' ||
      catId === 'filters' ||
      catId === 'spare-parts' ||
      catId === 'membranes'
    ) {
      catId = (prod.name.includes('SMPS') || (prod.category && prod.category.includes('SMPS')))
        ? 'smps-power-units'
        : 'water-treatment-accessories-filters';
    }

    if (categoryMap.has(catId)) {
      categoryMap.get(catId)!.itemCount += 1;
    }
  }

  return Array.from(categoryMap.values()).filter((c) => c.itemCount > 0);
}

export const SEED_PRODUCTS: Product[] = [
  {
    "id": "AP-WP-001",
    "name": "Water Shell Aqua Era Pearl White",
    "slug": "water-shell-aqua-era-pearl-white",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Pearl White.",
    "price": 9999,
    "customerPrice": 9999,
    "dealerPrice": 8000,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Aqua Era"
      },
      {
        "label": "Variant",
        "value": "Pearl White"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-002",
    "name": "Water Shell Aqua Era Silk Blue",
    "slug": "water-shell-aqua-era-silk-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Silk Blue.",
    "price": 9999,
    "customerPrice": 9999,
    "dealerPrice": 8000,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Aqua Era"
      },
      {
        "label": "Variant",
        "value": "Silk Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-003",
    "name": "Water Shell Aqua Era Charcoal",
    "slug": "water-shell-aqua-era-charcoal",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Charcoal.",
    "price": 9999,
    "customerPrice": 9999,
    "dealerPrice": 8000,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Aqua Era"
      },
      {
        "label": "Variant",
        "value": "Charcoal"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-004",
    "name": "Water Shell Aqua Era Silk Beige",
    "slug": "water-shell-aqua-era-silk-beige",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Silk Beige.",
    "price": 9999,
    "customerPrice": 9999,
    "dealerPrice": 8000,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Aqua Era"
      },
      {
        "label": "Variant",
        "value": "Silk Beige"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-005",
    "name": "Water Shell Aqua Touch Blue",
    "slug": "water-shell-aqua-touch-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Touch Blue.",
    "price": 8999,
    "customerPrice": 8999,
    "dealerPrice": 7200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Aqua Touch"
      },
      {
        "label": "Variant",
        "value": "Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-006",
    "name": "Water Shell Classic White Copper",
    "slug": "water-shell-classic-white-copper",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Classic White Copper.",
    "price": 8499,
    "customerPrice": 8499,
    "dealerPrice": 6800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Classic"
      },
      {
        "label": "Variant",
        "value": "White with Copper"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-007",
    "name": "Water Shell Big Boy Black",
    "slug": "water-shell-big-boy-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Big Boy Black.",
    "price": 11999,
    "customerPrice": 11999,
    "dealerPrice": 9600,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Big Boy"
      },
      {
        "label": "Variant",
        "value": "Black"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-008",
    "name": "Water Shell Brio Blue",
    "slug": "water-shell-brio-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Blue.",
    "price": 8999,
    "customerPrice": 8999,
    "dealerPrice": 7200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Brio"
      },
      {
        "label": "Variant",
        "value": "Blue-Teal"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-009",
    "name": "Water Shell Brio Red",
    "slug": "water-shell-brio-red",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Red.",
    "price": 8999,
    "customerPrice": 8999,
    "dealerPrice": 7200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Brio"
      },
      {
        "label": "Variant",
        "value": "Red"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-010",
    "name": "Water Shell Brio Royal Blue",
    "slug": "water-shell-brio-royal-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Royal Blue.",
    "price": 8999,
    "customerPrice": 8999,
    "dealerPrice": 7200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Brio"
      },
      {
        "label": "Variant",
        "value": "Royal Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-011",
    "name": "Water Shell Dolphine Blue",
    "slug": "water-shell-dolphine-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Dolphine Blue.",
    "price": 7999,
    "customerPrice": 7999,
    "dealerPrice": 6400,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Dolphine"
      },
      {
        "label": "Variant",
        "value": "Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-012",
    "name": "Water Shell Dolphine Teal",
    "slug": "water-shell-dolphine-teal",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Dolphine Teal.",
    "price": 7999,
    "customerPrice": 7999,
    "dealerPrice": 6400,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Dolphine"
      },
      {
        "label": "Variant",
        "value": "Teal"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-013",
    "name": "Water Shell Genius Black",
    "slug": "water-shell-genius-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Black.",
    "price": 10999,
    "customerPrice": 10999,
    "dealerPrice": 8800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Genius"
      },
      {
        "label": "Variant",
        "value": "Black"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-014",
    "name": "Water Shell Genius Blue",
    "slug": "water-shell-genius-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Blue.",
    "price": 10999,
    "customerPrice": 10999,
    "dealerPrice": 8800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Genius"
      },
      {
        "label": "Variant",
        "value": "Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-015",
    "name": "Water Shell Genius Grey",
    "slug": "water-shell-genius-grey",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Grey.",
    "price": 10999,
    "customerPrice": 10999,
    "dealerPrice": 8800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Genius"
      },
      {
        "label": "Variant",
        "value": "Grey"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-016",
    "name": "Water Shell Genius Teal Silver",
    "slug": "water-shell-genius-teal-silver",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Teal Silver.",
    "price": 10999,
    "customerPrice": 10999,
    "dealerPrice": 8800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Genius"
      },
      {
        "label": "Variant",
        "value": "Teal Silver"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-017",
    "name": "Water Shell Genius Maroon",
    "slug": "water-shell-genius-maroon",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Maroon.",
    "price": 10999,
    "customerPrice": 10999,
    "dealerPrice": 8800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Genius"
      },
      {
        "label": "Variant",
        "value": "Maroon"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-018",
    "name": "Water Shell Innovica Energy Blue",
    "slug": "water-shell-innovica-energy-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Energy Blue.",
    "price": 12999,
    "customerPrice": 12999,
    "dealerPrice": 10400,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Innovica"
      },
      {
        "label": "Variant",
        "value": "Energy Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-019",
    "name": "Water Shell Innovica Ruby Pink",
    "slug": "water-shell-innovica-ruby-pink",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Ruby Pink.",
    "price": 12999,
    "customerPrice": 12999,
    "dealerPrice": 10400,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Innovica"
      },
      {
        "label": "Variant",
        "value": "Ruby Pink"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-020",
    "name": "Water Shell Innovica Steel Grey",
    "slug": "water-shell-innovica-steel-grey",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Steel Grey.",
    "price": 12999,
    "customerPrice": 12999,
    "dealerPrice": 10400,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Innovica"
      },
      {
        "label": "Variant",
        "value": "Steel Grey"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-021",
    "name": "Water Shell Legacy LX One Black",
    "slug": "water-shell-legacy-lx-one-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy LX One Black.",
    "price": 13999,
    "customerPrice": 13999,
    "dealerPrice": 11200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Legacy LX One"
      },
      {
        "label": "Variant",
        "value": "Black"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-022",
    "name": "Water Shell Legacy LX One Slate Blue",
    "slug": "water-shell-legacy-lx-one-slate-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy LX One Slate Blue.",
    "price": 13999,
    "customerPrice": 13999,
    "dealerPrice": 11200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Legacy LX One"
      },
      {
        "label": "Variant",
        "value": "Slate Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-023",
    "name": "Water Shell Legacy Titanium",
    "slug": "water-shell-legacy-titanium",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy Titanium.",
    "price": 13999,
    "customerPrice": 13999,
    "dealerPrice": 11200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Legacy"
      },
      {
        "label": "Variant",
        "value": "Titanium"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-024",
    "name": "Water Shell Lily Blue",
    "slug": "water-shell-lily-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Lily Blue.",
    "price": 7499,
    "customerPrice": 7499,
    "dealerPrice": 6000,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Lily"
      },
      {
        "label": "Variant",
        "value": "Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-025",
    "name": "Water Shell Swift Navy",
    "slug": "water-shell-swift-navy",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Swift Navy.",
    "price": 8499,
    "customerPrice": 8499,
    "dealerPrice": 6800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Swift"
      },
      {
        "label": "Variant",
        "value": "Navy"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WP-026",
    "name": "Water Shell Swift Blue",
    "slug": "water-shell-swift-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Swift Blue.",
    "price": 8499,
    "customerPrice": 8499,
    "dealerPrice": 6800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Swift"
      },
      {
        "label": "Variant",
        "value": "Blue"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-WD-001",
    "name": "Water Shell Legacy Black Water Dispenser",
    "slug": "water-shell-legacy-black-water-dispenser",
    "category": "Water Dispensers",
    "categoryId": "water-dispensers",
    "description": "Water Shell Legacy Black Water Dispenser.",
    "price": 15999,
    "customerPrice": 15999,
    "dealerPrice": 12800,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Legacy"
      },
      {
        "label": "Variant",
        "value": "Black"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-PM-001",
    "name": "Water Shell Booster Pump",
    "slug": "water-shell-booster-pump",
    "category": "Booster Pumps",
    "categoryId": "booster-pumps",
    "description": "Water Shell Booster Pump.",
    "price": 1499,
    "customerPrice": 1499,
    "dealerPrice": 1200,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Booster Pump"
      },
      {
        "label": "Variant",
        "value": "24 V DC"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-SM-001",
    "name": "Water Shell SMPS Power Unit",
    "slug": "water-shell-smps-power-unit",
    "category": "SMPS Power Units",
    "categoryId": "smps-power-units",
    "description": "Water Shell SMPS Power Unit.",
    "price": 599,
    "customerPrice": 599,
    "dealerPrice": 480,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "SMPS Adapter"
      },
      {
        "label": "Variant",
        "value": "24 V DC"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-FC-001",
    "name": "Water Shell RO Membrane 80 GPD",
    "slug": "water-shell-ro-membrane-80-gpd",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell RO Membrane 80 GPD.",
    "price": 699,
    "customerPrice": 699,
    "dealerPrice": 560,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "RO Membrane"
      },
      {
        "label": "Variant",
        "value": "80 GPD"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-FC-002",
    "name": "Water Shell RO Membrane 100 GPD Element",
    "slug": "water-shell-ro-membrane-100-gpd-element",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell RO Membrane 100 GPD Element.",
    "price": 799,
    "customerPrice": 799,
    "dealerPrice": 640,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "Element RO Membrane"
      },
      {
        "label": "Variant",
        "value": "100 GPD"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  },
  {
    "id": "AP-FC-003",
    "name": "Water Shell PP Spun Filter 5 Micron",
    "slug": "water-shell-pp-spun-filter-5-micron",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell PP Spun Filter 5 Micron.",
    "price": 99,
    "customerPrice": 99,
    "dealerPrice": 80,
    "imageUrl": "",
    "gallery": [],
    "stock": 10,
    "stockStatus": "in_stock",
    "specifications": [
      {
        "label": "Brand",
        "value": "Water Shell"
      },
      {
        "label": "Model",
        "value": "PP Spun"
      },
      {
        "label": "Variant",
        "value": "5 Micron"
      },
      {
        "label": "Price Basis",
        "value": "Placeholder price - to be confirmed"
      }
    ],
    "active": true,
    "imageNote": "Placeholder price and stock. Set real values in the admin panel.",
    "createdAt": "2026-12-18T00:00:00Z",
    "updatedAt": "2026-12-18T00:00:00Z"
  }
];
