import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_EBAY_EXPORT_URL,
  FALLBACK_STUDIO_IMAGES,
  INITIAL_STORE_PRODUCTS,
  StoreCategory,
  StoreProduct,
  StoreSyncMeta,
  loadStoredCatalog,
  parseEbayExportPayload,
  resetStoredCatalog,
  saveStoredCatalog,
} from '../data/storeProducts';
import { A1BrandLogo } from './A1BrandLogo';

interface CartItem {
  key: string;
  product: StoreProduct;
  size: string;
  color?: string;
  unitPrice: number;
  image: string;
  quantity: number;
}

interface OrderConfirmation {
  orderNumber: string;
  customerName: string;
  email: string;
  shippingAddress: string;
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
  placedAt: string;
}

interface OnlineStoreTabProps {
  standaloneMode?: boolean;
  onBackToSignOn?: () => void;
  onOpenSignOn?: () => void;
}

const CATEGORIES: Array<'All' | StoreCategory> = [
  'All',
  'Jordan',
  'Nike',
  'Apparel',
  'Outerwear',
  'Headwear',
];

const FREE_SHIPPING_THRESHOLD = 250;
const STANDARD_SHIPPING_FEE = 15;
const CART_STORAGE_KEY = 'a1_retail_store_cart_v2';

function fmtPrice(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getSizeHeading(category: StoreCategory): string {
  if (category === 'Headwear') return 'Select Fitted Size';
  if (category === 'Apparel' || category === 'Outerwear') return 'Select Size';
  return 'Select US Size';
}

function getSizeSummaryPrefix(category: StoreCategory): string {
  if (category === 'Headwear') return 'Fitted';
  if (category === 'Apparel' || category === 'Outerwear') return 'Sizes';
  return 'US Sizes';
}

export const OnlineStoreTab: React.FC<OnlineStoreTabProps> = ({
  standaloneMode = false,
  onBackToSignOn,
  onOpenSignOn,
}) => {
  const initialState = useMemo(() => loadStoredCatalog(), []);
  const [products, setProducts] = useState<StoreProduct[]>(initialState.products);
  const [syncMeta, setSyncMeta] = useState<StoreSyncMeta | null>(initialState.syncMeta);

  // Catalog filters
  const [activeCategory, setActiveCategory] = useState<'All' | StoreCategory>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | StoreProduct['channel']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  // Product detail modal
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [activeGalleryImage, setActiveGalleryImage] = useState<string>('');

  // Shopping bag & checkout
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed as CartItem[];
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Checkout form
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingStreet, setShippingStreet] = useState('');
  const [shippingCityZip, setShippingCityZip] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderConfirmation | null>(null);

  // Store Sync / Import Modal
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [exportUrl, setExportUrl] = useState<string>(
    initialState.syncMeta?.sourceUrl || DEFAULT_EBAY_EXPORT_URL
  );
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [manualPayload, setManualPayload] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const productPhotoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (channelFilter !== 'all' && p.channel !== channelFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.ebayItemId.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.channel.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, activeCategory, channelFilter, searchQuery, sortBy]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100
      ) / 100,
    [cart]
  );

  const qualifiesFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0;
  const shippingFee = subtotal === 0 ? 0 : qualifiesFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
  const orderTotal = Math.round((subtotal + shippingFee) * 100) / 100;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  const openProductModal = (product: StoreProduct) => {
    setSelectedProduct(product);
    setSelectedSize(product.sizes[0] || '10');
    const firstColor = product.colors?.[0];
    setSelectedColor(firstColor?.name || '');
    setActiveGalleryImage(firstColor?.image || product.image);
  };

  const activeProductPrice = useMemo(() => {
    if (!selectedProduct) return 0;
    const matchedColor = selectedProduct.colors?.find((c) => c.name === selectedColor);
    return matchedColor?.price ?? selectedProduct.price;
  }, [selectedProduct, selectedColor]);

  const addToCart = (
    product: StoreProduct,
    size: string,
    options?: { color?: string; unitPrice?: number; image?: string; openDrawer?: boolean }
  ) => {
    const resolvedSize = size || product.sizes[0] || '10';
    const resolvedColor = options?.color ?? product.colors?.[0]?.name;
    const resolvedPrice = options?.unitPrice ?? product.price;
    const resolvedImage = options?.image ?? product.image;
    const key = `${product.id}__${resolvedSize}__${resolvedColor || 'default'}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: Math.min(i.quantity + 1, product.stock) } : i
        );
      }
      return [
        ...prev,
        {
          key,
          product,
          size: resolvedSize,
          color: resolvedColor,
          unitPrice: resolvedPrice,
          image: resolvedImage,
          quantity: 1,
        },
      ];
    });
    setCheckoutStep('bag');
    const variantDesc = resolvedColor ? `${resolvedColor}, ${resolvedSize}` : resolvedSize;
    setToastMessage(`Added ${product.title} (${variantDesc}) to bag`);
    if (options?.openDrawer) {
      setBagOpen(true);
    }
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(nextQty, Math.max(item.product.stock, 1)) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerEmail.trim() || !shippingStreet.trim() || !shippingCityZip.trim()) {
      setCheckoutError('Please complete your name, email, and shipping address.');
      return;
    }
    setCheckoutError(null);
    const randomCode = String(Math.floor(1000 + Math.random() * 9000));
    const confirmation: OrderConfirmation = {
      orderNumber: `A1-2026-${randomCode}`,
      customerName: customerName.trim(),
      email: customerEmail.trim(),
      shippingAddress: `${shippingStreet.trim()}, ${shippingCityZip.trim()}`,
      items: cart,
      subtotal,
      shipping: shippingFee,
      total: orderTotal,
      placedAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    };
    setConfirmedOrder(confirmation);
    setCart([]);
    setCheckoutStep('confirmed');
  };

  const applySyncedProducts = (
    parsedProducts: StoreProduct[],
    sourceUrl: string,
    mode: StoreSyncMeta['mode']
  ) => {
    const meta: StoreSyncMeta = {
      sourceUrl,
      lastSyncedAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
      itemCount: parsedProducts.length,
      mode,
    };
    setProducts(parsedProducts);
    setSyncMeta(meta);
    saveStoredCatalog(parsedProducts, meta);
    setActiveCategory('All');
    setChannelFilter('all');
    setSyncError(null);
    setSyncSuccess(
      `Imported ${parsedProducts.length} product${parsedProducts.length === 1 ? '' : 's'} into the A1 Retail Online Store.`
    );
  };

  const handleSyncFromUrl = async () => {
    const target = exportUrl.trim() || DEFAULT_EBAY_EXPORT_URL;
    setSyncLoading(true);
    setSyncError(null);
    setSyncSuccess(null);

    try {
      try {
        const directRes = await fetch(target, { credentials: 'include' });
        if (directRes.ok) {
          const text = await directRes.text();
          const parsedDirect = parseEbayExportPayload(text);
          if (parsedDirect.length > 0) {
            applySyncedProducts(parsedDirect, target, 'live-url');
            setSyncLoading(false);
            return;
          }
        }
      } catch {
        // Fall through to server proxy
      }

      const proxyRes = await fetch(`/api/store/ebay-sync?url=${encodeURIComponent(target)}`);
      const data = (await proxyRes.json()) as {
        ok?: boolean;
        status?: number;
        payload?: unknown;
        error?: string;
      };

      if (data.ok && data.payload !== undefined) {
        const parsed = parseEbayExportPayload(data.payload);
        if (parsed.length > 0) {
          applySyncedProducts(parsed, target, 'live-url');
          setSyncLoading(false);
          return;
        }
        setSyncError(
          'Connected to the export URL, but no product rows were detected. Upload a Shopify/eBay CSV or paste JSON below.'
        );
      } else {
        setSyncError(
          data.error ||
            'The remote export preview requires browser sign-in or is offline. You can upload any Shopify or eBay CSV/JSON export below.'
        );
      }
    } catch {
      setSyncError(
        'Could not reach the remote export endpoint. You can paste or upload a CSV/JSON export file below.'
      );
    } finally {
      setSyncLoading(false);
    }
  };

  const handleImportManualText = () => {
    setSyncError(null);
    setSyncSuccess(null);
    const parsed = parseEbayExportPayload(manualPayload);
    if (parsed.length === 0) {
      setSyncError(
        'No valid product rows found. Paste a JSON array or Shopify/eBay CSV with Title and Price columns.'
      );
      return;
    }
    applySyncedProducts(parsed, exportUrl.trim() || DEFAULT_EBAY_EXPORT_URL, 'manual-import');
    setManualPayload('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSyncError(null);
    setSyncSuccess(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseEbayExportPayload(content);
      if (parsed.length === 0) {
        setSyncError('The selected file did not contain recognizable JSON or CSV product listings.');
        return;
      }
      applySyncedProducts(parsed, file.name, 'manual-import');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetCatalog = () => {
    resetStoredCatalog();
    setProducts(INITIAL_STORE_PRODUCTS);
    setSyncMeta(null);
    setActiveCategory('All');
    setChannelFilter('all');
    setSyncError(null);
    setSyncSuccess(
      `Restored the complete ${INITIAL_STORE_PRODUCTS.length}-product A1 Retail catalog (Shopify Export + Amazon Storefront).`
    );
  };

  const handleCustomProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProduct) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const updatedProducts = products.map((p) => {
        if (p.id !== selectedProduct.id) return p;
        const nextGallery = [dataUrl, ...(p.gallery ?? [p.image]).filter((u) => u !== dataUrl)];
        return {
          ...p,
          image: dataUrl,
          gallery: nextGallery,
          imageFit: 'cover' as const,
        };
      });
      const updatedSelected = updatedProducts.find((p) => p.id === selectedProduct.id) || null;
      setProducts(updatedProducts);
      setSelectedProduct(updatedSelected);
      setActiveGalleryImage(dataUrl);
      const nextMeta: StoreSyncMeta = syncMeta ?? {
        sourceUrl: 'Custom HD Upload',
        lastSyncedAt: new Date().toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }),
        itemCount: updatedProducts.length,
        mode: 'manual-import',
      };
      saveStoredCatalog(updatedProducts, nextMeta);
      setToastMessage(`Updated high-res photo for ${selectedProduct.title}`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const storeContent = (
    <div className="space-y-8">
      {/* Editorial Storefront Hero Banner */}
      <section className="rounded-2xl bg-[#0E0E10] text-white border border-[#222226] overflow-hidden">
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F87171]">
              <span>A1 Retail Sneaker Company · Online Store</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="text-white/75">Shopify · Amazon · eBay Catalog</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-[-0.03em] leading-[1.06] text-white">
              Verified Sneakers, Outerwear &amp; Streetwear
            </h1>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              Shop the full A1 Retail catalog — Jordan retros, Nike Air Max &amp; VaporMax, The North Face winter outerwear, Nike Tech Fleece sets, New Era 59FIFTY caps, and graphic apparel. Every order is inspected in Seattle and ships free over $250.
            </p>
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#4ADE80]" />
                <span>100% Authenticity Guaranteed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-white/80" />
                <span>Free Express Over $250</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-4 h-4 text-white/80" />
                <span className="font-mono tabular-nums">{products.length} Active Products</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSyncError(null);
                setSyncSuccess(null);
                setSyncModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync / Import Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCheckoutStep('bag');
                setBagOpen(true);
              }}
              className="px-4 py-2.5 rounded-lg bg-[#E11D2E] hover:bg-[#C81827] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Subtle Catalog Provenance Strip */}
        <div className="px-6 sm:px-8 lg:px-10 py-2.5 bg-white/[0.04] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
          <div className="truncate">
            {syncMeta ? (
              <span>
                Imported {syncMeta.itemCount} items ({syncMeta.mode === 'live-url' ? 'Live URL' : 'CSV / JSON'}) · {syncMeta.lastSyncedAt}
              </span>
            ) : (
              <span>
                Loaded Catalog: 22 Shopify Store Export listings + 13 Amazon 2024 Storefront Top Releases
              </span>
            )}
          </div>
          <a
            href={exportUrl || DEFAULT_EBAY_EXPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-white/85 hover:text-white hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open eBay Export Feed</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      {/* Catalog Controls: Category Tabs + Channel Filter + Search + Sort */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#E4E4E7]">
        <div
          role="tablist"
          aria-label="Product categories"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            const count =
              cat === 'All'
                ? products.length
                : products.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-2 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#0E0E10] text-white font-semibold'
                    : 'bg-white text-[#52525B] border border-[#E4E4E7] hover:border-[#A1A1AA] hover:text-[#111111] font-medium'
                }`}
              >
                <span>{cat}</span>
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    active ? 'text-white/75' : 'text-[#71717A]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Jordan, Nike, parka, SKU..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E4E4E7] rounded-md text-[#111111] placeholder:text-[#71717A] focus:outline-none focus:border-[#0E0E10]"
            />
          </div>

          <select
            aria-label="Filter by storefront channel"
            value={channelFilter}
            onChange={(e) =>
              setChannelFilter(e.target.value as 'all' | StoreProduct['channel'])
            }
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E4E4E7] rounded-md text-[#111111] focus:outline-none focus:border-[#0E0E10] cursor-pointer"
          >
            <option value="all">All Channels ({products.length})</option>
            <option value="Shopify Export">Shopify Export</option>
            <option value="Amazon Storefront">Amazon Storefront</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc')}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E4E4E7] rounded-md text-[#111111] focus:outline-none focus:border-[#0E0E10] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </section>

      {/* Uniform 3-Column Storefront Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#E4E4E7] rounded-xl p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111111]">
            No products match your current filter.
          </p>
          <p className="text-xs text-[#52525B]">
            Try clearing your search or switching back to All categories and channels.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('All');
              setChannelFilter('all');
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0E0E10] rounded-md cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <section
          aria-label="A1 Retail product catalog"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredProducts.map((product, idx) => {
            const isContain = product.imageFit === 'contain';
            return (
              <article
                key={product.id}
                className="group bg-white border border-[#E4E4E7] hover:border-[#A1A1AA] rounded-xl overflow-hidden flex flex-col justify-between transition-all"
              >
                <div>
                  {/* Identical 4:3 Studio Product Frame (zero clipping for cutouts & full-bleed for studio shots) */}
                  <button
                    type="button"
                    onClick={() => openProductModal(product)}
                    className={`block w-full aspect-[4/3] overflow-hidden relative cursor-pointer focus:outline-none border-b border-[#F1F1F3] ${
                      isContain ? 'bg-white p-3' : 'bg-[#F4F4F2]'
                    }`}
                  >
                    <img
                      src={product.image}
                      alt={product.title}
                      loading="lazy"
                      onError={(e) => {
                        const fallback = FALLBACK_STUDIO_IMAGES[idx % FALLBACK_STUDIO_IMAGES.length];
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                      className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.03] ${
                        isContain ? 'object-contain object-center' : 'object-cover object-center'
                      }`}
                    />
                    {product.featuredTag && (
                      <span className="absolute top-3 left-3 text-[11px] font-semibold text-[#111111] bg-[#F4F4F2]/95 border border-black/[0.06] px-2.5 py-1 rounded">
                        {product.featuredTag}
                      </span>
                    )}
                  </button>

                  {/* Crisp Product Card Info */}
                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.08em] text-[#71717A] font-medium">
                      <span className="truncate">{product.brand}</span>
                      <span className="shrink-0">{product.channel}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openProductModal(product)}
                      className="text-left block w-full cursor-pointer focus:outline-none"
                    >
                      <h2 className="text-[15px] font-semibold text-[#111111] leading-snug group-hover:text-[#E11D2E] transition-colors line-clamp-2">
                        {product.title}
                      </h2>
                    </button>

                    <div className="flex items-baseline gap-2.5 pt-0.5">
                      <span className="text-base font-bold font-mono text-[#111111] tabular-nums">
                        {fmtPrice(product.price)}
                      </span>
                      {product.compareAtPrice && product.compareAtPrice > product.price && (
                        <span className="text-xs font-mono text-[#71717A] line-through tabular-nums">
                          {fmtPrice(product.compareAtPrice)}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[#52525B] flex items-center justify-between gap-2 pt-1">
                      <span className="truncate">
                        {getSizeSummaryPrefix(product.category)}:{' '}
                        {product.sizes.slice(0, 5).join(', ')}
                        {product.sizes.length > 5 ? '+' : ''}
                      </span>
                      {product.colors && product.colors.length > 1 ? (
                        <span className="text-[11px] font-medium text-[#111111] shrink-0">
                          {product.colors.length} colors
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-[#71717A] shrink-0 tabular-nums">
                          {product.sku}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openProductModal(product)}
                    className="flex-1 py-2.5 px-3 text-xs font-semibold text-[#111111] bg-[#F6F6F7] hover:bg-[#EAEAEF] border border-[#E4E4E7] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {product.colors && product.colors.length > 1 ? 'Options' : 'Select Size'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addToCart(product, product.sizes[0] || '10', {
                        color: product.colors?.[0]?.name,
                        unitPrice: product.colors?.[0]?.price ?? product.price,
                        image: product.colors?.[0]?.image ?? product.image,
                      })
                    }
                    className="flex-1 py-2.5 px-3 text-xs font-semibold text-white bg-[#0E0E10] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Add to Bag
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Subtle Add-to-Bag Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-[#0E0E10] text-white px-4 py-3 rounded-lg shadow-xl border border-white/15 flex items-center gap-3 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span className="max-w-xs truncate">{toastMessage}</span>
          <button
            type="button"
            onClick={() => {
              setCheckoutStep('bag');
              setBagOpen(true);
              setToastMessage(null);
            }}
            className="text-[#F87171] hover:underline font-semibold whitespace-nowrap cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}

      {/* Product Detail Modal (PDP) with Interactive Color & Gallery Preview */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setSelectedProduct(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdp-title"
            className="relative z-10 w-full max-w-4xl bg-white rounded-2xl border border-[#E4E4E7] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#E4E4E7] flex items-center justify-between gap-4">
              <div className="text-xs font-medium text-[#52525B] truncate">
                {selectedProduct.brand} · {selectedProduct.channel} · SKU{' '}
                <span className="font-mono">{selectedProduct.sku}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => productPhotoInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-md bg-[#F6F6F7] hover:bg-[#EAEAEF] border border-[#E4E4E7] text-[11px] font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Upload HD Photo</span>
                </button>
                <input
                  ref={productPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCustomProductImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="p-1.5 text-[#52525B] hover:text-[#111111] rounded-md cursor-pointer"
                  aria-label="Close product details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto grid grid-cols-1 md:grid-cols-12">
              {/* Left Gallery & Authenticity Metadata */}
              <div className="md:col-span-7 bg-[#F4F4F2] p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div
                    className={`aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E4E4E7] ${
                      selectedProduct.imageFit === 'contain' ? 'bg-white p-4' : 'bg-[#F4F4F2]'
                    }`}
                  >
                    <img
                      src={activeGalleryImage || selectedProduct.image}
                      alt={selectedProduct.title}
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_STUDIO_IMAGES[0]) {
                          e.currentTarget.src = FALLBACK_STUDIO_IMAGES[0];
                        }
                      }}
                      className={`w-full h-full ${
                        selectedProduct.imageFit === 'contain'
                          ? 'object-contain object-center'
                          : 'object-cover object-center'
                      }`}
                    />
                  </div>

                  {/* Interactive Multi-Angle / Colorway Thumbnails */}
                  {selectedProduct.gallery && selectedProduct.gallery.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {selectedProduct.gallery.map((thumbUrl, tIdx) => {
                        const isSelectedThumb =
                          (activeGalleryImage || selectedProduct.image) === thumbUrl;
                        return (
                          <button
                            key={thumbUrl}
                            type="button"
                            onClick={() => setActiveGalleryImage(thumbUrl)}
                            className={`w-16 h-14 rounded-lg bg-white p-1 border-2 shrink-0 overflow-hidden cursor-pointer transition-colors ${
                              isSelectedThumb
                                ? 'border-[#0E0E10]'
                                : 'border-[#E4E4E7] hover:border-[#A1A1AA]'
                            }`}
                            aria-label={`View image ${tIdx + 1}`}
                          >
                            <img
                              src={thumbUrl}
                              alt={`${selectedProduct.title} view ${tIdx + 1}`}
                              className="w-full h-full object-contain"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white rounded-lg p-3 border border-[#E4E4E7]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Storefront Source
                    </div>
                    <div className="font-semibold text-[#111111] mt-0.5 truncate">
                      {selectedProduct.channel}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-[#E4E4E7]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      Condition
                    </div>
                    <div className="font-semibold text-[#111111] mt-0.5 truncate">
                      {selectedProduct.condition}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Contiguous Purchase Module */}
              <div className="md:col-span-5 p-6 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                      {selectedProduct.brand} · {selectedProduct.category}
                    </div>
                    <h2
                      id="pdp-title"
                      className="text-xl font-bold text-[#111111] leading-snug"
                    >
                      {selectedProduct.title}
                    </h2>
                    <div className="flex items-baseline gap-2.5 pt-1">
                      <span className="text-2xl font-bold font-mono text-[#111111] tabular-nums">
                        {fmtPrice(activeProductPrice)}
                      </span>
                      {selectedProduct.compareAtPrice &&
                        selectedProduct.compareAtPrice > activeProductPrice && (
                          <span className="text-sm font-mono text-[#71717A] line-through tabular-nums">
                            {fmtPrice(selectedProduct.compareAtPrice)}
                          </span>
                        )}
                    </div>
                  </div>

                  <p className="text-xs text-[#52525B] leading-relaxed">
                    {selectedProduct.description}
                  </p>

                  {/* Interactive Color Selector when product has multiple colors */}
                  {selectedProduct.colors && selectedProduct.colors.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#111111]">Color</span>
                        <span className="text-[#52525B] font-medium">{selectedColor}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedProduct.colors.map((colorOpt) => {
                          const active = selectedColor === colorOpt.name;
                          return (
                            <button
                              key={colorOpt.name}
                              type="button"
                              onClick={() => {
                                setSelectedColor(colorOpt.name);
                                setActiveGalleryImage(colorOpt.image);
                              }}
                              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#0E0E10] text-white border-[#0E0E10]'
                                  : 'bg-white text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                              }`}
                            >
                              {colorOpt.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Interactive Size Selector */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#111111]">
                        {getSizeHeading(selectedProduct.category)}
                      </span>
                      <span className="text-[#16A34A] font-medium">
                        {selectedProduct.stock} in stock
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {selectedProduct.sizes.map((size) => {
                        const active = selectedSize === size;
                        return (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setSelectedSize(size)}
                            className={`py-2 text-xs font-mono font-semibold rounded-md border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0E0E10] text-white border-[#0E0E10]'
                                : 'bg-white text-[#111111] border-[#D4D4D8] hover:border-[#111111]'
                            }`}
                          >
                            {size}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-[#E4E4E7]">
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(selectedProduct, selectedSize, {
                        color: selectedColor || undefined,
                        unitPrice: activeProductPrice,
                        image: activeGalleryImage || selectedProduct.image,
                        openDrawer: true,
                      });
                      setSelectedProduct(null);
                    }}
                    className="w-full py-3 px-4 rounded-lg bg-[#0E0E10] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>
                      Add to Bag · {selectedSize || selectedProduct.sizes[0]} ·{' '}
                      {fmtPrice(activeProductPrice)}
                    </span>
                  </button>

                  {selectedProduct.ebayUrl && (
                    <a
                      href={selectedProduct.ebayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-[#F6F6F7] border border-[#E4E4E7] text-[#111111] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>View Original Listing</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-[#52525B] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>100% Authentic Verified</span>
                    </span>
                    <span>Ships from Seattle, WA</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Shopping Bag & Checkout Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setBagOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping Bag"
            className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#E4E4E7] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#111111]" />
                <h2 className="text-sm font-bold text-[#111111]">
                  {checkoutStep === 'confirmed'
                    ? 'Order Confirmed'
                    : checkoutStep === 'checkout'
                    ? 'Express Checkout'
                    : `Shopping Bag (${cartCount})`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                className="p-1.5 text-[#52525B] hover:text-[#111111] rounded-md cursor-pointer"
                aria-label="Close shopping bag"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {checkoutStep === 'bag' && cart.length > 0 && (
              <div className="px-6 py-3 bg-[#FAFAFA] border-b border-[#E4E4E7] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#3F3F46]">
                  {qualifiesFreeShipping ? (
                    <span className="text-[#15803D] font-semibold inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Complimentary Insured Express Shipping unlocked</span>
                    </span>
                  ) : (
                    <span>
                      Add <strong className="font-mono">{fmtPrice(remainingForFreeShipping)}</strong> for Free Express Shipping
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full bg-[#E4E4E7] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0E0E10] transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6">
              {checkoutStep === 'confirmed' && confirmedOrder ? (
                <div className="space-y-5">
                  <div className="p-5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-2">
                    <div className="flex items-center gap-2 text-[#15803D] font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Order #{confirmedOrder.orderNumber} Confirmed</span>
                    </div>
                    <p className="text-xs text-[#166534] leading-relaxed">
                      Thank you, {confirmedOrder.customerName}. Your items are reserved and preparing for dispatch from our Seattle, WA warehouse.
                    </p>
                  </div>

                  <div className="space-y-2 text-xs border border-[#E4E4E7] rounded-xl p-4">
                    <div className="flex justify-between">
                      <span className="text-[#71717A]">Confirmation Email</span>
                      <span className="font-medium text-[#111111]">{confirmedOrder.email}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[#71717A] shrink-0">Ship To</span>
                      <span className="font-medium text-[#111111] text-right">
                        {confirmedOrder.shippingAddress}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#71717A]">Placed</span>
                      <span className="font-medium text-[#111111]">{confirmedOrder.placedAt}</span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[#111111]">Items Ordered</div>
                    {confirmedOrder.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 text-xs py-2 border-b border-[#F4F4F5]"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#111111] truncate">
                            {item.product.title}
                          </div>
                          <div className="text-[11px] text-[#71717A]">
                            {item.color ? `${item.color} · ` : ''}
                            Size {item.size} · Qty {item.quantity}
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-[#111111] tabular-nums shrink-0">
                          {fmtPrice(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between text-sm font-bold text-[#111111] pt-2">
                      <span>Total Paid</span>
                      <span className="font-mono tabular-nums">
                        {fmtPrice(confirmedOrder.total)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutStep('bag');
                      setBagOpen(false);
                    }}
                    className="w-full py-3 rounded-lg bg-[#0E0E10] hover:bg-[#27272A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : checkoutStep === 'checkout' ? (
                <form id="a1-store-checkout-form" onSubmit={handlePlaceOrder} className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setCheckoutStep('bag')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525B] hover:text-[#111111] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Bag</span>
                  </button>

                  {checkoutError && (
                    <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{checkoutError}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Jordan Vance"
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D8] rounded-md focus:outline-none focus:border-[#0E0E10]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="buyer@example.com"
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D8] rounded-md focus:outline-none focus:border-[#0E0E10]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        Shipping Street Address
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingStreet}
                        onChange={(e) => setShippingStreet(e.target.value)}
                        placeholder="1420 Pike Street, Suite 400"
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D8] rounded-md focus:outline-none focus:border-[#0E0E10]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        City, State &amp; ZIP
                      </label>
                      <input
                        type="text"
                        required
                        value={shippingCityZip}
                        onChange={(e) => setShippingCityZip(e.target.value)}
                        placeholder="Seattle, WA 98101"
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D8] rounded-md focus:outline-none focus:border-[#0E0E10]"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#FAFAFA] border border-[#E4E4E7] space-y-2 text-xs">
                    <div className="flex justify-between text-[#52525B]">
                      <span>Items ({cartCount})</span>
                      <span className="font-mono tabular-nums">{fmtPrice(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-[#52525B]">
                      <span>Insured Express Shipping</span>
                      <span className="font-mono tabular-nums">
                        {shippingFee === 0 ? 'FREE' : fmtPrice(shippingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-[#111111] text-sm pt-2 border-t border-[#E4E4E7]">
                      <span>Order Total</span>
                      <span className="font-mono tabular-nums">{fmtPrice(orderTotal)}</span>
                    </div>
                  </div>
                </form>
              ) : cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                  <ShoppingBag className="w-8 h-8 text-[#A1A1AA]" />
                  <div className="text-sm font-semibold text-[#111111]">Your bag is empty</div>
                  <p className="text-xs text-[#52525B] max-w-xs">
                    Browse A1 Retail Sneaker Company&apos;s verified sneakers, outerwear, apparel, and headwear to add items to your bag.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div
                      key={item.key}
                      className="flex gap-3.5 pb-4 border-b border-[#F4F4F5] last:border-b-0"
                    >
                      <img
                        src={item.image}
                        alt={item.product.title}
                        className={`w-20 h-16 rounded-lg border border-[#EFEFF1] shrink-0 ${
                          item.product.imageFit === 'contain'
                            ? 'object-contain bg-white p-1'
                            : 'object-cover bg-[#F4F4F2]'
                        }`}
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-[#111111] leading-snug line-clamp-2">
                            {item.product.title}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            className="text-[#71717A] hover:text-[#DC2626] p-0.5 cursor-pointer shrink-0"
                            aria-label={`Remove ${item.product.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate">
                          {item.color ? `${item.color} · ` : ''}Size {item.size} · {item.product.sku}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <div className="inline-flex items-center border border-[#E4E4E7] rounded-md">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, -1)}
                              className="p-1.5 text-[#52525B] hover:text-[#111111] cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, 1)}
                              className="p-1.5 text-[#52525B] hover:text-[#111111] cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#111111] tabular-nums">
                            {fmtPrice(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {checkoutStep === 'bag' && cart.length > 0 && (
              <div className="p-6 border-t border-[#E4E4E7] bg-[#FAFAFA] space-y-3">
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#52525B]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{fmtPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#52525B]">
                    <span>Insured Express Shipping</span>
                    <span className="font-mono tabular-nums">
                      {shippingFee === 0 ? 'FREE' : fmtPrice(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-[#111111] pt-1.5 border-t border-[#E4E4E7]">
                    <span>Estimated Total</span>
                    <span className="font-mono tabular-nums">{fmtPrice(orderTotal)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCheckoutStep('checkout')}
                  className="w-full py-3 px-4 rounded-lg bg-[#0E0E10] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Proceed to Express Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {checkoutStep === 'checkout' && (
              <div className="p-6 border-t border-[#E4E4E7] bg-[#FAFAFA]">
                <button
                  type="submit"
                  form="a1-store-checkout-form"
                  className="w-full py-3 px-4 rounded-lg bg-[#E11D2E] hover:bg-[#C81827] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Place Order · {fmtPrice(orderTotal)}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Sync / Import Store Catalog Modal */}
      {syncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setSyncModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ebay-sync-modal-title"
            className="relative z-10 w-full max-w-xl bg-white rounded-2xl border border-[#E4E4E7] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-[#E4E4E7] flex items-center justify-between gap-4">
              <div>
                <h2 id="ebay-sync-modal-title" className="text-sm font-bold text-[#111111]">
                  Sync or Import Store Catalog
                </h2>
                <p className="text-xs text-[#52525B]">
                  Sync from your export URL or upload any Shopify / eBay CSV or JSON file
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="p-1.5 text-[#52525B] hover:text-[#111111] rounded-md cursor-pointer"
                aria-label="Close sync modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {syncError && (
                <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{syncError}</span>
                </div>
              )}

              {syncSuccess && (
                <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{syncSuccess}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <label
                  htmlFor="ebay-export-url-input"
                  className="block text-xs font-semibold text-[#111111]"
                >
                  eBay / Store Products Export URL
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="ebay-export-url-input"
                    type="url"
                    value={exportUrl}
                    onChange={(e) => setExportUrl(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[#FAFAFA] border border-[#D4D4D8] rounded-md text-[#111111] focus:outline-none focus:border-[#0E0E10]"
                  />
                  <button
                    type="button"
                    disabled={syncLoading}
                    onClick={handleSyncFromUrl}
                    className="px-4 py-2 rounded-md bg-[#0E0E10] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncLoading ? 'animate-spin' : ''}`} />
                    <span>{syncLoading ? 'Syncing...' : 'Sync Feed'}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                  <span>Supports Shopify product CSVs, eBay CSVs, and JSON product feeds.</span>
                  <a
                    href={exportUrl || DEFAULT_EBAY_EXPORT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0E0E10] font-semibold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>Open URL</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E4E4E7] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="ebay-manual-payload"
                    className="text-xs font-semibold text-[#111111]"
                  >
                    Paste JSON / CSV Export or Upload File
                  </label>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-md bg-[#F6F6F7] hover:bg-[#EAEAEF] border border-[#E4E4E7] text-[11px] font-semibold text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload .json / .csv</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,text/csv,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>

                <textarea
                  id="ebay-manual-payload"
                  rows={5}
                  value={manualPayload}
                  onChange={(e) => setManualPayload(e.target.value)}
                  placeholder='Paste Shopify products_export.csv or JSON array ([{"title":"Jordan 1","price":150,"imageUrl":"https://..."}])...'
                  className="w-full p-3 text-xs font-mono bg-[#FAFAFA] border border-[#D4D4D8] rounded-md text-[#111111] focus:outline-none focus:border-[#0E0E10]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleResetCatalog}
                    className="px-3 py-2 text-xs font-medium text-[#52525B] hover:text-[#111111] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Full 35-Item Catalog</span>
                  </button>

                  <button
                    type="button"
                    disabled={!manualPayload.trim()}
                    onClick={handleImportManualText}
                    className="px-4 py-2 rounded-md bg-[#E11D2E] hover:bg-[#C81827] text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
                  >
                    Import Pasted Products
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (!standaloneMode) {
    return storeContent;
  }

  return (
    <div className="min-h-screen bg-[#F6F6F7] text-[#111111] font-sans flex flex-col antialiased">
      {/* Standalone Storefront Header */}
      <header className="bg-white border-b border-[#E4E4E7] sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {onBackToSignOn && (
              <button
                type="button"
                onClick={onBackToSignOn}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525B] hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Banking Portal</span>
              </button>
            )}
            <A1BrandLogo size="sm" />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {onOpenSignOn && (
              <button
                type="button"
                onClick={onOpenSignOn}
                className="px-3.5 py-2 rounded-md border border-[#D4D4D8] hover:border-[#111111] text-xs font-semibold text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
              >
                Banking Sign On
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCheckoutStep('bag');
                setBagOpen(true);
              }}
              className="px-4 py-2 rounded-md bg-[#0E0E10] hover:bg-[#27272A] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 sm:px-10 py-8 lg:py-10">
        {storeContent}
      </main>

      <footer className="bg-white border-t border-[#E5E5E7] py-6 px-6 sm:px-10 mt-auto">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#71717A]">
          <div className="flex items-center gap-3">
            <A1BrandLogo size="sm" showSubtitle={false} />
            <span aria-hidden="true">·</span>
            <span>A1 Retail Sneaker Company · Online Store (Shopify &amp; Amazon Catalog) · Seattle, WA</span>
          </div>
          {onBackToSignOn && (
            <button
              type="button"
              onClick={onBackToSignOn}
              className="font-semibold text-[#111111] hover:underline cursor-pointer"
            >
              Return to Banking Partners Sign-On →
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
