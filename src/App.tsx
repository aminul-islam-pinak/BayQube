import { useCallback, useEffect, useState } from 'react';
import { CatalogSection } from './components/CatalogSection';
import { CrmDashboard } from './components/CrmDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HowItWorksSection } from './components/HowItWorksSection';
import { OffshorePreOrderSection } from './components/OffshorePreOrderSection';
import { OrderTrackingSection } from './components/OrderTrackingSection';
import { ProductPreOrderDrawer } from './components/ProductPreOrderDrawer';
import { ActiveView, TopBar } from './components/TopBar';
import { WhatsAppFloatButton } from './components/WhatsAppFloatButton';
import { FirebaseProvider, useFirebase } from './context/FirebaseContext';
import {
  DEFAULT_PRICING_CONFIG,
  DEFAULT_STORE_PAYMENT_CONFIG,
  SEED_CATALOG_PRODUCTS,
} from './lib/pricing';
import {
  fetchCatalogProducts,
  fetchPricingConfig,
  fetchStorePaymentConfig,
} from './lib/preorderService';
import { CatalogProduct, PricingConfig, StorePaymentConfig } from './types/preorder';

function isCrmUrlRequested(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hash === '#crm' ||
    window.location.pathname === '/crm' ||
    window.location.search.includes('crm=1')
  );
}

function PreOrderAppShell() {
  const { isAdmin, authReady } = useFirebase();
  const [activeView, setActiveView] = useState<ActiveView>('storefront');
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [paymentConfig, setPaymentConfig] = useState<StorePaymentConfig>(
    DEFAULT_STORE_PAYMENT_CONFIG
  );
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>(SEED_CATALOG_PRODUCTS);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);
  const [lastTrackingCode, setLastTrackingCode] = useState<string | null>(null);

  const loadPricing = useCallback(async () => {
    const cfg = await fetchPricingConfig();
    setPricingConfig(cfg);
  }, []);

  const loadPaymentConfig = useCallback(async () => {
    const cfg = await fetchStorePaymentConfig();
    setPaymentConfig(cfg);
  }, []);

  const loadCatalog = useCallback(async () => {
    const items = await fetchCatalogProducts();
    setCatalogProducts(items);
  }, []);

  useEffect(() => {
    void loadPricing();
    void loadPaymentConfig();
    void loadCatalog();
  }, [loadPricing, loadPaymentConfig, loadCatalog]);

  // Support direct private URL (#crm or /crm) strictly for verified admin only
  useEffect(() => {
    const syncRoute = () => {
      if (!authReady) return;
      if (isCrmUrlRequested() && isAdmin) {
        setActiveView('crm');
      } else if (activeView === 'crm' && !isAdmin) {
        setActiveView('storefront');
      }
    };
    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, [authReady, isAdmin, activeView]);

  const handleNavigate = (view: ActiveView, anchorId?: string) => {
    if (view === 'crm' && !isAdmin) {
      setActiveView('storefront');
      return;
    }
    setActiveView(view);
    if (view === 'crm') {
      window.history.replaceState(null, '', '#crm');
    } else if (window.location.hash === '#crm') {
      window.history.replaceState(null, '', '#');
    }

    if (view === 'storefront' && anchorId) {
      setTimeout(() => {
        if (anchorId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOrderCreated = (trackingCode: string) => {
    setLastTrackingCode(trackingCode);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar activeView={activeView} onNavigate={handleNavigate} />

      <main className="flex-1">
        {activeView === 'storefront' && (
          <>
            <OffshorePreOrderSection
              pricingConfig={pricingConfig}
              paymentConfig={paymentConfig}
              onOrderCreated={handleOrderCreated}
            />
            <CatalogSection
              products={catalogProducts}
              usdToBdt={pricingConfig.usdToBdt}
              onSelectProduct={(p) => setSelectedProduct(p)}
            />
            <HowItWorksSection />
          </>
        )}

        {activeView === 'track' && (
          <OrderTrackingSection
            initialTrackingCode={lastTrackingCode}
            usdToBdt={pricingConfig.usdToBdt}
            paymentConfig={paymentConfig}
          />
        )}

        {activeView === 'crm' && isAdmin && (
          <CrmDashboard
            pricingConfig={pricingConfig}
            paymentConfig={paymentConfig}
            catalogProducts={catalogProducts}
            onPricingUpdated={loadPricing}
            onPaymentUpdated={loadPaymentConfig}
            onCatalogUpdated={loadCatalog}
            onOpenTracking={() => handleNavigate('track')}
          />
        )}
      </main>

      {/* Public Footer: zero CRM links shown on storefront */}
      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-semibold text-white">
              Bay<span className="text-[#FFA500]">Qube</span> · Primeway Solution Ltd.
            </p>
            <p className="mt-1 text-slate-400">
              Arjotpara, Mohakhali Rail Gate, Tejgaon, Dhaka · USA, UK, Dubai, China &amp;
              AliExpress Pre-Orders
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('storefront', 'request-quote')}
              className="hover:text-[#FFA500] transition-colors cursor-pointer"
            >
              Pre-Order Link
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('storefront', 'catalog')}
              className="hover:text-[#FFA500] transition-colors cursor-pointer"
            >
              Global Drops
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('track')}
              className="hover:text-[#FFA500] transition-colors cursor-pointer"
            >
              Track Orders
            </button>
          </div>
        </div>
      </footer>

      <ProductPreOrderDrawer
        product={selectedProduct}
        usdToBdt={pricingConfig.usdToBdt}
        paymentConfig={paymentConfig}
        onClose={() => setSelectedProduct(null)}
        onOrderCreated={handleOrderCreated}
      />

      {activeView !== 'crm' && (
        <WhatsAppFloatButton whatsappSupport={paymentConfig.whatsappSupport} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <PreOrderAppShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
