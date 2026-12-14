import brandedAj1Chicago from '../assets/images/branded_aj1_chicago_1797249319595.jpg';
import brandedDunkPanda from '../assets/images/branded_dunk_panda_1797249318706.jpg';
import brandedAm90Infrared from '../assets/images/branded_am90_infrared_1797249323148.jpg';
import brandedAj11Concord from '../assets/images/branded_aj11_concord_1797249323094.jpg';
import brandedAj11Cherry from '../assets/images/branded_aj11_cherry_1797249322008.jpg';
import brandedAj4WhiteCement from '../assets/images/branded_aj4_white_cement_1797249374905.jpg';
import brandedJordan14 from '../assets/images/fixed_jordan_14_last_shot_1797249916468.jpg';
import brandedJordan12 from '../assets/images/branded_jordan_12_1797249377836.jpg';
import brandedJordan6 from '../assets/images/branded_jordan_6_1797249379177.jpg';

import amazonTnfMcmurdo from '../assets/images/branded_tnf_mcmurdo_1797250246748.jpg';
import amazonTnfNuptse from '../assets/images/branded_tnf_nuptse_1797250244465.jpg';
import amazonNikeWindrunner from '../assets/images/branded_nike_windrunner_1797250048117.jpg';
import amazonTechFleeceCharcoal from '../assets/images/branded_tech_fleece_charcoal_1797250055761.jpg';
import amazonTechFleeceBlack from '../assets/images/branded_tech_fleece_black_1797250053523.jpg';
import amazonYankeesCap from '../assets/images/amazon_yankees_cap_1797248339796.jpg';
import amazonEaglesCap from '../assets/images/amazon_eagles_cap_1797248341277.jpg';

import hdJordan13 from '../assets/images/hd_jordan_13_1797249010743.jpg';
import hdJordan5 from '../assets/images/hd_jordan_5_1797249013678.jpg';
import hdJordan7 from '../assets/images/hd_jordan_7_1797249038273.jpg';
import hdJordan8 from '../assets/images/hd_jordan_8_1797249038179.jpg';
import hdAirmax90 from '../assets/images/hd_airmax_90_1797249038839.jpg';
import hdVapormaxFlyknit from '../assets/images/hd_vapormax_flyknit_1797249041087.jpg';

export const DEFAULT_EBAY_EXPORT_URL =
  'https://ais-pre-d6vhugqflrh3ieqs6jsbjw-78508214062.us-east1.run.app/products-export';

export const STORE_CATALOG_STORAGE_KEY = 'a1_retail_ebay_store_catalog_v7';
export const STORE_SYNC_META_STORAGE_KEY = 'a1_retail_ebay_store_sync_meta_v7';

export type StoreCategory = 'Jordan' | 'Nike' | 'Apparel' | 'Outerwear' | 'Headwear';

export interface ProductColorOption {
  name: string;
  image: string;
  price?: number;
}

export interface StoreProduct {
  id: string;
  sku: string;
  ebayItemId: string;
  title: string;
  brand: string;
  category: StoreCategory;
  price: number;
  compareAtPrice?: number;
  condition: string;
  sizes: string[];
  colors?: ProductColorOption[];
  stock: number;
  image: string;
  gallery?: string[];
  imageFit?: 'cover' | 'contain';
  description: string;
  ebayUrl?: string;
  featuredTag?: string;
  channel: 'Shopify Export' | 'Amazon Storefront' | 'eBay Sync';
  source: 'ebay-sync' | 'curated';
}

export interface StoreSyncMeta {
  sourceUrl: string;
  lastSyncedAt: string;
  itemCount: number;
  mode: 'live-url' | 'manual-import';
}

export const FALLBACK_STUDIO_IMAGES = [
  brandedAj1Chicago,
  brandedDunkPanda,
  brandedAm90Infrared,
  brandedAj11Concord,
  brandedAj4WhiteCement,
  hdVapormaxFlyknit,
];

const SHOPIFY_CDN = 'https://cdn.shopify.com/s/files/1/1001/0207/8768/files';

