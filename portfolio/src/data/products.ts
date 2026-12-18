export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: string;
  categoryId: string;
  description: string;
  price: number;
  imageUrl: string;
  gallery: string[];
  stockStatus: string;
  specifications: ProductSpecification[];
  active: boolean;
}

export const PRODUCTS: Product[] = [
  {
    "id": "AP-WP-001",
    "name": "Water Shell Aqua Era Pearl White",
    "slug": "water-shell-aqua-era-pearl-white",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Pearl White.",
    "price": 9999,
    "imageUrl": "/images/products/AP-WP-001.jpg",
    "gallery": [
      "/images/products/AP-WP-001.jpg",
      "/images/products/AP-WP-001_2.jpg",
      "/images/products/AP-WP-001_3.jpg",
      "/images/products/AP-WP-001_4.jpg",
      "/images/products/AP-WP-001_5.jpg",
      "/images/products/AP-WP-001_6.jpg",
      "/images/products/AP-WP-001_7.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-002",
    "name": "Water Shell Aqua Era Silk Blue",
    "slug": "water-shell-aqua-era-silk-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Silk Blue.",
    "price": 9999,
    "imageUrl": "/images/products/AP-WP-002.jpg",
    "gallery": [
      "/images/products/AP-WP-002.jpg",
      "/images/products/AP-WP-002_2.jpg",
      "/images/products/AP-WP-002_3.jpg",
      "/images/products/AP-WP-002_4.jpg",
      "/images/products/AP-WP-002_5.jpg",
      "/images/products/AP-WP-002_6.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-003",
    "name": "Water Shell Aqua Era Charcoal",
    "slug": "water-shell-aqua-era-charcoal",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Charcoal.",
    "price": 9999,
    "imageUrl": "/images/products/AP-WP-003.jpg",
    "gallery": [
      "/images/products/AP-WP-003.jpg",
      "/images/products/AP-WP-003_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-004",
    "name": "Water Shell Aqua Era Silk Beige",
    "slug": "water-shell-aqua-era-silk-beige",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Era Silk Beige.",
    "price": 9999,
    "imageUrl": "/images/products/AP-WP-004.jpg",
    "gallery": [
      "/images/products/AP-WP-004.jpg",
      "/images/products/AP-WP-004_2.jpg",
      "/images/products/AP-WP-004_3.jpg",
      "/images/products/AP-WP-004_4.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-005",
    "name": "Water Shell Aqua Touch Blue",
    "slug": "water-shell-aqua-touch-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Aqua Touch Blue.",
    "price": 8999,
    "imageUrl": "/images/products/AP-WP-005.jpg",
    "gallery": [
      "/images/products/AP-WP-005.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-006",
    "name": "Water Shell Classic White Copper",
    "slug": "water-shell-classic-white-copper",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Classic White Copper.",
    "price": 8499,
    "imageUrl": "/images/products/AP-WP-006.jpg",
    "gallery": [
      "/images/products/AP-WP-006.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-007",
    "name": "Water Shell Big Boy Black",
    "slug": "water-shell-big-boy-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Big Boy Black.",
    "price": 11999,
    "imageUrl": "/images/products/AP-WP-007.jpg",
    "gallery": [
      "/images/products/AP-WP-007.jpg",
      "/images/products/AP-WP-007_2.jpg",
      "/images/products/AP-WP-007_3.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-008",
    "name": "Water Shell Brio Blue",
    "slug": "water-shell-brio-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Blue.",
    "price": 8999,
    "imageUrl": "/images/products/AP-WP-008.jpg",
    "gallery": [
      "/images/products/AP-WP-008.jpg",
      "/images/products/AP-WP-008_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-009",
    "name": "Water Shell Brio Red",
    "slug": "water-shell-brio-red",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Red.",
    "price": 8999,
    "imageUrl": "/images/products/AP-WP-009.jpg",
    "gallery": [
      "/images/products/AP-WP-009.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-010",
    "name": "Water Shell Brio Royal Blue",
    "slug": "water-shell-brio-royal-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Brio Royal Blue.",
    "price": 8999,
    "imageUrl": "/images/products/AP-WP-010.jpg",
    "gallery": [
      "/images/products/AP-WP-010.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-011",
    "name": "Water Shell Dolphine Blue",
    "slug": "water-shell-dolphine-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Dolphine Blue.",
    "price": 7999,
    "imageUrl": "/images/products/AP-WP-011.jpg",
    "gallery": [
      "/images/products/AP-WP-011.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-012",
    "name": "Water Shell Dolphine Teal",
    "slug": "water-shell-dolphine-teal",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Dolphine Teal.",
    "price": 7999,
    "imageUrl": "/images/products/AP-WP-012.jpg",
    "gallery": [
      "/images/products/AP-WP-012.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-013",
    "name": "Water Shell Genius Black",
    "slug": "water-shell-genius-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Black.",
    "price": 10999,
    "imageUrl": "/images/products/AP-WP-013.jpg",
    "gallery": [
      "/images/products/AP-WP-013.jpg",
      "/images/products/AP-WP-013_2.jpg",
      "/images/products/AP-WP-013_3.jpg",
      "/images/products/AP-WP-013_4.jpg",
      "/images/products/AP-WP-013_5.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-014",
    "name": "Water Shell Genius Blue",
    "slug": "water-shell-genius-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Blue.",
    "price": 10999,
    "imageUrl": "/images/products/AP-WP-014.jpg",
    "gallery": [
      "/images/products/AP-WP-014.jpg",
      "/images/products/AP-WP-014_2.jpg",
      "/images/products/AP-WP-014_3.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-015",
    "name": "Water Shell Genius Grey",
    "slug": "water-shell-genius-grey",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Grey.",
    "price": 10999,
    "imageUrl": "/images/products/AP-WP-015.jpg",
    "gallery": [
      "/images/products/AP-WP-015.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-016",
    "name": "Water Shell Genius Teal Silver",
    "slug": "water-shell-genius-teal-silver",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Teal Silver.",
    "price": 10999,
    "imageUrl": "/images/products/AP-WP-016.jpg",
    "gallery": [
      "/images/products/AP-WP-016.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-017",
    "name": "Water Shell Genius Maroon",
    "slug": "water-shell-genius-maroon",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Genius Maroon.",
    "price": 10999,
    "imageUrl": "/images/products/AP-WP-017.jpg",
    "gallery": [
      "/images/products/AP-WP-017.jpg",
      "/images/products/AP-WP-017_2.jpg",
      "/images/products/AP-WP-017_3.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-018",
    "name": "Water Shell Innovica Energy Blue",
    "slug": "water-shell-innovica-energy-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Energy Blue.",
    "price": 12999,
    "imageUrl": "/images/products/AP-WP-018.jpg",
    "gallery": [
      "/images/products/AP-WP-018.jpg",
      "/images/products/AP-WP-018_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-019",
    "name": "Water Shell Innovica Ruby Pink",
    "slug": "water-shell-innovica-ruby-pink",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Ruby Pink.",
    "price": 12999,
    "imageUrl": "/images/products/AP-WP-019.jpg",
    "gallery": [
      "/images/products/AP-WP-019.jpg",
      "/images/products/AP-WP-019_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-020",
    "name": "Water Shell Innovica Steel Grey",
    "slug": "water-shell-innovica-steel-grey",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Innovica Steel Grey.",
    "price": 12999,
    "imageUrl": "/images/products/AP-WP-020.jpg",
    "gallery": [
      "/images/products/AP-WP-020.jpg",
      "/images/products/AP-WP-020_2.jpg",
      "/images/products/AP-WP-020_3.jpg",
      "/images/products/AP-WP-020_4.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-021",
    "name": "Water Shell Legacy LX One Black",
    "slug": "water-shell-legacy-lx-one-black",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy LX One Black.",
    "price": 13999,
    "imageUrl": "/images/products/AP-WP-021.jpg",
    "gallery": [
      "/images/products/AP-WP-021.jpg",
      "/images/products/AP-WP-021_2.jpg",
      "/images/products/AP-WP-021_3.jpg",
      "/images/products/AP-WP-021_4.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-022",
    "name": "Water Shell Legacy LX One Slate Blue",
    "slug": "water-shell-legacy-lx-one-slate-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy LX One Slate Blue.",
    "price": 13999,
    "imageUrl": "/images/products/AP-WP-022.jpg",
    "gallery": [
      "/images/products/AP-WP-022.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-023",
    "name": "Water Shell Legacy Titanium",
    "slug": "water-shell-legacy-titanium",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Legacy Titanium.",
    "price": 13999,
    "imageUrl": "/images/products/AP-WP-023.jpg",
    "gallery": [
      "/images/products/AP-WP-023.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-024",
    "name": "Water Shell Lily Blue",
    "slug": "water-shell-lily-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Lily Blue.",
    "price": 7499,
    "imageUrl": "/images/products/AP-WP-024.jpg",
    "gallery": [
      "/images/products/AP-WP-024.jpg",
      "/images/products/AP-WP-024_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-025",
    "name": "Water Shell Swift Navy",
    "slug": "water-shell-swift-navy",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Swift Navy.",
    "price": 8499,
    "imageUrl": "/images/products/AP-WP-025.jpg",
    "gallery": [
      "/images/products/AP-WP-025.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WP-026",
    "name": "Water Shell Swift Blue",
    "slug": "water-shell-swift-blue",
    "category": "RO Water Purifiers",
    "categoryId": "ro-water-purifiers",
    "description": "Water Shell Swift Blue.",
    "price": 8499,
    "imageUrl": "/images/products/AP-WP-026.jpg",
    "gallery": [
      "/images/products/AP-WP-026.jpg",
      "/images/products/AP-WP-026_2.jpg",
      "/images/products/AP-WP-026_3.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-WD-001",
    "name": "Water Shell Legacy Black Water Dispenser",
    "slug": "water-shell-legacy-black-water-dispenser",
    "category": "Water Dispensers",
    "categoryId": "water-dispensers",
    "description": "Water Shell Legacy Black Water Dispenser.",
    "price": 15999,
    "imageUrl": "/images/products/AP-WD-001.jpg",
    "gallery": [
      "/images/products/AP-WD-001.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-PM-001",
    "name": "Water Shell Booster Pump",
    "slug": "water-shell-booster-pump",
    "category": "Booster Pumps",
    "categoryId": "booster-pumps",
    "description": "Water Shell Booster Pump.",
    "price": 1499,
    "imageUrl": "/images/products/AP-PM-001.jpg",
    "gallery": [
      "/images/products/AP-PM-001.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-SM-001",
    "name": "Water Shell SMPS Power Unit",
    "slug": "water-shell-smps-power-unit",
    "category": "SMPS Power Units",
    "categoryId": "smps-power-units",
    "description": "Water Shell SMPS Power Unit.",
    "price": 599,
    "imageUrl": "/images/products/AP-SM-001.jpg",
    "gallery": [
      "/images/products/AP-SM-001.jpg",
      "/images/products/AP-SM-001_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-FC-001",
    "name": "Water Shell RO Membrane 80 GPD",
    "slug": "water-shell-ro-membrane-80-gpd",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell RO Membrane 80 GPD.",
    "price": 699,
    "imageUrl": "/images/products/AP-FC-001.jpg",
    "gallery": [
      "/images/products/AP-FC-001.jpg",
      "/images/products/AP-FC-001_2.jpg",
      "/images/products/AP-FC-001_3.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-FC-002",
    "name": "Water Shell RO Membrane 100 GPD Element",
    "slug": "water-shell-ro-membrane-100-gpd-element",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell RO Membrane 100 GPD Element.",
    "price": 799,
    "imageUrl": "/images/products/AP-FC-002.jpg",
    "gallery": [
      "/images/products/AP-FC-002.jpg",
      "/images/products/AP-FC-002_2.jpg"
    ],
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
    "active": true
  },
  {
    "id": "AP-FC-003",
    "name": "Water Shell PP Spun Filter 5 Micron",
    "slug": "water-shell-pp-spun-filter-5-micron",
    "category": "Water Treatment Accessories & Filters",
    "categoryId": "water-treatment-accessories-filters",
    "description": "Water Shell PP Spun Filter 5 Micron.",
    "price": 99,
    "imageUrl": "/images/products/AP-FC-003.jpg",
    "gallery": [
      "/images/products/AP-FC-003.jpg"
    ],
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
    "active": true
  }
];
