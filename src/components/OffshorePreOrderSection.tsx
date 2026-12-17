import {
  ArrowRight,
  CheckCircle2,
  Globe,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import {
  DEFAULT_STORE_PAYMENT_CONFIG,
  HUB_DEFAULT_CURRENCY,
  HUB_ETA_WINDOWS,
  calculateOffshoreQuote,
  detectMarketplaceFromUrl,
  formatBdt,
  formatForeign,
} from '../lib/pricing';
import { createPreOrderAtomic } from '../lib/preorderService';
import {
  buildCustomerQuoteMessage,
  buildMailtoQuoteUrl,
  buildWhatsAppQuoteUrl,
} from '../lib/quoteDispatch';
import {
  BD_DISTRICTS,
  FIELD_LIMITS,
  HUB_REGIONS,
  HubRegion,
  ORIGIN_CURRENCIES,
  OriginCurrency,
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  PaymentMethod,
  PricingConfig,
  ProductCategory,
  StorePaymentConfig,
} from '../types/preorder';
import { AirCargoRouteVisualizer } from './AirCargoRouteVisualizer';
import { PaymentAccountsCard } from './PaymentAccountsCard';

interface OffshorePreOrderSectionProps {
  pricingConfig: PricingConfig;
  paymentConfig?: StorePaymentConfig;
  onOrderCreated: (trackingCode: string) => void;
}

const SAMPLE_PRESETS: Array<{
  label: string;
  url: string;
  name: string;
  spec: string;
  hub: HubRegion;
  currency: OriginCurrency;
  price: string;
  weight: string;
  category: ProductCategory;
}> = [
  {
    label: 'Amazon US · Mac Mini M4',
    url: 'https://www.amazon.com/dp/B0DLBTPDCS',
    name: 'Apple Mac Mini M4 (16GB / 256GB)',
    spec: 'Silver · M4 10-Core · US Retail Box',
    hub: 'USA',
    currency: 'USD',
    price: '579',
    weight: '1.1',
    category: 'Laptops & Tablets',
  },
  {
    label: 'Apple UAE · iPhone 16 Pro',
    url: 'https://www.apple.com/ae/shop/buy-iphone/iphone-16-pro',
    name: 'iPhone 16 Pro 256GB (Desert Titanium)',
    spec: 'UAE Official · Physical + eSIM · Unlocked',
    hub: 'Dubai',
    currency: 'AED',
    price: '4699',
    weight: '0.5',
    category: 'Smartphones',
  },
  {
    label: 'Amazon UK · Sony XM5',
    url: 'https://www.amazon.co.uk/dp/B09Y2MYL5C',
    name: 'Sony WH-1000XM5 Wireless Headphones',
    spec: 'Midnight Blue · UK Official Warranty',
    hub: 'UK',
    currency: 'GBP',
    price: '279',
    weight: '0.7',
    category: 'Audio & Cameras',
  },
  {
    label: 'AliExpress · Keychron Q1 Pro',
    url: 'https://www.aliexpress.com/item/100500548291.html',
    name: 'Keychron Q1 Pro QMK Wireless Keyboard',
    spec: 'Carbon Black · Banana Tactile Switch',
    hub: 'AliExpress',
    currency: 'USD',
    price: '199',
    weight: '1.8',
    category: 'PC Components',
  },
];

export function OffshorePreOrderSection({
  pricingConfig,
  paymentConfig = DEFAULT_STORE_PAYMENT_CONFIG,
  onOrderCreated,
}: OffshorePreOrderSectionProps) {
  const { user, profile, signInWithGoogle } = useFirebase();
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const formCardRef = useRef<HTMLDivElement | null>(null);

  const [productUrl, setProductUrl] = useState('');
  const [marketplace, setMarketplace] = useState('Amazon US');
  const [hub, setHub] = useState<HubRegion>('USA');
  const [currency, setCurrency] = useState<OriginCurrency>('USD');
  const [productName, setProductName] = useState('');
  const [variantSpec, setVariantSpec] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Laptops & Tablets');
  const [foreignPrice, setForeignPrice] = useState<string>('499');
  const [quantity, setQuantity] = useState<string>('1');
  const [weightKg, setWeightKg] = useState<string>('1.2');
  const [advancePercent, setAdvancePercent] = useState<50 | 100>(50);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryDistrict, setDeliveryDistrict] = useState('Dhaka Metro');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [transactionId, setTransactionId] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    orderId: string;
    trackingCode: string;
    totalBdt: number;
    advanceAmountBdt: number;
    whatsAppHref: string;
    mailtoHref: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      if (!customerName && (profile?.displayName || user.displayName)) {
        setCustomerName(profile?.displayName || user.displayName || '');
      }
      if (!customerEmail && user.email) {
        setCustomerEmail(user.email);
      }
      if (!customerPhone && profile?.phone) {
        setCustomerPhone(profile.phone);
      }
      if (!deliveryAddress && profile?.address) {
        setDeliveryAddress(profile.address);
      }
    }
  }, [user, profile, customerName, customerEmail, customerPhone, deliveryAddress]);

  const handleUrlChange = (val: string) => {
    setProductUrl(val);
    const detected = detectMarketplaceFromUrl(val);
    setMarketplace(detected.marketplace);
    if (detected.suggestedHub) {
      setHub(detected.suggestedHub);
    }
    if (detected.suggestedCurrency) {
      setCurrency(detected.suggestedCurrency);
    }
  };

  const handleHubChange = (nextHub: HubRegion) => {
    setHub(nextHub);
    setCurrency(HUB_DEFAULT_CURRENCY[nextHub]);
  };

  const applySamplePreset = (preset: (typeof SAMPLE_PRESETS)[number]) => {
    setProductUrl(preset.url);
    const detected = detectMarketplaceFromUrl(preset.url);
    setMarketplace(detected.marketplace);
    setProductName(preset.name);
    setVariantSpec(preset.spec);
    setHub(preset.hub);
    setCurrency(preset.currency);
    setForeignPrice(preset.price);
    setWeightKg(preset.weight);
    setCategory(preset.category);
    setQuantity('1');
  };

  const scrollToQuoteForm = () => {
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => urlInputRef.current?.focus(), 350);
  };

  const quote = useMemo(() => {
    return calculateOffshoreQuote({
      config: pricingConfig,
      hub,
      currency,
      foreignPrice: parseFloat(foreignPrice) || 0,
      quantity: parseInt(quantity, 10) || 1,
      weightKg: parseFloat(weightKg) || 0.5,
      category,
      advancePercent,
    });
  }, [pricingConfig, hub, currency, foreignPrice, quantity, weightKg, category, advancePercent]);

  const step1Done = Boolean(productName.trim() && parseFloat(foreignPrice) > 0);
  const step2Done = Boolean(customerPhone.trim().length >= 6 && deliveryAddress.trim().length >= 4);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!productName.trim() || productName.trim().length < 2) {
      setErrorMsg('Please enter the product name you want to pre-order.');
      return;
    }
    const numericPrice = parseFloat(foreignPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Please enter a valid item price in the origin currency.');
      return;
    }
    if (!customerPhone.trim() || customerPhone.trim().length < 6) {
      setErrorMsg('Please provide a valid Bangladesh mobile number for order updates.');
      return;
    }
    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 4) {
      setErrorMsg('Please provide your delivery street address or Bashundhara City Shopping Mall pickup note.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) {
        setErrorMsg('Google sign-in is required to link your pre-order to your account.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await createPreOrderAtomic({
        userId: activeUser.uid,
        customerName:
          (customerName.trim() || activeUser.displayName || 'Customer').slice(
            0,
            FIELD_LIMITS.customerNameMax
          ),
        customerPhone: customerPhone.trim().slice(0, FIELD_LIMITS.customerPhoneMax),
        customerEmail: (customerEmail.trim() || activeUser.email || '').slice(
          0,
          FIELD_LIMITS.customerEmailMax
        ),
        deliveryDistrict,
        deliveryAddress: deliveryAddress.trim().slice(0, FIELD_LIMITS.deliveryAddressMax),
        hub,
        marketplace,
        productUrl: productUrl.trim() || 'https://bayqube.com/custom-request',
        productName: productName.trim().slice(0, FIELD_LIMITS.productNameMax),
        variantSpec: variantSpec.trim() || 'Standard Retail Spec',
        category,
        quantity: Math.max(1, Math.min(50, parseInt(quantity, 10) || 1)),
        weightKg: Math.max(0.1, Math.min(100, parseFloat(weightKg) || 0.5)),
        foreignCurrency: currency,
        foreignPrice: numericPrice,
        exchangeRate: quote.exchangeRate,
        freightBdt: quote.freightBdt,
        customsDutyBdt: quote.customsDutyBdt,
        serviceFeeBdt: quote.serviceFeeBdt,
        totalBdt: quote.totalBdt,
        advancePercent,
        advanceAmountBdt: quote.advanceAmountBdt,
        balanceDueBdt: quote.balanceDueBdt,
        paymentMethod,
        transactionId: transactionId.trim(),
        customerNote: customerNote.trim(),
      });

      const submittedEmail = (customerEmail.trim() || activeUser.email || '').slice(
        0,
        FIELD_LIMITS.customerEmailMax
      );
      const submittedPhone = customerPhone.trim().slice(0, FIELD_LIMITS.customerPhoneMax);
      const submittedName = (customerName.trim() || activeUser.displayName || 'Customer').slice(
        0,
        FIELD_LIMITS.customerNameMax
      );
      const submittedProduct = productName.trim().slice(0, FIELD_LIMITS.productNameMax);
      const submittedQty = Math.max(1, Math.min(50, parseInt(quantity, 10) || 1));
      const quoteMsg = buildCustomerQuoteMessage({
        trackingCode: res.trackingCode,
        customerName: submittedName,
        productName: submittedProduct,
        quantity: submittedQty,
        hub,
        foreignPrice: numericPrice,
        foreignCurrency: currency,
        totalBdt: quote.totalBdt,
        advancePercent,
        advanceAmountBdt: quote.advanceAmountBdt,
        balanceDueBdt: quote.balanceDueBdt,
        status: 'Quote Requested',
        customerNote: customerNote.trim(),
      });

      setCreatedResult({
        orderId: res.orderId,
        trackingCode: res.trackingCode,
        totalBdt: quote.totalBdt,
        advanceAmountBdt: quote.advanceAmountBdt,
        whatsAppHref: buildWhatsAppQuoteUrl(submittedPhone, quoteMsg),
        mailtoHref: buildMailtoQuoteUrl(submittedEmail, res.trackingCode, submittedProduct, quoteMsg),
      });
      setProductName('');
      setProductUrl('');
      setVariantSpec('');
      setTransactionId('');
      setCustomerNote('');
      onOrderCreated(res.trackingCode);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit pre-order request.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="request-quote" className="py-10 lg:py-14 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Hero Split with Live Animated Air Cargo Corridor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch mb-12">
          <div className="lg:col-span-6 flex flex-col justify-center animate-fade-slide-up">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-4">
              <span className="text-amber-700 font-semibold">BayQube</span>
              <span aria-hidden="true">·</span>
              <span>Global Pre-Order Desk</span>
              <span aria-hidden="true">·</span>
              <span>Direct Air Freight to Dhaka</span>
            </div>
            <h1
              className="font-display font-bold text-slate-900 tracking-tight mb-5"
              style={{
                fontSize: 'clamp(2.15rem, 3.6vw, 3.4rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              Fly any global product straight from{' '}
              <span className="underline decoration-[#FFA500] decoration-4 underline-offset-4">
                USA, UK, Dubai &amp; China
              </span>{' '}
              to Bangladesh.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-7">
              Paste any product link from Amazon, Apple, Best Buy, Noon, or AliExpress. Get one
              locked Taka price covering international air cargo, customs duty, and VAT—book with
              just 50% advance.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-8">
              <button
                type="button"
                onClick={scrollToQuoteForm}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                Calculate Instant Taka Price
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-amber-50 border border-slate-200 hover:border-[#FFA500]/60 rounded-lg transition-colors"
              >
                Explore Global Drops
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-slate-200">
              <div>
                <p className="text-xs text-slate-500 mb-1">USA &amp; UK Air Hub</p>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  12–24 Working Days
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Dubai, China, MY/TH</p>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  7–15 Working Days
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Booking Advance</p>
                <p className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                  50% Advance · No COD
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 animate-fade-slide-up">
            <AirCargoRouteVisualizer
              activeHub={hub}
              pricingConfig={pricingConfig}
              onSelectHub={handleHubChange}
              onStartQuote={scrollToQuoteForm}
            />
          </div>
        </div>

        {/* Interactive A-to-Z Offshore Calculator + Order Form */}
        <div
          ref={formCardRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-24"
        >
          {/* Form Column */}
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Global Product Link &amp; Pre-Order Request
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Paste any store URL or try a 1-click sample below to watch your quote update live.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                Detected: {marketplace}
              </span>
            </div>

            {/* 3-Step Interactive Progress Guide */}
            <div className="grid grid-cols-3 gap-2 mb-5 text-xs">
              <div
                className={`px-3 py-2 rounded-lg border transition-colors ${
                  step1Done
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <span className="font-mono font-semibold">1.</span> Product &amp; Hub
              </div>
              <div
                className={`px-3 py-2 rounded-lg border transition-colors ${
                  step2Done
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <span className="font-mono font-semibold">2.</span> BD Delivery Info
              </div>
              <div className="px-3 py-2 rounded-lg border bg-white border-slate-200 text-slate-600">
                <span className="font-mono font-semibold">3.</span> Lock {advancePercent}% Quote
              </div>
            </div>

            {/* Quick-Test Store Presets */}
            <div className="mb-6">
              <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                Quick-Fill Popular Global Links
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applySamplePreset(preset)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-amber-50 hover:text-amber-900 border border-slate-200 hover:border-[#FFA500] rounded-md transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {createdResult && (
              <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg animate-fade-slide-up">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="text-sm text-emerald-950 space-y-3">
                    <div>
                      <p className="font-semibold">
                        Pre-Order Submitted · Tracking Code:{' '}
                        <span className="font-mono">{createdResult.trackingCode}</span>
                      </p>
                      <p className="text-emerald-800 mt-1">
                        Estimated Total:{' '}
                        <span className="font-mono font-semibold">
                          {formatBdt(createdResult.totalBdt)}
                        </span>{' '}
                        · Advance Due:{' '}
                        <span className="font-mono font-semibold">
                          {formatBdt(createdResult.advanceAmountBdt)}
                        </span>
                        . Track every flight and customs milestone inside Track Orders.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={createdResult.whatsAppHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Send Quote to WhatsApp
                      </a>
                      <a
                        href={createdResult.mailtoHref}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Send Quote to Email
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="mb-6 p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
                {errorMsg}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              {/* Step 1: Global Link & Product */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product Link (Amazon, Apple, Best Buy, AliExpress, Noon, Taobao, etc.)
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={urlInputRef}
                    type="url"
                    value={productUrl}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    placeholder="https://www.amazon.com/dp/..."
                    maxLength={FIELD_LIMITS.productUrlMax}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFA500] focus:border-[#FFA500]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g. Keychron Q1 Pro Mechanical Keyboard"
                    maxLength={FIELD_LIMITS.productNameMax}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Variant / Color / Storage Spec
                  </label>
                  <input
                    type="text"
                    value={variantSpec}
                    onChange={(e) => setVariantSpec(e.target.value)}
                    placeholder="e.g. Carbon Black, Red Switch, 256GB"
                    maxLength={FIELD_LIMITS.variantSpecMax}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
              </div>

              {/* Hub Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Sourcing Origin Hub (Syncs Live Flight Corridor)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1 bg-slate-200/70 rounded-lg">
                  {HUB_REGIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleHubChange(item)}
                      className={`px-2 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        hub === item
                          ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as OriginCurrency)}
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  >
                    {ORIGIN_CURRENCIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Listed Price *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={foreignPrice}
                    onChange={(e) => setForeignPrice(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Est. Weight (kg)
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="100"
                    step="0.1"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Customs Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Customer & Delivery Details */}
              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    maxLength={FIELD_LIMITS.customerNameMax}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    WhatsApp / Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+880 17XX-XXXXXX"
                    maxLength={FIELD_LIMITS.customerPhoneMax}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Delivery Zone / Pickup Hub
                  </label>
                  <select
                    value={deliveryDistrict}
                    onChange={(e) => setDeliveryDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email for Invoice &amp; Tracking
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    maxLength={FIELD_LIMITS.customerEmailMax}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Delivery Address *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House, Road, Block, Area (or write Bashundhara City Shopping Mall Pickup)"
                  maxLength={FIELD_LIMITS.deliveryAddressMax}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                />
              </div>

              {/* Payment Preference + Copyable Accounts */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <PaymentAccountsCard
                  paymentConfig={paymentConfig}
                  selectedMethod={paymentMethod}
                  amountBdt={quote.advanceAmountBdt}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Payment Plan
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setAdvancePercent(50)}
                        className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                          advancePercent === 50
                            ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        50% Advance
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdvancePercent(100)}
                        className={`py-2 text-xs font-semibold rounded-md cursor-pointer ${
                          advancePercent === 100
                            ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        100% Full
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Advance TxID (Optional Now)
                    </label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="Pay after quote or enter TxID"
                      maxLength={FIELD_LIMITS.transactionIdMax}
                      className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Special Sourcing Note (Optional)
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="e.g. Request seller invoice inside box, check voltage 220V"
                  maxLength={FIELD_LIMITS.customerNoteMax}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] shadow-sm disabled:opacity-60 rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                {submitting
                  ? 'Submitting Pre-Order Request...'
                  : user
                  ? `Lock Pre-Order Quote (${formatBdt(quote.totalBdt)})`
                  : `Sign In with Google & Submit Pre-Order (${formatBdt(quote.totalBdt)})`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Right Column: Live All-Inclusive BDT Quote Card + Policies */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="bg-slate-950 text-white border border-slate-800 rounded-xl p-6 sm:p-7 transition-all duration-200">
              <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-800">
                <div>
                  <p className="text-xs text-[#FFA500] font-medium">All-Inclusive Quote Breakdown</p>
                  <h3 className="font-display text-lg font-bold mt-0.5">
                    One Locked Taka Price
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-300">
                  1 {currency} = ৳{quote.exchangeRate}
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    Item Cost ({formatForeign(parseFloat(foreignPrice) || 0, currency)} ×{' '}
                    {parseInt(quantity, 10) || 1})
                  </span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatBdt(quote.baseProductBdt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    {hub} Air Freight &amp; Clearance ({weightKg || 0.5} kg)
                  </span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatBdt(quote.freightBdt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">BD Customs Duty &amp; VAT ({category})</span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatBdt(quote.customsDutyBdt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">
                    Sourcing &amp; Buyer Protection ({pricingConfig.serviceFeePercent}%)
                  </span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatBdt(quote.serviceFeeBdt)}
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-5 border-t border-slate-800">
                <div className="flex items-baseline justify-between mb-3">
                  <span className="text-sm font-medium text-slate-300">Total Delivered BDT</span>
                  <span className="font-mono text-2xl font-bold tabular-nums text-white">
                    {formatBdt(quote.totalBdt)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800/80 text-xs">
                  <div className="bg-slate-900 border border-[#FFA500]/30 rounded-lg p-3">
                    <p className="text-slate-400 mb-1">Due Now ({advancePercent}% Advance)</p>
                    <p className="font-mono text-base font-semibold text-[#FFA500] tabular-nums">
                      {formatBdt(quote.advanceAmountBdt)}
                    </p>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                    <p className="text-slate-400 mb-1">Balance on Delivery</p>
                    <p className="font-mono text-base font-semibold text-slate-100 tabular-nums">
                      {formatBdt(quote.balanceDueBdt)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* PreOrder Policy Checklist */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h4 className="font-display text-sm font-bold text-slate-900">
                BayQube Buyer Guarantee
              </h4>
              <div className="space-y-3 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <Globe className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    <span className="font-semibold text-slate-900">Direct Merchant Purchase:</span>{' '}
                    Ordered with official receipt from {marketplace} ({HUB_ETA_WINDOWS[hub]}).
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    <span className="font-semibold text-slate-900">Advance Terms:</span> 50%
                    advance via bKash, Nagad, Card, or Bank Transfer. Cash on Delivery is not
                    available for international pre-orders.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    <span className="font-semibold text-slate-900">48-Hour Full Refund:</span>{' '}
                    Cancel any pre-order within 48 hours of confirmation for a 100% refund.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    <span className="font-semibold text-slate-900">Dhaka Hub or Nationwide:</span>{' '}
                    Free pickup at Bashundhara City Shopping Mall, Dhaka or doorstep
                    courier across Bangladesh.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
