import {
  CatalogProduct,
  HubRegion,
  OriginCurrency,
  PricingConfig,
  ProductCategory,
  StorePaymentConfig,
} from '../types/preorder';

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  usdToBdt: 123.5,
  gbpToBdt: 158.0,
  aedToBdt: 33.8,
  cnyToBdt: 17.4,
  myrToBdt: 28.2,
  thbToBdt: 3.65,
  usaUkFreightPerKg: 2450,
  regionalFreightPerKg: 1450,
  aliexpressFreightPerKg: 1150,
  serviceFeePercent: 6.5,
  advanceMinPercent: 50,
};

export const DEFAULT_STORE_PAYMENT_CONFIG: StorePaymentConfig = {
  bkashNumber: '',
  bkashType: 'Merchant',
  nagadNumber: '',
  nagadType: 'Merchant',
  bankDetails: '',
  whatsappSupport: '',
};

export const CATEGORY_DUTY_RATES: Record<ProductCategory, number> = {
  'Laptops & Tablets': 0.08,
  'Smartphones': 0.14,
  'Audio & Cameras': 0.11,
  'PC Components': 0.09,
  'Smartwatches & Wearables': 0.1,
  'Gaming & Consoles': 0.12,
  'Fashion & Accessories': 0.15,
  'Beauty & Home': 0.13,
};

export const HUB_ETA_WINDOWS: Record<HubRegion, string> = {
  USA: '12–24 Working Days',
  UK: '12–24 Working Days',
  Dubai: '7–15 Working Days',
  China: '7–15 Working Days',
  'Malaysia/TH': '7–15 Working Days',
  AliExpress: '10–18 Working Days',
};

export const HUB_DEFAULT_CURRENCY: Record<HubRegion, OriginCurrency> = {
  USA: 'USD',
  UK: 'GBP',
  Dubai: 'AED',
  China: 'CNY',
  'Malaysia/TH': 'MYR',
  AliExpress: 'USD',
};

export interface QuoteBreakdown {
  exchangeRate: number;
  baseProductBdt: number;
  freightBdt: number;
  customsDutyBdt: number;
  serviceFeeBdt: number;
  totalBdt: number;
  advanceAmountBdt: number;
  balanceDueBdt: number;
  etaWindow: string;
}

export function getExchangeRate(config: PricingConfig, currency: OriginCurrency): number {
  switch (currency) {
    case 'USD':
      return config.usdToBdt;
    case 'GBP':
      return config.gbpToBdt;
    case 'AED':
      return config.aedToBdt;
    case 'CNY':
      return config.cnyToBdt;
    case 'MYR':
      return config.myrToBdt;
    case 'THB':
      return config.thbToBdt;
  }
}

export function getFreightRatePerKg(config: PricingConfig, hub: HubRegion): number {
  if (hub === 'USA' || hub === 'UK') return config.usaUkFreightPerKg;
  if (hub === 'AliExpress') return config.aliexpressFreightPerKg;
  return config.regionalFreightPerKg;
}

export function calculateOffshoreQuote(params: {
  config: PricingConfig;
  hub: HubRegion;
  currency: OriginCurrency;
  foreignPrice: number;
  quantity: number;
  weightKg: number;
  category: ProductCategory;
  advancePercent: number;
}): QuoteBreakdown {
  const { config, hub, currency, foreignPrice, quantity, weightKg, category, advancePercent } = params;
  const safePrice = Math.max(0, Number.isFinite(foreignPrice) ? foreignPrice : 0);
  const safeQty = Math.max(1, Math.min(50, Math.round(Number.isFinite(quantity) ? quantity : 1)));
  const safeWeight = Math.max(0.1, Math.min(100, Number.isFinite(weightKg) ? weightKg : 0.5));
  const safeAdvancePct = advancePercent === 100 ? 100 : Math.max(50, Math.min(100, advancePercent));

  const exchangeRate = getExchangeRate(config, currency);
  const baseProductBdt = Math.round(safePrice * safeQty * exchangeRate);
  const freightPerKg = getFreightRatePerKg(config, hub);
  const freightBdt = Math.round(safeWeight * safeQty * freightPerKg);
  const dutyRate = CATEGORY_DUTY_RATES[category] ?? 0.1;
  const customsDutyBdt = Math.round(baseProductBdt * dutyRate);
  const serviceFeeBdt = Math.round(baseProductBdt * (config.serviceFeePercent / 100));
  const totalBdt = Math.max(100, baseProductBdt + freightBdt + customsDutyBdt + serviceFeeBdt);
  const advanceAmountBdt = Math.round((totalBdt * safeAdvancePct) / 100);
  const balanceDueBdt = Math.max(0, totalBdt - advanceAmountBdt);

  return {
    exchangeRate,
    baseProductBdt,
    freightBdt,
    customsDutyBdt,
    serviceFeeBdt,
    totalBdt,
    advanceAmountBdt,
    balanceDueBdt,
    etaWindow: HUB_ETA_WINDOWS[hub],
  };
}