export const INITIAL_STORE_PRODUCTS: StoreProduct[] = [
  // =========================================================================
  // SHOPIFY STORE PRODUCT EXPORT (22 Products — Real Shopify CDN Imagery)
  // =========================================================================
  {
    id: 'shopify-jordan-1',
    sku: 'A1-J1-LF-001',
    ebayItemId: '387420100001',
    title: 'Jordan 1',
    brand: 'Jordan',
    category: 'Jordan',
    price: 150.0,
    compareAtPrice: 200.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 10,
    image: `${SHOPIFY_CDN}/jordan1_lost_found_png_1791003243945.jpg?v=1796490064`,
    imageFit: 'contain',
    description:
      'The Jordan 1 stands as a symbol of timeless style and iconic design. Crafted with premium materials, it delivers unmatched quality and versatility for both casual wear and sneaker collections.',
    featuredTag: 'Sale',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-11-cherry-red',
    sku: 'A1-J11-CR-002',
    ebayItemId: '387420100002',
    title: 'Jordan 11 Cherry Red',
    brand: 'Jordan',
    category: 'Jordan',
    price: 200.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 8,
    image: brandedAj11Cherry,
    imageFit: 'cover',
    description:
      "The Air Jordan 11 Cherry Red combines iconic style with premium performance. Featuring the legendary silhouette's patent leather mudguard and sleek design, this classic sneaker delivers on-court excellence and off-court appeal. Engineered for comfort and durability, it's a must-have for Jordan enthusiasts and sneaker collectors alike.",
    featuredTag: 'Best Seller',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-4',
    sku: 'A1-J4-MB-003',
    ebayItemId: '387420100003',
    title: 'Jordan 4',
    brand: 'Jordan',
    category: 'Jordan',
    price: 225.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 7,
    image: `${SHOPIFY_CDN}/jordan4_military_blue_png_1791031675571.jpg?v=1796489956`,
    imageFit: 'contain',
    description:
      'The Jordan 4 features a stylish design crafted from high-quality materials, offering durability and a modern aesthetic. Its comfortable fit ensures lasting support, making it a versatile choice for both performance and casual wear.',
    featuredTag: 'Vault Drop',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-5',
    sku: 'A1-J5-004',
    ebayItemId: '387420100004',
    title: 'Jordan 5',
    brand: 'Jordan',
    category: 'Jordan',
    price: 200.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 9,
    image: hdJordan5,
    imageFit: 'cover',
    description:
      'The Jordan 5 features a timeless design with premium materials and innovative details inspired by classic basketball heritage. Combining style and functionality, this sneaker offers exceptional comfort and durability for everyday wear or athletic performance.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-6',
    sku: 'A1-J6-005',
    ebayItemId: '387420100005',
    title: 'Jordan 6',
    brand: 'Jordan',
    category: 'Jordan',
    price: 200.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 6,
    image: brandedJordan6,
    imageFit: 'cover',
    description:
      'The Jordan 6 features an iconic design crafted with premium materials for durability and style. Enhanced with comfortable cushioning, it delivers all-day support whether on the court or in everyday wear.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-7',
    sku: 'A1-J7-006',
    ebayItemId: '387420100006',
    title: 'Jordan 7',
    brand: 'Jordan',
    category: 'Jordan',
    price: 210.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 6,
    image: hdJordan7,
    imageFit: 'cover',
    description:
      'The Jordan 7 combines premium materials with an iconic design that stands the test of time. Engineered for a comfortable fit, this classic sneaker delivers both style and performance.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-7-reflector',
    sku: '628629M',
    ebayItemId: '387420100007',
    title: 'Jordan 7 Reflector',
    brand: 'Jordan',
    category: 'Jordan',
    price: 150.0,
    condition: 'Brand New · Verified Authentic',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11'],
    stock: 5,
    image: `${SHOPIFY_CDN}/nike_air_jordan_7_retro_reflections_of_a_champion_side.png?v=1796490887`,
    imageFit: 'contain',
    description:
      'The Jordan 7 Reflector features the iconic design of the Jordan 7 with reflective accents. Its comfortable fit makes it suitable for everyday wear, adding a reflective element to the classic silhouette.',
    featuredTag: 'Reflective',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-8',
    sku: 'A1-J8-008',
    ebayItemId: '387420100008',
    title: 'Jordan 8',
    brand: 'Jordan',
    category: 'Jordan',
    price: 225.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 5,
    image: hdJordan8,
    imageFit: 'cover',
    description:
      'The Jordan 8 showcases an iconic design that stands out both on and off the court. Crafted with premium materials, it offers durability and a sleek aesthetic with all-day comfort.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-12',
    sku: 'A1-J12-009',
    ebayItemId: '387420100009',
    title: 'Jordan 12',
    brand: 'Jordan',
    category: 'Jordan',
    price: 200.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 8,
    image: brandedJordan12,
    imageFit: 'cover',
    description:
      'The Jordan 12 features a bold design inspired by luxury and performance, offering premium materials and reliable support. Its durable construction and iconic style make it a standout choice for both athletes and sneaker enthusiasts.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-13',
    sku: 'A1-J13-010',
    ebayItemId: '387420100010',
    title: 'Jordan 13',
    brand: 'Jordan',
    category: 'Jordan',
    price: 210.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 7,
    image: hdJordan13,
    imageFit: 'cover',
    description:
      'The Jordan 13 features a sleek, aerodynamic design inspired by a panther’s agility, paired with premium materials for lasting comfort. Its unique holographic accents and cushioned sole make it a standout choice.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-jordan-14',
    sku: 'A1-J14-011',
    ebayItemId: '387420100011',
    title: 'Jordan 14',
    brand: 'Jordan',
    category: 'Jordan',
    price: 225.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 6,
    image: brandedJordan14,
    imageFit: 'cover',
    description:
      'The Jordan 14 features a sleek design inspired by speed and luxury, taking cues from high-performance sports cars. Constructed with premium leather, Zoom Air cushioning, and herringbone outsole traction.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-air-max-90',
    sku: 'A1-AM90-012',
    ebayItemId: '387420100012',
    title: 'Nike Air Max 90',
    brand: 'Nike',
    category: 'Nike',
    price: 130.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 14,
    image: hdAirmax90,
    imageFit: 'cover',
    description:
      'The Nike Air Max 90 combines comfortable cushioning with a timeless, stylish design. Featuring a durable synthetic and mesh construction, it is built to withstand daily wear while providing optimal support.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-air-max-95',
    sku: 'A1-AM95-013',
    ebayItemId: '387420100013',
    title: 'Nike Air Max 95',
    brand: 'Nike',
    category: 'Nike',
    price: 180.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 10,
    image: `${SHOPIFY_CDN}/nike-air-max-95.png?v=1793399233`,
    imageFit: 'contain',
    description:
      'The Nike Air Max 95 features a stylish design inspired by human anatomy, offering a distinctive and modern aesthetic. Equipped with Max Air cushioning for superior all-day comfort.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-air-max-97',
    sku: 'A1-AM97-014',
    ebayItemId: '387420100014',
    title: 'Nike Air Max 97',
    brand: 'Nike',
    category: 'Nike',
    price: 150.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 11,
    image: `${SHOPIFY_CDN}/Air_Max_97.jpg?v=1796456405`,
    imageFit: 'contain',
    description:
      'The Nike Air Max 97 features an iconic design inspired by flowing water and speed. Equipped with full-length Max Air cushioning, it delivers all-day comfort and support.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-air-max-plus',
    sku: 'A1-AMP-015',
    ebayItemId: '387420100015',
    title: 'Nike Air Max Plus',
    brand: 'Nike',
    category: 'Nike',
    price: 210.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 9,
    image: `${SHOPIFY_CDN}/Nike_Air_Max_Plus__28604133-050_29.jpg?v=1796456501`,
    imageFit: 'contain',
    description:
      'The Nike Air Max Plus combines comfortable Tuned Air cushioning with a sleek, stylish design. Featuring durable materials and a distinctive silhouette built for performance and everyday wear.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-air-max-vapormax',
    sku: 'A1-VM-016',
    ebayItemId: '387420100016',
    title: 'Nike Air Max Vapormax',
    brand: 'Nike',
    category: 'Nike',
    price: 220.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 8,
    image: hdVapormaxFlyknit,
    imageFit: 'cover',
    description:
      'The Nike Air Max Vapormax combines innovative design with maximum comfort. Featuring a lightweight Flyknit upper and responsive full-length Vapormax Air cushioning for optimal support and flexibility.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-vapormax-evo',
    sku: '499843X',
    ebayItemId: '387420100017',
    title: 'Nike Vapormax Evo',
    brand: 'Nike',
    category: 'Nike',
    price: 200.0,
    condition: 'Brand New · No Original Box',
    sizes: ['11'],
    stock: 2,
    image: `${SHOPIFY_CDN}/nikeevo.jpg?v=1796456795`,
    imageFit: 'contain',
    description:
      'Nike Vapormax Evo in US size 11. Sold without the original box; inspected and ships double-boxed in protective A1 Retail packaging.',
    featuredTag: 'Size 11 Only',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-vest',
    sku: '19g61mxe6kvrs',
    ebayItemId: '387420100018',
    title: 'Nike Utility Vest',
    brand: 'Nike',
    category: 'Outerwear',
    price: 47.07,
    condition: 'Brand New · With Tags',
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
    colors: [
      {
        name: 'Black',
        image: `${SHOPIFY_CDN}/ninjapod_media_5149585_661654_50_FRONT.jpg?v=1796703061`,
        price: 47.07,
      },
    ],
    stock: 24,
    image: `${SHOPIFY_CDN}/ninjapod_media_5149585_661654_50_FRONT.jpg?v=1796703061`,
    gallery: [
      `${SHOPIFY_CDN}/ninjapod_media_5149585_661654_50_FRONT.jpg?v=1796703061`,
      `${SHOPIFY_CDN}/ninjapod_media_5149586_661654_50_BACK.jpg?v=1796703061`,
    ],
    imageFit: 'contain',
    description:
      'Lightweight everyday Nike outerwear vest in matte black with front and back graphic finish. Available in sizes S through 3XL.',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-swoosh',
    sku: '19g61mwhx78gk',
    ebayItemId: '387420100019',
    title: 'Nike Swoosh Heavyweight Hoodie',
    brand: 'Nike',
    category: 'Apparel',
    price: 33.29,
    condition: 'Brand New · With Tags',
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
    colors: [
      {
        name: 'Black',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210373_610114_51_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Red',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210488_610114_52_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Natural',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210493_610114_20_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Military Green',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210484_610114_75_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Maroon',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210492_610114_66_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Lead Grey',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210496_610114_35_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Heavy Metal',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210486_610114_33_FRONT.jpg?v=1794752463`,
      },
      {
        name: 'Black / Black',
        image: `${SHOPIFY_CDN}/ninjapod_media_4210491_610114_04_FRONT.jpg?v=1794752463`,
      },
    ],
    stock: 48,
    image: `${SHOPIFY_CDN}/ninjapod_media_4210373_610114_51_FRONT.jpg?v=1794752463`,
    gallery: [
      `${SHOPIFY_CDN}/ninjapod_media_4210373_610114_51_FRONT.jpg?v=1794752463`,
      `${SHOPIFY_CDN}/ninjapod_media_4210374_610114_51_BACK.jpg?v=1794752463`,
      `${SHOPIFY_CDN}/ninjapod_media_4210488_610114_52_FRONT.jpg?v=1794752463`,
      `${SHOPIFY_CDN}/ninjapod_media_4210493_610114_20_FRONT.jpg?v=1794752463`,
      `${SHOPIFY_CDN}/ninjapod_media_4210484_610114_75_FRONT.jpg?v=1794752463`,
      `${SHOPIFY_CDN}/ninjapod_media_4210496_610114_35_FRONT.jpg?v=1794752463`,
    ],
    imageFit: 'contain',
    description:
      'Heavyweight Nike Swoosh streetwear top available in 8 colorways (Black, Red, Natural, Military Green, Maroon, Lead Grey, Heavy Metal, Black/Black) across sizes XS–3XL.',
    featuredTag: '8 Colors',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-nike-triblend',
    sku: '19g61muyvs83l',
    ebayItemId: '387420100020',
    title: 'NIKE Triblend Tee',
    brand: 'Nike',
    category: 'Apparel',
    price: 24.37,
    condition: 'Brand New · With Tags',
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
    colors: [
      {
        name: 'Solid Black Triblend',
        image: `${SHOPIFY_CDN}/ninjapod_media_2807695_535421_da_FRONT_a87e2a0e-43a4-49ea-acec-ac9f5e9b6b47.jpg?v=1791424766`,
      },
      {
        name: 'Solid White Triblend',
        image: `${SHOPIFY_CDN}/ninjapod_media_2807709_535421_00_FRONT_8c234a8c-daca-49d8-b157-4ad18317b6bf.jpg?v=1791424766`,
      },
      {
        name: 'Red Triblend',
        image: `${SHOPIFY_CDN}/ninjapod_media_2807999_535421_03_FRONT.jpg?v=1791424766`,
      },
      {
        name: 'Olive Triblend',
        image: `${SHOPIFY_CDN}/ninjapod_media_2808001_535421_bx_FRONT.jpg?v=1791424766`,
      },
      {
        name: 'Char-Black Triblend',
        image: `${SHOPIFY_CDN}/ninjapod_media_2808002_535421_ab_FRONT.jpg?v=1791424766`,
      },
    ],
    stock: 42,
    image: `${SHOPIFY_CDN}/ninjapod_media_2807695_535421_da_FRONT_a87e2a0e-43a4-49ea-acec-ac9f5e9b6b47.jpg?v=1791424766`,
    gallery: [
      `${SHOPIFY_CDN}/ninjapod_media_2807695_535421_da_FRONT_a87e2a0e-43a4-49ea-acec-ac9f5e9b6b47.jpg?v=1791424766`,
      `${SHOPIFY_CDN}/ninjapod_media_2807696_535421_da_BACK_32d8d7a9-2f34-4793-bc61-dde3380fa0b9.jpg?v=1791424766`,
      `${SHOPIFY_CDN}/ninjapod_media_2807709_535421_00_FRONT_8c234a8c-daca-49d8-b157-4ad18317b6bf.jpg?v=1791424766`,
      `${SHOPIFY_CDN}/ninjapod_media_2807999_535421_03_FRONT.jpg?v=1791424766`,
      `${SHOPIFY_CDN}/ninjapod_media_2808001_535421_bx_FRONT.jpg?v=1791424766`,
    ],
    imageFit: 'contain',
    description:
      'Ultra-soft NIKE triblend crewneck tee available in 5 colorways (Solid Black, Solid White, Red, Olive, and Char-Black Triblend) from XS through 4XL.',
    featuredTag: '5 Colors',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-wonder-bread',
    sku: '19g61mval5me3',
    ebayItemId: '387420100021',
    title: 'Wonder Bread Graphic Sweatshirt',
    brand: 'A1 Retail Apparel',
    category: 'Apparel',
    price: 21.49,
    condition: 'Brand New · With Tags',
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'],
    colors: [
      {
        name: 'Black',
        image: `${SHOPIFY_CDN}/ninjapod_media_3066294_548787_51_FRONT.jpg?v=1792145074`,
      },
      {
        name: 'White',
        image: `${SHOPIFY_CDN}/ninjapod_media_3066330_548787_00_FRONT.jpg?v=1792145074`,
      },
      {
        name: 'Royal',
        image: `${SHOPIFY_CDN}/ninjapod_media_3066333_548787_53_FRONT.jpg?v=1792145074`,
      },
      {
        name: 'Red',
        image: `${SHOPIFY_CDN}/ninjapod_media_3066334_548787_52_FRONT.jpg?v=1792145074`,
      },
      {
        name: 'Gold',
        image: `${SHOPIFY_CDN}/ninjapod_media_3066331_548787_56_FRONT.jpg?v=1792145074`,
      },
    ],
    stock: 38,
    image: `${SHOPIFY_CDN}/ninjapod_media_3066294_548787_51_FRONT.jpg?v=1792145074`,
    gallery: [
      `${SHOPIFY_CDN}/ninjapod_media_3066294_548787_51_FRONT.jpg?v=1792145074`,
      `${SHOPIFY_CDN}/ninjapod_media_3066295_548787_51_BACK.jpg?v=1792145074`,
      `${SHOPIFY_CDN}/ninjapod_media_3066330_548787_00_FRONT.jpg?v=1792145074`,
      `${SHOPIFY_CDN}/ninjapod_media_3066333_548787_53_FRONT.jpg?v=1792145074`,
      `${SHOPIFY_CDN}/ninjapod_media_3066334_548787_52_FRONT.jpg?v=1792145074`,
    ],
    imageFit: 'contain',
    description:
      'Heavyweight Wonder Bread graphic pullover top with front and back print options in 5 colorways (Black, White, Royal, Red, Gold) and extended sizing up to 5XL.',
    featuredTag: '5 Colors',
    channel: 'Shopify Export',
    source: 'curated',
  },
  {
    id: 'shopify-gucci-tee',
    sku: '19g61muy0w3qd',
    ebayItemId: '387420100022',
    title: 'Gucci Graphic Tee',
    brand: 'A1 Retail Apparel',
    category: 'Apparel',
    price: 14.83,
    condition: 'Brand New · With Tags',
    sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'],
    colors: [
      {
        name: 'White',
        image: `${SHOPIFY_CDN}/ninjapod_media_2782846_534248_3495_FRONT.jpg?v=1791433441`,
        price: 14.83,
      },
      {
        name: 'Gold Heather',
        image: `${SHOPIFY_CDN}/ninjapod_media_2811265_534248_dd01_FRONT.jpg?v=1791433442`,
        price: 17.32,
      },
      {
        name: 'Deep Turquoise Fleck',
        image: `${SHOPIFY_CDN}/ninjapod_media_2811266_534248_b920_FRONT.jpg?v=1791433441`,
        price: 17.32,
      },
    ],
    stock: 36,
    image: `${SHOPIFY_CDN}/ninjapod_media_2782846_534248_3495_FRONT.jpg?v=1791433441`,
    gallery: [
      `${SHOPIFY_CDN}/ninjapod_media_2782846_534248_3495_FRONT.jpg?v=1791433441`,
      `${SHOPIFY_CDN}/ninjapod_media_2782847_534248_3495_BACK.jpg?v=1791433441`,
      `${SHOPIFY_CDN}/ninjapod_media_2811265_534248_dd01_FRONT.jpg?v=1791433442`,
      `${SHOPIFY_CDN}/ninjapod_media_2811266_534248_b920_FRONT.jpg?v=1791433441`,
    ],
    imageFit: 'contain',
    description:
      'Classic cotton-blend graphic tee in White, Gold Heather, and Deep Turquoise Fleck with front and back print detail. Available from XS to 4XL.',
    featuredTag: '3 Colors',
    channel: 'Shopify Export',
    source: 'curated',
  },

  // =========================================================================
  // AMAZON STOREFRONT 2024 LEDGER RELEASES (13 Top-Selling & Verified Items)
  // =========================================================================
  {
    id: 'amz-aj11-concord',
    sku: 'A1-AMZ-J11C-24',
    ebayItemId: '387420200001',
    title: 'Air Jordan 11 Retro "Concord"',
    brand: 'Jordan',
    category: 'Jordan',
    price: 225.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12'],
    stock: 9,
    image: brandedAj11Concord,
    imageFit: 'cover',
    description:
      'A1 Retail Amazon Storefront #1 December & January 2024 top-selling release. Features crisp white ballistic mesh, high-cut glossy black patent leather mudguard, carbon fiber shank plate, and icy translucent outsole.',
    featuredTag: 'Top Seller',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-aj1-chicago',
    sku: 'A1-AMZ-J1CH-24',
    ebayItemId: '387420200002',
    title: 'Air Jordan 1 Retro High OG "Chicago"',
    brand: 'Jordan',
    category: 'Jordan',
    price: 245.0,
    compareAtPrice: 285.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 7,
    image: brandedAj1Chicago,
    imageFit: 'cover',
    description:
      'May 2024 Amazon Storefront top-selling sneaker release. Full-grain varsity red, white, and black leather OG high-top silhouette shipped double-boxed with authenticity verification.',
    featuredTag: 'Iconic OG',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-aj4-white-cement',
    sku: 'A1-AMZ-J4WC-24',
    ebayItemId: '387420200003',
    title: 'Air Jordan 4 Retro "White Cement"',
    brand: 'Jordan',
    category: 'Jordan',
    price: 215.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12'],
    stock: 6,
    image: brandedAj4WhiteCement,
    imageFit: 'cover',
    description:
      'February 2024 Amazon Storefront top release. Smooth optic white leather upper accented with speckled grey cement support wings, speckled midsole, and visible Air cushioning.',
    featuredTag: 'Verified Hit',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-dunk-panda',
    sku: 'A1-AMZ-DLP-24',
    ebayItemId: '387420200004',
    title: 'Nike Dunk Low "Panda"',
    brand: 'Nike',
    category: 'Nike',
    price: 148.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12', '13'],
    stock: 16,
    image: brandedDunkPanda,
    imageFit: 'cover',
    description:
      'April 2024 Amazon Storefront bestseller. Classic two-tone jet black and optic white pebbled leather low-top court silhouette with padded collar and rubber cupsole traction.',
    featuredTag: 'Best Seller',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-am90-infrared',
    sku: 'A1-AMZ-AM90I-24',
    ebayItemId: '387420200005',
    title: 'Nike Air Max 90 "Infrared"',
    brand: 'Nike',
    category: 'Nike',
    price: 140.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 11,
    image: brandedAm90Infrared,
    imageFit: 'cover',
    description:
      'March 2024 Amazon Storefront top release (Verified Order A1-2024-149210). Classic mesh, suede, and leather runner featuring signature Max Air heel cushioning and infrared accents.',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-vapormax-2023',
    sku: 'A1-AMZ-VM23-24',
    ebayItemId: '387420200006',
    title: 'Nike Air VaporMax 2023 Flyknit',
    brand: 'Nike',
    category: 'Nike',
    price: 210.0,
    condition: 'Brand New · Deadstock (OG Box)',
    sizes: ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12'],
    stock: 9,
    image: hdVapormaxFlyknit,
    imageFit: 'cover',
    description:
      'July 2024 Amazon Storefront bestseller. Breathable seamless Flyknit upper paired with a one-piece full-length Air unit for responsive lightweight energy return.',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-tnf-mcmurdo-parka',
    sku: 'A1-AMZ-TNFM-24',
    ebayItemId: '387420200007',
    title: 'The North Face McMurdo Down Parka',
    brand: 'The North Face',
    category: 'Outerwear',
    price: 349.0,
    condition: 'Brand New · With Tags',
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    stock: 12,
    image: amazonTnfMcmurdo,
    imageFit: 'cover',
    description:
      'November 2024 Amazon Storefront #1 release ($37,650 monthly volume). Waterproof, breathable DryVent 2L shell packed with 600-fill recycled down insulation and removable faux-fur hood trim.',
    featuredTag: 'Winter Essential',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-tnf-1996-nuptse',
    sku: 'A1-AMZ-TNFN-24',
    ebayItemId: '387420200008',
    title: 'The North Face 1996 Retro Nuptse Jacket',
    brand: 'The North Face',
    category: 'Outerwear',
    price: 330.0,
    condition: 'Brand New · With Tags',
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    stock: 14,
    image: amazonTnfNuptse,
    imageFit: 'cover',
    description:
      'October 2024 Amazon Storefront #1 release. Iconic boxy silhouette with oversized 700-fill goose down ripstop baffles, stowable hood, and durable water-repellent finish.',
    featuredTag: 'Best Seller',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-windrunner',
    sku: 'A1-AMZ-NWR-24',
    ebayItemId: '387420200009',
    title: 'Nike Windrunner Hooded Light Jacket',
    brand: 'Nike',
    category: 'Outerwear',
    price: 110.0,
    condition: 'Brand New · With Tags',
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    stock: 18,
    image: amazonNikeWindrunner,
    imageFit: 'cover',
    description:
      'September 2024 Amazon Storefront top release. Lightweight water-repellent woven jacket featuring the signature 26-degree chevron chest panel, mesh-lined hood, and zip hand pockets.',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-tech-fleece-charcoal',
    sku: 'A1-AMZ-NTFCH-24',
    ebayItemId: '387420200010',
    title: 'Nike Tech Fleece Full-Zip Suit — Charcoal',
    brand: 'Nike',
    category: 'Apparel',
    price: 245.0,
    condition: 'Brand New · Complete 2-Piece Set',
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    stock: 15,
    image: amazonTechFleeceCharcoal,
    imageFit: 'cover',
    description:
      'August 2024 Amazon Storefront top release. Complete matching heather charcoal Tech Fleece full-zip hoodie and tapered joggers with bonded pocket taping and smooth double-sided spacer warmth.',
    featuredTag: '2-Piece Set',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-nike-tech-fleece-black',
    sku: 'A1-AMZ-NTFBK-24',
    ebayItemId: '387420200011',
    title: 'Nike Tech Fleece Full-Zip Suit — Black',
    brand: 'Nike',
    category: 'Apparel',
    price: 245.0,
    condition: 'Brand New · Complete 2-Piece Set',
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    stock: 13,
    image: amazonTechFleeceBlack,
    imageFit: 'cover',
    description:
      'Verified 2024 Amazon Storefront bestseller (Order A1-2024-271893). Sleek jet-black Tech Fleece full-zip hoodie paired with matching tapered fleece joggers for lightweight tailored warmth.',
    featuredTag: '2-Piece Set',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-yankees-59fifty',
    sku: 'A1-AMZ-NYY-5950',
    ebayItemId: '387420200012',
    title: 'New York Yankees New Era 59FIFTY Cap',
    brand: 'New Era',
    category: 'Headwear',
    price: 49.99,
    condition: 'Brand New · Authentic On-Field',
    sizes: ['7', '7 1/8', '7 1/4', '7 3/8', '7 1/2', '7 5/8', '7 3/4'],
    stock: 22,
    image: amazonYankeesCap,
    imageFit: 'cover',
    description:
      'June 2024 Amazon Storefront #1 release. Official structured 6-panel navy fitted cap featuring raised crisp white interlocking NY front embroidery and classic flat visor.',
    featuredTag: 'Fitted 59FIFTY',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
  {
    id: 'amz-eagles-59fifty',
    sku: 'A1-AMZ-PHI-5950',
    ebayItemId: '387420200013',
    title: 'Philadelphia Eagles New Era 59FIFTY Fitted Cap',
    brand: 'New Era',
    category: 'Headwear',
    price: 49.99,
    condition: 'Brand New · Authentic On-Field',
    sizes: ['7', '7 1/8', '7 1/4', '7 3/8', '7 1/2', '7 5/8', '7 3/4'],
    stock: 19,
    image: amazonEaglesCap,
    imageFit: 'cover',
    description:
      'Verified June 2024 Amazon Storefront release (Order A1-2024-208415). Structured midnight green 59FIFTY fitted crown with high-density silver and white embroidered Eagles crest.',
    featuredTag: 'Fitted 59FIFTY',
    channel: 'Amazon Storefront',
    source: 'curated',
  },
];

function parseNumericPrice(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val * 100) / 100;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed * 100) / 100;
  }
  return 175.0;
}

function normalizeCategory(raw: unknown, title = ''): StoreCategory {
  const s = `${String(raw || '')} ${title}`.toLowerCase();
  if (s.includes('59fifty') || s.includes('cap') || s.includes('hat') || s.includes('beanie')) {
    return 'Headwear';
  }
  if (
    s.includes('parka') ||
    s.includes('jacket') ||
    s.includes('vest') ||
    s.includes('outerwear') ||
    s.includes('nuptse') ||
    s.includes('windrunner')
  ) {
    return 'Outerwear';
  }
  if (
    s.includes('clothing') ||
    s.includes('top') ||
    s.includes('tee') ||
    s.includes('shirt') ||
    s.includes('fleece') ||
    s.includes('hoodie') ||
    s.includes('gucci') ||
    s.includes('wonder bread') ||
    s.includes('swoosh')
  ) {
    return 'Apparel';
  }
  if (s.includes('jordan')) return 'Jordan';
  return 'Nike';
}

function parseSizes(raw: unknown): string[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parts = raw
      .split(/[,|/;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts;
  }
  return ['8.5', '9', '9.5', '10', '10.5', '11'];
}

function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (ch === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (current.trim()) lines.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) lines.push(current);
  if (lines.length < 2) return [];

  const splitRow = (row: string): string[] => {
    const out: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        if (quoted && row[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === ',' && !quoted) {
        out.push(cell.trim());
        cell = '';
      } else {
        cell += ch;
      }
    }
    out.push(cell.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase().trim());
  return lines.slice(1).map((line) => {
    const cells = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? '';
    });
    return obj;
  });
}

function parseShopifyCsvRecords(rows: Record<string, string>[]): StoreProduct[] {
  const grouped = new Map<string, Record<string, string>[]>();
  rows.forEach((r) => {
    const handle = (r['handle'] || '').trim();
    if (!handle) return;
    if (!grouped.has(handle)) grouped.set(handle, []);
    grouped.get(handle)!.push(r);
  });

  const out: StoreProduct[] = [];
  let idx = 0;
  grouped.forEach((groupRows, handle) => {
    const first = groupRows.find((r) => (r['title'] || '').trim()) || groupRows[0];
    const title = (first['title'] || '').trim();
    if (!title) return;

    const category = normalizeCategory(first['product category'] || first['type'] || '', title);
    const rawPrice = first['variant price'] || groupRows.find((r) => r['variant price'])?.['variant price'];
    const rawCompare = first['variant compare at price'];
    const price = parseNumericPrice(rawPrice);
    const compareAt = rawCompare ? parseNumericPrice(rawCompare) : undefined;

    const gallerySet = new Set<string>();
    const colorMap = new Map<string, ProductColorOption>();
    const sizeSet = new Set<string>();

    groupRows.forEach((r) => {
      const imgSrc = (r['image src'] || '').trim();
      const varImg = (r['variant image'] || '').trim();
      if (/^https?:\/\//i.test(imgSrc)) gallerySet.add(imgSrc);
      if (/^https?:\/\//i.test(varImg)) gallerySet.add(varImg);

      const opt1 = (r['option1 value'] || '').trim();
      const opt2 = (r['option2 value'] || '').trim();
      if (opt1 && opt1.toLowerCase() !== 'default title') {
        if (opt2) {
          sizeSet.add(opt2);
          if (!colorMap.has(opt1)) {
            colorMap.set(opt1, {
              name: opt1,
              image: /^https?:\/\//i.test(varImg)
                ? varImg
                : /^https?:\/\//i.test(imgSrc)
                ? imgSrc
                : FALLBACK_STUDIO_IMAGES[idx % FALLBACK_STUDIO_IMAGES.length],
              price: r['variant price'] ? parseNumericPrice(r['variant price']) : undefined,
            });
          }
        } else {
          sizeSet.add(opt1);
        }
      }
    });

    const gallery = Array.from(gallerySet);
    const primaryImage = gallery[0] || FALLBACK_STUDIO_IMAGES[idx % FALLBACK_STUDIO_IMAGES.length];
    const colors = Array.from(colorMap.values());
    const sizes =
      sizeSet.size > 0
        ? Array.from(sizeSet)
        : category === 'Apparel' || category === 'Outerwear'
        ? ['S', 'M', 'L', 'XL']
        : ['8.5', '9', '9.5', '10', '10.5', '11'];

    const sku = (first['variant sku'] || '').trim() || `SHP-${handle.toUpperCase().slice(0, 10)}`;
    const bodyHtml = (first['body (html)'] || '').replace(/<[^>]+>/g, '').trim();

    out.push({
      id: `shopify-import-${handle}-${idx}`,
      sku,
      ebayItemId: `387429${String(100000 + idx)}`,
      title,
      brand:
        title.toLowerCase().includes('jordan')
          ? 'Jordan'
          : title.toLowerCase().includes('nike')
          ? 'Nike'
          : (first['vendor'] || 'A1 Retail Store').replace(/^My Store$/i, 'A1 Retail Store'),
      category,
      price,
      compareAtPrice: compareAt && compareAt > price ? compareAt : undefined,
      condition: 'Brand New · Verified Authentic',
      sizes,
      colors: colors.length > 0 ? colors : undefined,
      stock: 12,
      image: primaryImage,
      gallery: gallery.length > 1 ? gallery : undefined,
      imageFit: 'contain',
      description:
        bodyHtml ||
        `Imported from A1 Retail Shopify product export (${handle}). Verified authentic and ready to ship from Seattle, WA.`,
      featuredTag: colors.length > 1 ? `${colors.length} Colors` : 'Imported',
      channel: 'Shopify Export',
      source: 'ebay-sync',
    });
    idx++;
  });

  return out;
}

function pickField(rec: Record<string, unknown>, keys: string[]): unknown {
  const lowerMap = new Map<string, unknown>();
  Object.entries(rec).forEach(([k, v]) => lowerMap.set(k.toLowerCase().trim(), v));
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase());
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val;
    }
  }
  return undefined;
}

function normalizeRecordToProduct(rec: Record<string, unknown>, index: number): StoreProduct | null {
  const titleRaw = pickField(rec, [
    'title',
    'name',
    'product_name',
    'productName',
    'itemTitle',
    'listing_title',
    'product',
  ]);
  const title = typeof titleRaw === 'string' ? titleRaw.trim() : '';
  if (!title) return null;

  const priceRaw = pickField(rec, [
    'price',
    'variant price',
    'currentPrice',
    'buyItNowPrice',
    'salePrice',
    'sale total (usd)',
    'amount',
    'retail_price',
    'startprice',
  ]);
  const compareRaw = pickField(rec, [
    'compareAtPrice',
    'variant compare at price',
    'originalPrice',
    'msrp',
    'retailPrice',
  ]);
  const imageRaw = pickField(rec, [
    'image',
    'image src',
    'variant image',
    'imageUrl',
    'image_url',
    'galleryURL',
    'pictureURL',
    'thumbnail',
    'photo',
    'img',
  ]);
  const imagesArr = pickField(rec, ['images', 'imageUrls', 'photos']);

  let resolvedImage = FALLBACK_STUDIO_IMAGES[index % FALLBACK_STUDIO_IMAGES.length];
  let imageFit: 'cover' | 'contain' = 'cover';
  if (typeof imageRaw === 'string' && /^https?:\/\//i.test(imageRaw.trim())) {
    resolvedImage = imageRaw.trim();
    imageFit = 'contain';
  } else if (Array.isArray(imagesArr) && typeof imagesArr[0] === 'string' && /^https?:\/\//i.test(imagesArr[0])) {
    resolvedImage = imagesArr[0];
    imageFit = 'contain';
  }

  const skuRaw = pickField(rec, ['sku', 'variant sku', 'customLabel', 'itemSku', 'styleCode', 'code']);
  const ebayIdRaw = pickField(rec, ['ebayItemId', 'itemId', 'ebay_id', 'listingId', 'id']);
  const brandRaw = pickField(rec, ['brand', 'manufacturer', 'vendor', 'label']);
  const categoryRaw = pickField(rec, ['category', 'product category', 'categoryName', 'type', 'silhouette']);
  const conditionRaw = pickField(rec, ['condition', 'conditionDisplayName', 'itemCondition']);
  const sizesRaw = pickField(rec, ['sizes', 'size', 'usSize', 'us_size', 'availableSizes']);
  const stockRaw = pickField(rec, ['stock', 'quantity', 'qty', 'available', 'inventory']);
  const descRaw = pickField(rec, ['description', 'body (html)', 'summary', 'details', 'subtitle']);
  const urlRaw = pickField(rec, ['ebayUrl', 'listingUrl', 'viewItemURL', 'url', 'link']);

  const parsedStock = Number(stockRaw);
  const comparePrice = compareRaw ? parseNumericPrice(compareRaw) : undefined;
  const price = parseNumericPrice(priceRaw);

  return {
    id: `ebay-${String(ebayIdRaw || skuRaw || index + 1).replace(/[^a-zA-Z0-9_-]/g, '')}-${index}`,
    sku: String(skuRaw || `EBAY-A1-${String(index + 1).padStart(3, '0')}`),
    ebayItemId: String(ebayIdRaw || `3874193${String(10000 + index)}`),
    title,
    brand: String(brandRaw || 'A1 Retail Store'),
    category: normalizeCategory(categoryRaw, title),
    price,
    compareAtPrice: comparePrice && comparePrice > price ? comparePrice : undefined,
    condition: String(conditionRaw || 'Brand New · Verified Authentic'),
    sizes: parseSizes(sizesRaw),
    stock: Number.isFinite(parsedStock) && parsedStock > 0 ? Math.floor(parsedStock) : 8,
    image: resolvedImage,
    imageFit,
    description: String(
      descRaw ||
        `Authenticated product listing synced directly into A1 Retail Sneaker Company's online store.`
    ).replace(/<[^>]+>/g, ''),
    ebayUrl: typeof urlRaw === 'string' && /^https?:\/\//i.test(urlRaw.trim()) ? urlRaw.trim() : undefined,
    featuredTag: 'Synced',
    channel: 'eBay Sync',
    source: 'ebay-sync',
  };
}

/**
 * Parses JSON arrays, wrapped JSON objects, Shopify multi-variant CSVs, generic CSV text,
 * or embedded JSON-LD Product schemas into normalized StoreProduct items.
 */
export function parseEbayExportPayload(input: unknown): StoreProduct[] {
  let rawRecords: Record<string, unknown>[] = [];

  if (Array.isArray(input)) {
    rawRecords = input.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object');
  } else if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    const candidate =
      obj.products ?? obj.items ?? obj.listings ?? obj.data ?? obj.catalog ?? obj.inventory;
    if (Array.isArray(candidate)) {
      rawRecords = candidate.filter(
        (r): r is Record<string, unknown> => !!r && typeof r === 'object'
      );
    }
  } else if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        return parseEbayExportPayload(JSON.parse(trimmed));
      } catch {
        // Fall through to CSV / HTML checks
      }
    }

    if (trimmed.startsWith('<')) {
      const preMatch = trimmed.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
      if (preMatch?.[1]) {
        try {
          return parseEbayExportPayload(JSON.parse(preMatch[1]));
        } catch {
          // ignore
        }
      }
      const scriptMatches = Array.from(
        trimmed.matchAll(/<script[^>]*type=["']application\/(?:ld\+)?json["'][^>]*>([\s\S]*?)<\/script>/gi)
      );
      for (const m of scriptMatches) {
        try {
          const parsed = JSON.parse(m[1]);
          const found = parseEbayExportPayload(parsed);
          if (found.length > 0) return found;
        } catch {
          // continue
        }
      }
      return [];
    }

    const csvRows = parseCsvRows(trimmed);
    if (csvRows.length > 0 && 'handle' in csvRows[0] && 'variant price' in csvRows[0]) {
      return parseShopifyCsvRecords(csvRows);
    }
    rawRecords = csvRows;
  }

  return rawRecords
    .map((rec, idx) => normalizeRecordToProduct(rec, idx))
    .filter((p): p is StoreProduct => p !== null);
}

export function loadStoredCatalog(): {
  products: StoreProduct[];
  syncMeta: StoreSyncMeta | null;
} {
  try {
    const raw = window.localStorage.getItem(STORE_CATALOG_STORAGE_KEY);
    const metaRaw = window.localStorage.getItem(STORE_SYNC_META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return {
          products: parsed as StoreProduct[],
          syncMeta: metaRaw ? (JSON.parse(metaRaw) as StoreSyncMeta) : null,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { products: INITIAL_STORE_PRODUCTS, syncMeta: null };
}

export function saveStoredCatalog(products: StoreProduct[], meta: StoreSyncMeta): void {
  try {
    window.localStorage.setItem(STORE_CATALOG_STORAGE_KEY, JSON.stringify(products));
    window.localStorage.setItem(STORE_SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function resetStoredCatalog(): void {
  try {
    window.localStorage.removeItem(STORE_CATALOG_STORAGE_KEY);
    window.localStorage.removeItem(STORE_SYNC_META_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
