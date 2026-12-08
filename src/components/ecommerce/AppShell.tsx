'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useStore, authHeaders, type View, type Product, type Category } from '@/lib/store';
import { parseUrl } from '@/lib/navigator';
import { Header } from '@/components/ecommerce/Header';
import { HomeView } from '@/components/ecommerce/HomeView';
import { ShopView } from '@/components/ecommerce/ShopView';
import { ProductView } from '@/components/ecommerce/ProductView';
import { CartView } from '@/components/ecommerce/CartView';
import { CheckoutView } from '@/components/ecommerce/CheckoutView';
import { OrdersView, OrderDetailView } from '@/components/ecommerce/OrdersView';
import { AuthView } from '@/components/ecommerce/AuthView';
import { TrackingView } from '@/components/ecommerce/TrackingView';
import { AccountView } from '@/components/ecommerce/AccountView';
import { WishlistView } from '@/components/ecommerce/WishlistView';
import { ContentView } from '@/components/ecommerce/ContentView';
import { SupportView } from '@/components/ecommerce/SupportView';
import { SellerStoreView } from '@/components/ecommerce/SellerStoreView';
import { MobileBottomNav } from '@/components/ecommerce/MobileBottomNav';
import { Footer } from '@/components/ecommerce/Footer';
import { Toast } from '@/components/ecommerce/Toast';
import { Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const SellerDashboard = dynamic(
  () => import('@/components/ecommerce/SellerDashboard').then(mod => mod.SellerDashboard),
  {
    loading: () => (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

const AdminLogin = dynamic(
  () => import('@/components/admin/AdminLogin').then(mod => mod.AdminLogin),
  {
    loading: () => (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

const AdminPanel = dynamic(
  () => import('@/components/admin/AdminPanel').then(mod => mod.AdminPanel),
  {
    loading: () => (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    ),
    ssr: false,
  }
);

function ViewRouter() {
  const { view } = useStore();

  return (
    <AnimatePresence mode="wait">
      <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
        {view === 'home' && <HomeView />}
        {view === 'shop' && <ShopView />}
        {view === 'product' && <ProductView />}
        {view === 'cart' && <CartView />}
        {view === 'checkout' && <CheckoutView />}
        {view === 'orders' && <OrdersView />}
        {view === 'order-detail' && <OrderDetailView />}
        {view === 'auth' && <AuthView />}
        {view === 'tracking' && <TrackingView />}
        {view === 'account' && <AccountView />}
        {view === 'wishlist' && <WishlistView />}
        {view === 'seller-dashboard' && <SellerDashboard />}
        {view === 'content' && <ContentView />}
        {view === 'seller-products' && <SellerDashboard />}
        {view === 'seller-orders' && <SellerDashboard />}
        {view === 'admin-login' && <AdminLogin />}
        {view === 'admin' && <AdminPanel />}
        {view === 'support' && <SupportView />}
        {view === 'seller-store' && <SellerStoreView />}
      </motion.div>
    </AnimatePresence>
  );
}

function restoreViewFromUrl() {
  const { view, params } = parseUrl(window.location.pathname, window.location.search);
  const store = useStore.getState();

  if (params.q) store.setSearchQuery(params.q);
  if (params.category) store.setShopCategory(params.category);
  if (params.sort) store.setShopSort(params.sort);

  if (view === 'product' && params.id) {
    const product = store.products.find(p => p.slug === params.id || p.id === params.id);
    if (product) {
      useStore.setState({ selectedProduct: product, view: 'product' });
    } else if (store.products.length > 0) {
      store._setViewDirect('home');
    } else {
      useStore.setState({ view: 'product' });
    }
    return;
  }

  if (view === 'seller-store' && params.id) {
    useStore.setState({ selectedSellerId: params.id, view: 'seller-store' });
    return;
  }

  if (view === 'order-detail' && params.id) {
    const order = store.orders.find(o => o.id === params.id);
    if (order) {
      useStore.setState({ selectedOrder: order, view: 'order-detail' });
    } else if (store.user) {
      fetch(`/api/tracking?orderId=${params.id}`, { headers: authHeaders(store) })
        .then(r => r.json())
        .then(data => {
          if (data.id) useStore.setState({ selectedOrder: data, view: 'order-detail' });
          else store._setViewDirect('orders');
        })
        .catch(() => store._setViewDirect('orders'));
    } else {
      store._setViewDirect('orders');
    }
    return;
  }

  store._setViewDirect(view);
}

export interface AppShellProps {
  initialView?: View;
  initialProduct?: Product | null;
  initialProducts?: Product[];
  initialCategories?: Category[];
  initialCategorySlug?: string;
  initialSellerId?: string;
}

export function AppShell({
  initialView,
  initialProduct,
  initialProducts,
  initialCategories,
  initialCategorySlug,
  initialSellerId,
}: AppShellProps) {
  const { globalLoading, setCategories, setProducts, user, view } = useStore();
  const isAdmin = view === 'admin' || view === 'admin-login';

  // Hydrate initial SSR data once on mount
  useState(() => {
    const patch: Record<string, unknown> = {};
    if (initialView) patch.view = initialView;
    if (initialProduct) patch.selectedProduct = initialProduct;
    if (initialProducts && initialProducts.length > 0) patch.products = initialProducts;
    if (initialCategories && initialCategories.length > 0) patch.categories = initialCategories;
    if (initialCategorySlug !== undefined) patch.shopCategory = initialCategorySlug;
    if (initialSellerId) patch.selectedSellerId = initialSellerId;
    if (Object.keys(patch).length > 0) {
      useStore.setState(patch as any);
    }
    return true;
  });

  useEffect(() => {
    useStore.getState().initAuth();

    fetch('/api/categories')
      .then(r => r.ok ? r.json() : [])
      .then(data => setCategories(Array.isArray(data) ? data : []))
      .catch(() => {});

    fetch('/api/products')
      .then(r => r.ok ? r.json() : [])
      .then((products) => {
        if (Array.isArray(products)) {
          setProducts(products);
        }
        restoreViewFromUrl();
      })
      .catch(() => {
        restoreViewFromUrl();
      });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      restoreViewFromUrl();
    };

    window.addEventListener('popstate', handlePopState);

    const { pathname } = window.location;
    if (pathname === '/' || pathname === '') {
      window.history.replaceState({ view: 'home' }, '', '/');
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!user) return;
    const loadUserCart = async () => {
      try {
        const res = await fetch('/api/cart', { headers: authHeaders(useStore.getState) });
        useStore.getState().setCart(await res.json());
        const wRes = await fetch('/api/wishlist', { headers: authHeaders(useStore.getState) });
        const wItems = await wRes.json();
        useStore.getState().setWishlist(wItems.map((w: any) => w.productId));
      } catch {}
    };
    loadUserCart();
  }, [user?.id]);

  return (
    <div className="min-h-screen flex flex-col pb-16 lg:pb-0">
      {!isAdmin && <Header />}
      <main className="flex-1">
        {globalLoading && !isAdmin && (
          <div className="fixed inset-0 z-40 bg-background/80 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        )}
        <ViewRouter />
      </main>
      {!isAdmin && <Footer />}
      {!isAdmin && <MobileBottomNav />}
      <Toast />
    </div>
  );
}