export function detectMarketplaceFromUrl(url: string): {
  marketplace: string;
  suggestedHub?: HubRegion;
  suggestedCurrency?: OriginCurrency;
} {
  const lower = url.toLowerCase().trim();
  if (!lower) return { marketplace: 'Global Store' };
  if (lower.includes('amazon.co.uk')) {
    return { marketplace: 'Amazon UK', suggestedHub: 'UK', suggestedCurrency: 'GBP' };
  }
  if (lower.includes('amazon.ae')) {
    return { marketplace: 'Amazon UAE', suggestedHub: 'Dubai', suggestedCurrency: 'AED' };
  }
  if (lower.includes('amazon.com') || lower.includes('amzn.')) {
    return { marketplace: 'Amazon US', suggestedHub: 'USA', suggestedCurrency: 'USD' };
  }
  if (lower.includes('aliexpress.com')) {
    return { marketplace: 'AliExpress', suggestedHub: 'AliExpress', suggestedCurrency: 'USD' };
  }
  if (lower.includes('apple.com/uk')) {
    return { marketplace: 'Apple Store UK', suggestedHub: 'UK', suggestedCurrency: 'GBP' };
  }
  if (lower.includes('apple.com/ae')) {
    return { marketplace: 'Apple Store UAE', suggestedHub: 'Dubai', suggestedCurrency: 'AED' };
  }
  if (lower.includes('apple.com')) {
    return { marketplace: 'Apple Store US', suggestedHub: 'USA', suggestedCurrency: 'USD' };
  }
  if (lower.includes('bestbuy.com')) {
    return { marketplace: 'Best Buy US', suggestedHub: 'USA', suggestedCurrency: 'USD' };
  }
  if (lower.includes('bhphotovideo.com')) {
    return { marketplace: 'B&H Photo US', suggestedHub: 'USA', suggestedCurrency: 'USD' };
  }
  if (lower.includes('newegg.com')) {
    return { marketplace: 'Newegg US', suggestedHub: 'USA', suggestedCurrency: 'USD' };
  }
  if (lower.includes('noon.com')) {
    return { marketplace: 'Noon Dubai', suggestedHub: 'Dubai', suggestedCurrency: 'AED' };
  }
  if (lower.includes('taobao.com') || lower.includes('1688.com') || lower.includes('jd.com')) {
    return { marketplace: 'China Direct', suggestedHub: 'China', suggestedCurrency: 'CNY' };
  }
  if (lower.includes('lazada.com.my') || lower.includes('shopee.com.my')) {
    return { marketplace: 'Malaysia Store', suggestedHub: 'Malaysia/TH', suggestedCurrency: 'MYR' };
  }
  if (lower.includes('lazada.co.th') || lower.includes('shopee.co.th')) {
    return { marketplace: 'Thailand Store', suggestedHub: 'Malaysia/TH', suggestedCurrency: 'THB' };
  }
  try {
    const parsed = new URL(lower.startsWith('http') ? lower : `https://${lower}`);
    return { marketplace: parsed.hostname.replace(/^www\./, '').slice(0, 40) };
  } catch {
    return { marketplace: 'Global Store' };
  }
}

export function generateTrackingCode(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
  return `PO-2026-${randomDigits}${suffix}`;
}

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function bdtToUsd(amountBdt: number, usdToBdt = DEFAULT_PRICING_CONFIG.usdToBdt): number {
  const rate = usdToBdt > 0 ? usdToBdt : DEFAULT_PRICING_CONFIG.usdToBdt;
  return amountBdt / rate;
}

