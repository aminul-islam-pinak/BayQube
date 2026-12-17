import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  DEFAULT_PRICING_CONFIG,
  DEFAULT_STORE_PAYMENT_CONFIG,
  SEED_CATALOG_PRODUCTS,
  generateTrackingCode,
} from './pricing';
import {
  AdminMember,
  AdminRole,
  CatalogProduct,
  FIELD_LIMITS,
  HubRegion,
  OrderStatus,
  OrderTrackingPublic,
  OriginCurrency,
  PaymentMethod,
  PaymentStatus,
  PreOrder,
  PricingConfig,
  ProductCategory,
  StorePaymentConfig,
  UserProfile,
} from '../types/preorder';

function sanitizeStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function makeOrderId(): string {
  const rand = Math.random().toString(36).substring(2, 8);
  return `ord_${Date.now()}_${rand}`;
}

export async function fetchPricingConfig(): Promise<PricingConfig> {
  const path = 'settings/pricing_config';
  try {
    const snap = await getDoc(doc(db, 'settings', 'pricing_config'));
    if (snap.exists()) {
      return snap.data() as PricingConfig;
    }
    return DEFAULT_PRICING_CONFIG;
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

export async function savePricingConfig(config: PricingConfig): Promise<void> {
  const path = 'settings/pricing_config';
  try {
    await setDoc(doc(db, 'settings', 'pricing_config'), {
      usdToBdt: Number(config.usdToBdt),
      gbpToBdt: Number(config.gbpToBdt),
      aedToBdt: Number(config.aedToBdt),
      cnyToBdt: Number(config.cnyToBdt),
      myrToBdt: Number(config.myrToBdt),
      thbToBdt: Number(config.thbToBdt),
      usaUkFreightPerKg: Number(config.usaUkFreightPerKg),
      regionalFreightPerKg: Number(config.regionalFreightPerKg),
      aliexpressFreightPerKg: Number(config.aliexpressFreightPerKg),
      serviceFeePercent: Number(config.serviceFeePercent),
      advanceMinPercent: Number(config.advanceMinPercent),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStorePaymentConfig(): Promise<StorePaymentConfig> {
  try {
    const snap = await getDoc(doc(db, 'store_settings', 'store_payment'));
    if (snap.exists()) {
      return snap.data() as StorePaymentConfig;
    }
    return DEFAULT_STORE_PAYMENT_CONFIG;
  } catch {
    return DEFAULT_STORE_PAYMENT_CONFIG;
  }
}

export async function saveStorePaymentConfig(config: StorePaymentConfig): Promise<void> {
  const path = 'store_settings/store_payment';
  try {
    await setDoc(doc(db, 'store_settings', 'store_payment'), {
      bkashNumber: sanitizeStr(config.bkashNumber, 30),
      bkashType: config.bkashType || 'Merchant',
      nagadNumber: sanitizeStr(config.nagadNumber, 30),
      nagadType: config.nagadType || 'Merchant',
      bankDetails: sanitizeStr(config.bankDetails, 240),
      whatsappSupport: sanitizeStr(config.whatsappSupport, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCatalogProducts(): Promise<CatalogProduct[]> {
  const path = 'catalog_products';
  try {
    const q = query(collection(db, path), limit(40));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_CATALOG_PRODUCTS;
    }
    return snap.docs.map((d) => d.data() as CatalogProduct);
  } catch {
    return SEED_CATALOG_PRODUCTS;
  }
}

export async function ensureCatalogSeededIfEmpty(): Promise<void> {
  const path = 'catalog_products';
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(1)));
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const item of SEED_CATALOG_PRODUCTS) {
      const ref = doc(db, path, item.id);
      batch.set(ref, {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedCatalogToFirestore(): Promise<void> {
  const path = 'catalog_products';
  try {
    const batch = writeBatch(db);
    for (const item of SEED_CATALOG_PRODUCTS) {
      const ref = doc(db, path, item.id);
      batch.set(ref, {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCatalogProduct(product: CatalogProduct, isNew: boolean): Promise<void> {
  const safeId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `catalog_products/${safeId}`;
  try {
    await ensureCatalogSeededIfEmpty();
    const ref = doc(db, 'catalog_products', safeId);
    const payload = {
      title: sanitizeStr(product.title, 140),
      brand: sanitizeStr(product.brand, 60),
      category: product.category,
      hub: product.hub,
      originCurrency: product.originCurrency,
      originPrice: Math.max(0.01, Number(product.originPrice) || 1),
      estimatedWeightKg: Math.max(0.05, Number(product.estimatedWeightKg) || 0.5),
      allInclusiveBdt: Math.max(100, Math.round(Number(product.allInclusiveBdt) || 1000)),
      advance50Bdt: Math.max(50, Math.round(Number(product.advance50Bdt) || 500)),
      deliveryWindow: sanitizeStr(product.deliveryWindow, 60),
      imageUrl: sanitizeStr(product.imageUrl, 500),
      sourceUrl: sanitizeStr(product.sourceUrl, 500),
      specs: sanitizeStr(product.specs, 300),
      isActive: Boolean(product.isActive),
    };

    const existingSnap = isNew ? null : await getDoc(ref);
    if (isNew || !existingSnap?.exists()) {
      await setDoc(ref, {
        ...payload,
        id: safeId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleCatalogProductVisibility(product: CatalogProduct): Promise<void> {
  await saveCatalogProduct(
    {
      ...product,
      isActive: product.isActive === false,
    },
    false
  );
}

export async function deleteCatalogProduct(productId: string): Promise<void> {
  const path = `catalog_products/${productId}`;
  try {
    await ensureCatalogSeededIfEmpty();
    await deleteDoc(doc(db, 'catalog_products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreatePreOrderInput {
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
  transactionId: string;
  customerNote: string;
}

export async function createPreOrderAtomic(
  input: CreatePreOrderInput
): Promise<{ orderId: string; trackingCode: string }> {
  const orderId = makeOrderId();
  const trackingCode = generateTrackingCode();
  const cleanTx = sanitizeStr(input.transactionId, FIELD_LIMITS.transactionIdMax);
  const paymentStatus: PaymentStatus =
    cleanTx.length >= 4 ? 'Advance Submitted' : 'Unpaid';

  const preOrderDoc: PreOrder = {
    trackingCode,
    userId: input.userId,
    customerName: sanitizeStr(input.customerName, FIELD_LIMITS.customerNameMax),
    customerPhone: sanitizeStr(input.customerPhone, FIELD_LIMITS.customerPhoneMax),
    customerEmail: sanitizeStr(input.customerEmail, FIELD_LIMITS.customerEmailMax),
    deliveryDistrict: sanitizeStr(input.deliveryDistrict, FIELD_LIMITS.deliveryDistrictMax),
    deliveryAddress: sanitizeStr(input.deliveryAddress, FIELD_LIMITS.deliveryAddressMax),
    hub: input.hub,
    marketplace: sanitizeStr(input.marketplace, FIELD_LIMITS.marketplaceMax) || 'Global Store',
    productUrl: sanitizeStr(input.productUrl, FIELD_LIMITS.productUrlMax) || 'https://bayqube.com',
    productName: sanitizeStr(input.productName, FIELD_LIMITS.productNameMax),
    variantSpec: sanitizeStr(input.variantSpec, FIELD_LIMITS.variantSpecMax),
    category: input.category,
    quantity: Math.max(1, Math.min(50, Math.round(input.quantity))),
    weightKg: Math.max(0.1, Math.min(100, Number(input.weightKg))),
    foreignCurrency: input.foreignCurrency,
    foreignPrice: Math.max(1, Number(input.foreignPrice)),
    exchangeRate: Number(input.exchangeRate),
    freightBdt: Math.max(0, Math.round(input.freightBdt)),
    customsDutyBdt: Math.max(0, Math.round(input.customsDutyBdt)),
    serviceFeeBdt: Math.max(0, Math.round(input.serviceFeeBdt)),
    totalBdt: Math.max(1, Math.round(input.totalBdt)),
    advancePercent: input.advancePercent === 100 ? 100 : 50,
    advanceAmountBdt: Math.max(0, Math.round(input.advanceAmountBdt)),
    balanceDueBdt: Math.max(0, Math.round(input.balanceDueBdt)),
    paymentMethod: input.paymentMethod,
    paymentStatus,
    transactionId: cleanTx,
    status: 'Quote Requested',
    supplierOrderRef: '',
    airwayBillNo: '',
    localCourierRef: '',
    customerNote: sanitizeStr(input.customerNote, FIELD_LIMITS.customerNoteMax),
    crmInternalNote: '',
  };

  const trackingDoc: OrderTrackingPublic = {
    trackingCode,
    orderId,
    userId: input.userId,
    productName: preOrderDoc.productName,
    hub: preOrderDoc.hub,
    status: 'Quote Requested',
    airwayBillNo: '',
    localCourierRef: '',
    customerNote: preOrderDoc.customerNote,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'preorders', orderId), {
      ...preOrderDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'order_tracking', trackingCode), {
      ...trackingDoc,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { orderId, trackingCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `preorders/${orderId}`);
  }
}

export async function fetchCustomerOrders(userId: string): Promise<PreOrder[]> {
  const path = 'preorders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      limit(50)
    );
    const snap = await getDocs(q);
    const orders = snap.docs.map((d) => ({ id: d.id, ...(d.data() as PreOrder) }));
    return orders.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicTracking(
  rawCode: string
): Promise<OrderTrackingPublic | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code || !FIELD_LIMITS.trackingPattern.test(code) || code.length < 4 || code.length > 32) {
    return null;
  }
  const path = `order_tracking/${code}`;
  try {
    const snap = await getDoc(doc(db, 'order_tracking', code));
    if (!snap.exists()) return null;
    return snap.data() as OrderTrackingPublic;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitCustomerAdvancePayment(params: {
  orderId: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
}): Promise<void> {
  const path = `preorders/${params.orderId}`;
  const cleanTx = sanitizeStr(params.transactionId, FIELD_LIMITS.transactionIdMax);
  if (cleanTx.length < 4) {
    throw new Error('Transaction ID must be at least 4 characters.');
  }
  try {
    await updateDoc(doc(db, 'preorders', params.orderId), {
      paymentMethod: params.paymentMethod,
      paymentStatus: 'Advance Submitted',
      transactionId: cleanTx,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelCustomerPreOrder(params: {
  orderId: string;
  trackingCode: string;
  reason: string;
}): Promise<void> {
  const path = `preorders/${params.orderId}`;
  const note = sanitizeStr(params.reason || 'Cancelled by customer within 48h window.', FIELD_LIMITS.customerNoteMax);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'preorders', params.orderId), {
      status: 'Cancelled',
      customerNote: note,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'order_tracking', params.trackingCode), {
      status: 'Cancelled',
      customerNote: note,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllCrmPreOrders(): Promise<PreOrder[]> {
  const path = 'preorders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as PreOrder) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdatePreOrder(
  orderId: string,
  updates: {
    productName: string;
    hub: HubRegion;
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
    trackingCode: string;
    userId: string;
  }
): Promise<void> {
  const path = `preorders/${orderId}`;
  try {
    const batch = writeBatch(db);
    const cleanProductName = sanitizeStr(updates.productName, FIELD_LIMITS.productNameMax);
    const cleanAwb = sanitizeStr(updates.airwayBillNo, FIELD_LIMITS.airwayBillNoMax);
    const cleanCourier = sanitizeStr(updates.localCourierRef, FIELD_LIMITS.localCourierRefMax);
    const cleanCustomerNote = sanitizeStr(updates.customerNote, FIELD_LIMITS.customerNoteMax);

    batch.update(doc(db, 'preorders', orderId), {
      productName: cleanProductName,
      hub: updates.hub,
      foreignPrice: Number(updates.foreignPrice),
      exchangeRate: Number(updates.exchangeRate),
      freightBdt: Math.max(0, Math.round(updates.freightBdt)),
      customsDutyBdt: Math.max(0, Math.round(updates.customsDutyBdt)),
      serviceFeeBdt: Math.max(0, Math.round(updates.serviceFeeBdt)),
      totalBdt: Math.max(1, Math.round(updates.totalBdt)),
      advancePercent: updates.advancePercent === 100 ? 100 : 50,
      advanceAmountBdt: Math.max(0, Math.round(updates.advanceAmountBdt)),
      balanceDueBdt: Math.max(0, Math.round(updates.balanceDueBdt)),
      paymentMethod: updates.paymentMethod,
      paymentStatus: updates.paymentStatus,
      transactionId: sanitizeStr(updates.transactionId, FIELD_LIMITS.transactionIdMax),
      status: updates.status,
      supplierOrderRef: sanitizeStr(updates.supplierOrderRef, FIELD_LIMITS.supplierOrderRefMax),
      airwayBillNo: cleanAwb,
      localCourierRef: cleanCourier,
      customerNote: cleanCustomerNote,
      crmInternalNote: sanitizeStr(updates.crmInternalNote, FIELD_LIMITS.crmInternalNoteMax),
      updatedAt: serverTimestamp(),
    });

    batch.set(
      doc(db, 'order_tracking', updates.trackingCode),
      {
        trackingCode: updates.trackingCode,
        orderId,
        userId: updates.userId,
        productName: cleanProductName,
        hub: updates.hub,
        status: updates.status,
        airwayBillNo: cleanAwb,
        localCourierRef: cleanCourier,
        customerNote: cleanCustomerNote,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeletePreOrder(orderId: string, trackingCode: string): Promise<void> {
  const path = `preorders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'preorders', orderId));
    batch.delete(doc(db, 'order_tracking', trackingCode));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminMembers(): Promise<AdminMember[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchRegisteredUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAdminMember(params: {
  uid: string;
  email: string;
  role: AdminRole;
}): Promise<void> {
  const cleanUid = sanitizeStr(params.uid, 128);
  const cleanEmail = sanitizeStr(params.email, 160).toLowerCase();
  if (!FIELD_LIMITS.idPattern.test(cleanUid)) {
    throw new Error('Invalid Firebase User UID format.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      role: params.role === 'owner' ? 'owner' : 'manager',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeAdminMember(uid: string): Promise<void> {
  const cleanUid = sanitizeStr(uid, 128);
  const path = `admins/${cleanUid}`;
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
