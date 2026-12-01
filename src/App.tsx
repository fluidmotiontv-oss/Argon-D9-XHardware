import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Store,
  Server,
  ClipboardList,
  Layers,
  WifiOff,
  Check,
  ArrowRight,
} from 'lucide-react';
import type { CartItem, Product, RepoManifest, StorefrontOrder } from './types';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ResilientImage } from './components/ResilientImage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { ArchitectureConsole } from './components/ArchitectureConsole';
import { OrdersLedger } from './components/OrdersLedger';

type ActiveView = 'storefront' | 'architecture' | 'orders';

const CACHE_KEY_BOOTSTRAP = 'argon_dragon_9_bootstrap_v1';
const CACHE_KEY_CART = 'argon_dragon_9_cart_v1';
const CACHE_KEY_OFFLINE_ORDERS = 'argon_dragon_9_offline_orders_v1';

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<ActiveView>('storefront');
  const [manifest, setManifest] = useState<RepoManifest | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<StorefrontOrder[]>([]);
  const [offlineOrders, setOfflineOrders] = useState<StorefrontOrder[]>(() => {
    try {
      const saved = localStorage.getItem(CACHE_KEY_OFFLINE_ORDERS);
      return saved ? (JSON.parse(saved) as StorefrontOrder[]) : [];
    } catch {
      return [];
    }
  });
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CACHE_KEY_CART);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All Hardware');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [swStatus, setSwStatus] = useState<string>('Checking Worker');

  useEffect(() => {
    const checkSW = async () => {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        setSwStatus(reg?.active ? 'Active · Workbox Ready' : 'Registered · Standby');
      } else {
        setSwStatus('Unsupported in Browser');
      }
    };
    checkSW();
    const onReady = () => setSwStatus('Active · Workbox Ready');
    window.addEventListener('argon:sw-ready', onReady);
    return () => window.removeEventListener('argon:sw-ready', onReady);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CACHE_KEY_CART, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(CACHE_KEY_OFFLINE_ORDERS, JSON.stringify(offlineOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [offlineOrders]);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront/bootstrap');
      if (!res.ok) throw new Error('Bootstrap fetch failed');
      const data = (await res.json()) as {
        manifest: RepoManifest;
        products: Product[];
        orders: StorefrontOrder[];
      };
      setManifest(data.manifest);
      setProducts(data.products);
      setOrders(data.orders);
      localStorage.setItem(CACHE_KEY_BOOTSTRAP, JSON.stringify(data));
    } catch {
      try {
        const cached = localStorage.getItem(CACHE_KEY_BOOTSTRAP);
        if (cached) {
          const parsed = JSON.parse(cached) as {
            manifest: RepoManifest;
            products: Product[];
            orders: StorefrontOrder[];
          };
          setManifest(parsed.manifest);
          setProducts(parsed.products);
          setOrders(parsed.orders);
        }
      } catch {
        // Ignore fallback parse error
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline || offlineOrders.length === 0 || syncingOffline) return;
    setSyncingOffline(true);
    try {
      const res = await fetch('/api/storefront/sync-offline-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders: offlineOrders }),
      });
      if (res.ok) {
        const data = (await res.json()) as { syncedCount: number; orders: StorefrontOrder[] };
        setOrders(data.orders);
        setOfflineOrders([]);
      }
    } finally {
      setSyncingOffline(false);
    }
  }, [isOnline, offlineOrders, syncingOffline]);

  useEffect(() => {
    if (isOnline && offlineOrders.length > 0) {
      syncOfflineQueue();
    }
  }, [isOnline, offlineOrders.length, syncOfflineQueue]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category)));
    return ['All Hardware', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All Hardware' || product.category === selectedCategory;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.summary.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const totalBagCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [...prev, { product, quantity }];
    });
    setAddedId(product.id);
    setTimeout(() => setAddedId((curr) => (curr === product.id ? null : curr)), 1200);
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.id === productId
          ? { ...i, quantity: Math.min(i.product.stock, quantity) }
          : i
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleOrderCreated = (order: StorefrontOrder, queuedOffline: boolean) => {
    setCart([]);
    if (queuedOffline) {
      setOfflineOrders((prev) => [order, ...prev]);
    } else {
      setOrders((prev) => [order, ...prev]);
    }
  };

  const scrollToCollection = () => {
    if (activeView !== 'storefront') {
      setActiveView('storefront');
      setTimeout(() => {
        document.getElementById('collection-grid')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById('collection-grid')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);

  const activeCollectionId =
    manifest?.activeCollectionId ?? '4f061c81-0f25-45fe-b4dd-b7582e057462';

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-slate-900 pb-16 md:pb-0">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 h-[52px] md:h-16">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('storefront')}
            className="text-lg font-display font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            Argon Dragon 9
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView('storefront')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'storefront'
                  ? 'border-blue-700 text-slate-950'
                  : 'border-transparent hover:text-slate-950'
              }`}
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={scrollToCollection}
              className="py-1 border-b-2 border-transparent hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={() => setActiveView('architecture')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'architecture'
                  ? 'border-blue-700 text-slate-950'
                  : 'border-transparent hover:text-slate-950'
              }`}
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => setActiveView('orders')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeView === 'orders'
                  ? 'border-blue-700 text-slate-950'
                  : 'border-transparent hover:text-slate-950'
              }`}
            >
              Orders
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] md:min-h-[44px] px-4 py-2 text-xs md:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Bag ({totalBagCount})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {activeView === 'storefront' && (
          <>
            {/* Storefront Hero Split */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                      <span>Sovereign Storefront PWA</span>
                      <span aria-hidden="true">·</span>
                      <span>Collection {activeCollectionId.slice(0, 8)}</span>
                    </div>

                    <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight text-slate-950 leading-[1.12] text-balance">
                      Precision Edge Hardware for Local-First Operations
                    </h1>

                    <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                      Engineered for sovereign deployments combining Node.js, Python 3 inference
                      services, Nginx ingress, and offline-resilient PWA touch terminals.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={scrollToCollection}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Browse Hardware</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <PWAInstallButton variant="secondary" />

                    <button
                      type="button"
                      onClick={() => setActiveView('architecture')}
                      className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect Stack
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-slate-100 min-h-[260px]">
                  <ResilientImage
                    src="/src/assets/images/hero_argon_workstation_1796158297162.jpg"
                    alt="Argon Dragon 9 anodized aluminum edge compute workstation"
                    title="Argon 9 Studio Workstation"
                    className="w-full h-full aspect-[16/9] lg:aspect-auto lg:h-full object-cover"
                  />
                </div>
              </div>

              {/* 4-Column Stack Specification Strip below Hero */}
              <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Node.js Sync API', value: 'Port 5000', meta: 'Catalog & Ledger' },
                  { label: 'Python 3 Compute', value: 'Port 5001', meta: 'Local Inference' },
                  { label: 'Nginx Reverse Proxy', value: 'Port 80', meta: 'Static & Ingress' },
                  { label: 'Cloudflare Tunnel', value: 'Port 20241', meta: 'Zero-Trust Edge' },
                ].map((spec) => (
                  <div
                    key={spec.label}
                    className="bg-white border border-slate-200 rounded-xl px-5 py-4"
                  >
                    <p className="text-xs text-slate-500">{spec.label}</p>
                    <p className="mt-1 text-base font-mono font-semibold text-slate-900 tabular-nums">
                      {spec.value}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{spec.meta}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Featured Collection Grid */}
            <section
              id="collection-grid"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    _repo/products.json · {activeCollectionId}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                    Argon Dragon 9 Hardware Collection
                  </h2>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <label className="relative block">
                    <span className="sr-only">Search hardware catalog</span>
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search SKU or module..."
                      className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                    />
                  </label>
                </div>
              </div>

              {/* Segmented Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-950 hover:border-slate-300'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
                    >
                      <div className="aspect-[4/3] bg-slate-200" />
                      <div className="p-5 space-y-3">
                        <div className="h-3 w-28 bg-slate-200 rounded" />
                        <div className="h-5 w-48 bg-slate-200 rounded" />
                        <div className="h-10 w-full bg-slate-100 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <p className="text-base font-medium text-slate-900">No matching hardware modules</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Clear your search filter or switch back to All Hardware.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All Hardware');
                    }}
                    className="mt-4 min-h-[44px] px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <article
                      key={product.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedProduct(product)}
                        className="block w-full aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer text-left"
                      >
                        <ResilientImage
                          src={product.image}
                          alt={product.name}
                          title={product.name}
                          className="w-full h-full object-cover"
                        />
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                            <span>{product.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.sku}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.tag}</span>
                          </div>

                          <div className="mt-2 flex items-baseline justify-between gap-3">
                            <h3 className="text-base font-semibold text-slate-900 leading-snug">
                              <button
                                type="button"
                                onClick={() => setInspectedProduct(product)}
                                className="text-left hover:text-blue-700 transition-colors cursor-pointer"
                              >
                                {product.name}
                              </button>
                            </h3>
                            <span className="text-[15px] font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                              {formatMoney(product.price)}
                            </span>
                          </div>

                          <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                            {product.summary}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleAddToCart(product, 1)}
                            className="flex-1 min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                          >
                            {addedId === product.id ? (
                              <>
                                <Check className="w-4 h-4" />
                                Added
                              </>
                            ) : (
                              'Add to Bag'
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectedProduct(product)}
                            className="min-h-[44px] px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                          >
                            Specs
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Craftsmanship & Local-First Synchronization Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <p className="text-xs font-mono text-slate-500">
                    Synchronization & Drift Prevention
                  </p>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
                    Single Source of Truth from _repo/ to Touch Terminal
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    Every storefront catalog update and hardware allocation routes through{' '}
                    <span className="font-mono text-slate-900">_repo/manifest.json</span> and
                    Workbox service workers. Even if upstream tunnel connectivity drops, operators
                    can inspect technical specs and queue orders offline without interruption.
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-end">
                  <button
                    type="button"
                    onClick={() => setActiveView('architecture')}
                    className="min-h-[44px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Open Architecture & Drift Console
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('orders')}
                    className="min-h-[44px] px-5 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    View Allocation Ledger
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {activeView === 'architecture' && (
          <ArchitectureConsole
            manifest={manifest}
            isOnline={isOnline}
            swStatus={swStatus}
            offlineQueueCount={offlineOrders.length}
            onManifestSaved={(updated) => setManifest(updated)}
            onSyncOfflineQueue={syncOfflineQueue}
          />
        )}

        {activeView === 'orders' && (
          <OrdersLedger
            orders={orders}
            offlineOrders={offlineOrders}
            isOnline={isOnline}
            syncing={syncingOffline}
            onSyncOfflineOrders={syncOfflineQueue}
            onBrowseCatalog={() => setActiveView('storefront')}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900">Argon Dragon 9</span>
            <span aria-hidden="true">·</span>
            <span>Sovereign Storefront PWA</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Collection {activeCollectionId}</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('storefront')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveView('architecture')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => setActiveView('orders')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Orders
            </button>
          </div>
        </div>
      </footer>

      {/* Offline Connectivity Banner (only shown when offline) */}
      {!isOnline && (
        <div className="fixed bottom-16 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode — Cached catalog active, orders queue locally.</span>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (56px height, keeping header + bottom bar <= 15% mobile viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveView('storefront')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeView === 'storefront' ? 'text-blue-700' : 'text-slate-600'
          }`}
        >
          <Store className="w-5 h-5" />
          <span>Store</span>
        </button>
        <button
          type="button"
          onClick={scrollToCollection}
          className="h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600 cursor-pointer"
        >
          <Layers className="w-5 h-5" />
          <span>Hardware</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('architecture')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeView === 'architecture' ? 'text-blue-700' : 'text-slate-600'
          }`}
        >
          <Server className="w-5 h-5" />
          <span>Stack</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('orders')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
            activeView === 'orders' ? 'text-blue-700' : 'text-slate-600'
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          <span>Orders</span>
        </button>
      </nav>

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Slide-Over Bag & Checkout Drawer */}
      <CartDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        items={cart}
        isOnline={isOnline}
        activeCollectionId={activeCollectionId}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onOrderCreated={handleOrderCreated}
      />
    </div>
  );
}