export function formatUsd(amountUsd: number): string {
  const safe = Math.max(0, Number.isFinite(amountUsd) ? amountUsd : 0);
  if (safe > 0 && safe < 100) {
    return `$${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `$${Math.round(safe).toLocaleString('en-US')}`;
}

export function formatForeign(amount: number, currency: OriginCurrency): string {
  const symbols: Record<OriginCurrency, string> = {
    USD: '$',
    GBP: '£',
    AED: 'AED ',
    CNY: '¥',
    MYR: 'RM ',
    THB: '฿',
  };
  return `${symbols[currency]}${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

// Curated starter catalog using our generated high-resolution studio assets
export const SEED_CATALOG_PRODUCTS: CatalogProduct[] = [
  {
    id: 'cat-macbook-pro-14-m4',
    title: 'MacBook Pro 14-inch M4 Pro (24GB / 512GB)',
    brand: 'Apple',
    category: 'Laptops & Tablets',
    hub: 'USA',
    originCurrency: 'USD',
    originPrice: 1999,
    estimatedWeightKg: 2.3,
    allInclusiveBdt: 284500,
    advance50Bdt: 142250,
    deliveryWindow: '12–24 Working Days',
    imageUrl: '/src/assets/images/prod_macbook_m4_1797486171654.jpg',
    sourceUrl: 'https://www.apple.com/shop/buy-mac/macbook-pro',
    specs: 'Space Black · 12-Core CPU · 16-Core GPU · US Keyboard · Sealed Box',
    isActive: true,
  },
  {
    id: 'cat-iphone-16-pro-max',
    title: 'iPhone 16 Pro Max 256GB (Natural Titanium)',
    brand: 'Apple',
    category: 'Smartphones',
    hub: 'Dubai',
    originCurrency: 'AED',
    originPrice: 4899,
    estimatedWeightKg: 0.55,
    allInclusiveBdt: 200500,
    advance50Bdt: 100250,
    deliveryWindow: '7–15 Working Days',
    imageUrl: '/src/assets/images/prod_iphone_pro_1797486173981.jpg',
    sourceUrl: 'https://www.apple.com/ae/shop/buy-iphone/iphone-16-pro',
    specs: 'UAE / Global Physical + eSIM · Factory Unlocked · 1-Yr Official Warranty',
    isActive: true,
  },
  {
    id: 'cat-sony-wh1000xm5',
    title: 'Sony WH-1000XM5 Wireless ANC Headphones',
    brand: 'Sony',
    category: 'Audio & Cameras',
    hub: 'USA',
    originCurrency: 'USD',
    originPrice: 328,
    estimatedWeightKg: 0.75,
    allInclusiveBdt: 49800,
    advance50Bdt: 24900,
    deliveryWindow: '12–24 Working Days',
    imageUrl: '/src/assets/images/prod_sony_xm5_1797486171124.jpg',
    sourceUrl: 'https://www.amazon.com/dp/B09XS7JWHH',
    specs: 'Matte Black · 30hr Battery · Multi-Point Bluetooth · Amazon US Direct',
    isActive: true,
  },
  {
    id: 'cat-rtx-5080-workstation',
    title: 'GeForce RTX 5080 16GB GDDR7 Gaming OC',
    brand: 'NVIDIA Partner',
    category: 'PC Components',
    hub: 'USA',
    originCurrency: 'USD',
    originPrice: 1199,
    estimatedWeightKg: 2.1,
    allInclusiveBdt: 176200,
    advance50Bdt: 88100,
    deliveryWindow: '12–24 Working Days',
    imageUrl: '/src/assets/images/prod_gpu_rtx_1797486172586.jpg',
    sourceUrl: 'https://www.newegg.com/',
    specs: 'Triple-Fan Vapor Chamber · PCIe 5.0 · Newegg / Best Buy Verified',
    isActive: true,
  },
  {
    id: 'cat-watch-ultra-2-titanium',
    title: 'Apple Watch Ultra 2 Titanium + AirPods Pro 2 Bundle',
    brand: 'Apple',
    category: 'Smartwatches & Wearables',
    hub: 'Dubai',
    originCurrency: 'AED',
    originPrice: 3790,
    estimatedWeightKg: 0.65,
    allInclusiveBdt: 150800,
    advance50Bdt: 75400,
    deliveryWindow: '7–15 Working Days',
    imageUrl: '/src/assets/images/prod_watch_ultra_1797486174512.jpg',
    sourceUrl: 'https://www.noon.com/uae-en/',
    specs: '49mm Natural Titanium · Alpine Loop · USB-C AirPods Pro 2 Included',
    isActive: true,
  },
  {
    id: 'cat-fujifilm-kit-aliexpress',
    title: 'Creator Studio Mirrorless & Audio Accessory Kit',
    brand: 'Fujifilm / Ulanzi',
    category: 'Audio & Cameras',
    hub: 'AliExpress',
    originCurrency: 'USD',
    originPrice: 649,
    estimatedWeightKg: 1.4,
    allInclusiveBdt: 95400,
    advance50Bdt: 47700,
    deliveryWindow: '10–18 Working Days',
    imageUrl: '/src/assets/images/hero_offshore_tech_1797486171704.jpg',
    sourceUrl: 'https://www.aliexpress.com/',
    specs: 'Verified Official Store · Customs & Duty Included · Zero Hidden Fees',
    isActive: true,
  },
];
