export type HubRegion = 'USA' | 'UK' | 'Dubai' | 'China' | 'Malaysia/TH' | 'AliExpress';

export type OriginCurrency = 'USD' | 'GBP' | 'AED' | 'CNY' | 'MYR' | 'THB';

export type ProductCategory =
  | 'Laptops & Tablets'
  | 'Smartphones'
  | 'Audio & Cameras'
  | 'PC Components'
  | 'Smartwatches & Wearables'
  | 'Gaming & Consoles'
  | 'Fashion & Accessories'
  | 'Beauty & Home';

export type OrderStatus =
  | 'Quote Requested'
  | 'Quote Approved'
  | 'Purchased Overseas'
  | 'At Origin Hub'
  | 'In Air Transit'
  | 'Customs Cleared'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'bKash' | 'Nagad' | 'Card' | 'Bank Transfer';

export type PaymentStatus =
  | 'Unpaid'
  | 'Advance Submitted'
  | '50% Verified'
  | '100% Paid'
  | 'Refunded';

export const HUB_REGIONS: HubRegion[] = ['USA', 'UK', 'Dubai', 'China', 'Malaysia/TH', 'AliExpress'];

export const ORIGIN_CURRENCIES: OriginCurrency[] = ['USD', 'GBP', 'AED', 'CNY', 'MYR', 'THB'];

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Laptops & Tablets',
  'Smartphones',
  'Audio & Cameras',
  'PC Components',
  'Smartwatches & Wearables',
  'Gaming & Consoles',
  'Fashion & Accessories',
  'Beauty & Home',
];

export const ORDER_STATUSES: OrderStatus[] = [
  'Quote Requested',
  'Quote Approved',
  'Purchased Overseas',
  'At Origin Hub',
  'In Air Transit',
  'Customs Cleared',
  'Delivered',
  'Cancelled',
];

export const ACTIVE_PIPELINE_STAGES: OrderStatus[] = [
  'Quote Requested',
  'Quote Approved',
  'Purchased Overseas',
  'At Origin Hub',
  'In Air Transit',
  'Customs Cleared',
  'Delivered',
];

export const PAYMENT_METHODS: PaymentMethod[] = ['bKash', 'Nagad', 'Card', 'Bank Transfer'];

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'Unpaid',
  'Advance Submitted',
  '50% Verified',
  '100% Paid',
  'Refunded',
];

export const BD_DISTRICTS: string[] = [
  'Dhaka Metro',
  'Bashundhara City Shopping Mall Hub Pickup',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Gazipur',
  'Narayanganj',
  'Cumilla',
  'Barishal',
  'Rangpur',
  'Mymensingh',
];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'aminulislam2025.skz@gmail.com';

// Blueprint maxLength / pattern constants synced with firebase-blueprint.json
export const FIELD_LIMITS = {
  trackingCodeMax: 32,
  customerNameMax: 100,
  customerPhoneMax: 24,
  customerEmailMax: 160,
  deliveryDistrictMax: 60,
  deliveryAddressMax: 300,
  marketplaceMax: 60,
  productUrlMax: 600,
  productNameMax: 160,
  variantSpecMax: 140,
  transactionIdMax: 80,
  supplierOrderRefMax: 80,
  airwayBillNoMax: 80,
  localCourierRefMax: 80,
  customerNoteMax: 400,
  crmInternalNoteMax: 500,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  trackingPattern: /^[A-Z0-9-]+$/,
};

export interface PricingConfig {
  usdToBdt: number;
  gbpToBdt: number;
  aedToBdt: number;
  cnyToBdt: number;
  myrToBdt: number;
  thbToBdt: number;
  usaUkFreightPerKg: number;
  regionalFreightPerKg: number;
  aliexpressFreightPerKg: number;
  serviceFeePercent: number;
  advanceMinPercent: number;
  updatedAt?: unknown;
}

export interface StorePaymentConfig {
  bkashNumber: string;
  bkashType: 'Merchant' | 'Personal' | 'Agent';
  nagadNumber: string;
  nagadType: 'Merchant' | 'Personal';
  bankDetails: string;
  whatsappSupport: string;
  updatedAt?: unknown;
}

export interface CatalogProduct {
  id: string;
  title: string;
  brand: string;
  category: ProductCategory;
  hub: HubRegion;
  originCurrency: OriginCurrency;
  originPrice: number;
  estimatedWeightKg: number;
  allInclusiveBdt: number;
  advance50Bdt: number;
  deliveryWindow: string;
  imageUrl: string;
  sourceUrl: string;
  specs: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PreOrder {
  id?: string;
  trackingCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryDistrict: string;
  deliveryAddress: string;
  hub: HubRegion;
  marketplace: string;
  productUrl: string;
  productName: string;
  variantSpec: string;
  category: ProductCategory;
  quantity: number;
  weightKg: number;
  foreignCurrency: OriginCurrency;
  foreignPrice: number;
  exchangeRate: number;
  freightBdt: number;
  customsDutyBdt: number;
  serviceFeeBdt: number;
  totalBdt: number;
  advancePercent: number;
  advanceAmountBdt: number;
  balanceDueBdt: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  status: OrderStatus;
  supplierOrderRef: string;
  airwayBillNo: string;
  localCourierRef: string;
  customerNote: string;
  crmInternalNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTrackingPublic {
  trackingCode: string;
  orderId: string;
  userId: string;
  productName: string;
  hub: HubRegion;
  status: OrderStatus;
  airwayBillNo: string;
  localCourierRef: string;
  customerNote: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  district?: string;
  address?: string;
  role: 'customer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdminRole = 'owner' | 'manager';

export interface AdminMember {
  uid: string;
  email: string;
  role: AdminRole;
  createdAt?: unknown;
}
