import {
  Calculator,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  Package,
  PackagePlus,
  Pencil,
  Plane,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import {
  HUB_DEFAULT_CURRENCY,
  HUB_ETA_WINDOWS,
  bdtToUsd,
  calculateOffshoreQuote,
  detectMarketplaceFromUrl,
  formatBdt,
  formatForeign,
  formatUsd,
} from '../lib/pricing';
import {
  deleteCatalogProduct,
  fetchAdminMembers,
  fetchAllCrmPreOrders,
  fetchRegisteredUsers,
  removeAdminMember,
  saveAdminMember,
  saveCatalogProduct,
  savePricingConfig,
  saveStorePaymentConfig,
  seedCatalogToFirestore,
  toggleCatalogProductVisibility,
} from '../lib/preorderService';
import {
  buildAutoInvoiceMessage,
  buildCustomerQuoteMessage,
  buildMailtoInvoiceUrl,
  buildMailtoQuoteUrl,
  buildWhatsAppQuoteUrl,
  formatOrderDate,
  getAutoInvoiceNumber,
} from '../lib/quoteDispatch';
import {
  AdminMember,
  AdminRole,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CatalogProduct,
  HUB_REGIONS,
  HubRegion,
  ORDER_STATUSES,
  ORIGIN_CURRENCIES,
  OrderStatus,
  OriginCurrency,
  PRODUCT_CATEGORIES,
  PreOrder,
  PricingConfig,
  ProductCategory,
  StorePaymentConfig,
  UserProfile,
} from '../types/preorder';
import { CrmInvoiceModal } from './CrmInvoiceModal';
import { CrmOrderInspector } from './CrmOrderInspector';

type CrmSection =
  | 'overview'
  | 'quotations'
  | 'followups'
  | 'orders'
  | 'shipments'
  | 'invoices'
  | 'customers'
  | 'catalog'
  | 'team'
  | 'pricing';

type ShipmentFilter = 'all' | 'to_buy' | 'no_tracking' | 'on_way' | 'delivered';
type InvoiceFilter = 'all' | 'unpaid' | 'advance' | 'paid';

interface CrmDashboardProps {
  pricingConfig: PricingConfig;
  paymentConfig: StorePaymentConfig;
  catalogProducts: CatalogProduct[];
  onPricingUpdated: () => Promise<void>;
  onPaymentUpdated: () => Promise<void>;
  onCatalogUpdated: () => Promise<void>;
  onOpenTracking: () => void;
}

const DEFAULT_STUDIO_IMAGE = '/src/assets/images/hero_offshore_tech_1797486171704.jpg';

const STUDIO_IMAGE_PRESETS = [
  { label: 'Laptop', url: '/src/assets/images/prod_macbook_m4_1797486171654.jpg' },
  { label: 'Phone', url: '/src/assets/images/prod_iphone_pro_1797486173981.jpg' },
  { label: 'Audio', url: '/src/assets/images/prod_sony_xm5_1797486171124.jpg' },
  { label: 'GPU / PC', url: '/src/assets/images/prod_gpu_rtx_1797486172586.jpg' },
  { label: 'Watch', url: '/src/assets/images/prod_watch_ultra_1797486174512.jpg' },
  { label: 'Studio', url: DEFAULT_STUDIO_IMAGE },
];

function getShipmentStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'Quote Requested':
    case 'Quote Approved':
      return 0;
    case 'Purchased Overseas':
      return 1;
    case 'At Origin Hub':
      return 2;
    case 'In Air Transit':
      return 3;
    case 'Customs Cleared':
    case 'Delivered':
      return 4;
    default:
      return 0;
  }
}

function getHubEtaLabel(hub: HubRegion, status: OrderStatus): string {
  if (status === 'Delivered') return 'Delivered';
  if (status === 'Customs Cleared') return '1–2d';
  if (status === 'In Air Transit') return '3–6d';
  if (hub === 'Dubai' || hub === 'China' || hub === 'Malaysia/TH') return '7–15d';
  if (hub === 'AliExpress') return '10–18d';
  return '12–24d';
}

function ShipmentRouteTrack({ status }: { status: OrderStatus }) {
  const step = getShipmentStepIndex(status);
  // 4 route milestones: Purchased (1), Hub (2), Air Transit (3), Dhaka Delivered (4)
  return (
    <div className="flex items-center gap-0 w-36" title={status}>
      {[1, 2, 3, 4].map((node, i) => {
        const reached = step >= node;
        const isCurrentPlane = step === node || (step === 0 && node === 1);
        return (
          <React.Fragment key={node}>
            {i > 0 && (
              <div
                className={`h-0.5 flex-1 ${
                  step >= node ? 'bg-[#FFA500]' : 'bg-slate-200'
                }`}
              />
            )}
            {isCurrentPlane && step > 0 && step < 4 ? (
              <span className="w-5 h-5 rounded-full bg-amber-100 border border-[#FFA500] flex items-center justify-center shrink-0">
                <Plane className="w-3 h-3 text-amber-700 fill-amber-500/30 rotate-45" />
              </span>
            ) : (
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  reached
                    ? step === 4 && node === 4
                      ? 'bg-emerald-500'
                      : 'bg-[#FFA500]'
                    : 'bg-slate-200'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function CrmDashboard({
  pricingConfig,
  paymentConfig,
  catalogProducts,
  onPricingUpdated,
  onPaymentUpdated,
  onCatalogUpdated,
  onOpenTracking,
}: CrmDashboardProps) {
  const { user, profile, isAdmin, authReady, signInWithGoogle } = useFirebase();

  const [activeSection, setActiveSection] = useState<CrmSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orders, setOrders] = useState<PreOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [hubFilter, setHubFilter] = useState<'All' | HubRegion>('All');
  const [shipmentFilter, setShipmentFilter] = useState<ShipmentFilter>('all');
  const [invoiceFilter, setInvoiceFilter] = useState<InvoiceFilter>('all');
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // Drawers & Modals
  const [selectedOrder, setSelectedOrder] = useState<PreOrder | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<PreOrder | null>(null);

  // Pricing & Store Payment Editor State
  const [fxForm, setFxForm] = useState<PricingConfig>(pricingConfig);
  const [savingFx, setSavingFx] = useState(false);
  const [paymentForm, setPaymentForm] = useState<StorePaymentConfig>(paymentConfig);
  const [savingPayment, setSavingPayment] = useState(false);
  const [crmNotice, setCrmNotice] = useState<string | null>(null);

  // Catalog Create / Edit State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('Laptops & Tablets');
  const [newHub, setNewHub] = useState<HubRegion>('USA');
  const [newCurrency, setNewCurrency] = useState<OriginCurrency>('USD');
  const [newOriginPrice, setNewOriginPrice] = useState('999');
  const [newWeightKg, setNewWeightKg] = useState('1.5');
  const [newAllBdt, setNewAllBdt] = useState('148000');
  const [newSourceUrl, setNewSourceUrl] = useState('https://www.amazon.com/');
  const [newImageUrl, setNewImageUrl] = useState(DEFAULT_STUDIO_IMAGE);
  const [imagePreviewError, setImagePreviewError] = useState(false);
  const [newSpecs, setNewSpecs] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);
  const [autoCalcBdt, setAutoCalcBdt] = useState(true);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Team & Admin Access State
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [adminUidInput, setAdminUidInput] = useState('');
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminRoleInput, setAdminRoleInput] = useState<AdminRole>('manager');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmRemoveAdminUid, setConfirmRemoveAdminUid] = useState<string | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);

  const isBootstrappedOwner =
    user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    setFxForm(pricingConfig);
  }, [pricingConfig]);

  useEffect(() => {
    setPaymentForm(paymentConfig);
  }, [paymentConfig]);

  const catalogQuotePreview = useMemo(() => {
    return calculateOffshoreQuote({
      config: pricingConfig,
      hub: newHub,
      currency: newCurrency,
      foreignPrice: parseFloat(newOriginPrice) || 0,
      quantity: 1,
      weightKg: parseFloat(newWeightKg) || 0.5,
      category: newCategory,
      advancePercent: pricingConfig.advanceMinPercent || 50,
    });
  }, [pricingConfig, newHub, newCurrency, newOriginPrice, newWeightKg, newCategory]);

  useEffect(() => {
    if (autoCalcBdt && (parseFloat(newOriginPrice) || 0) > 0) {
      setNewAllBdt(String(catalogQuotePreview.totalBdt));
    }
  }, [autoCalcBdt, catalogQuotePreview.totalBdt, newOriginPrice]);

  const loadCrmOrders = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoadingOrders(true);
    try {
      const list = await fetchAllCrmPreOrders();
      setOrders(list);
    } finally {
      setLoadingOrders(false);
    }
  }, [authReady, user, isAdmin]);

  const loadTeamDirectory = useCallback(async () => {
    if (!authReady || !user || !isAdmin) return;
    setLoadingTeam(true);
    try {
      const [adminsList, usersList] = await Promise.all([
        fetchAdminMembers(),
        fetchRegisteredUsers(),
      ]);
      setAdminMembers(adminsList);
      setRegisteredUsers(usersList);
    } finally {
      setLoadingTeam(false);
    }
  }, [authReady, user, isAdmin]);

  useEffect(() => {
    void loadCrmOrders();
    void loadTeamDirectory();
  }, [loadCrmOrders, loadTeamDirectory]);

  const kpis = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'Cancelled');
    const pipelineBdt = active.reduce((acc, o) => acc + (o.totalBdt || 0), 0);
    const pendingQuotes = orders.filter((o) => o.status === 'Quote Requested').length;
    const followUpsCount = orders.filter(
      (o) =>
        o.status !== 'Cancelled' &&
        (o.status === 'Quote Approved' || o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Advance Submitted')
    ).length;
    const collectedAdvanceBdt = active
      .filter((o) => o.paymentStatus === '50% Verified' || o.paymentStatus === '100% Paid')
      .reduce(
        (acc, o) =>
          acc + (o.paymentStatus === '100% Paid' ? o.totalBdt : o.advanceAmountBdt),
        0
      );
    const balanceDueBdt = active.reduce((acc, o) => acc + (o.balanceDueBdt || 0), 0);

    // Shipment metrics
    const toBuyOrders = active.filter(
      (o) =>
        o.status === 'Quote Approved' &&
        (o.paymentStatus === '50% Verified' || o.paymentStatus === '100% Paid')
    );
    const noTrackingOrders = active.filter(
      (o) =>
        ['Purchased Overseas', 'At Origin Hub', 'In Air Transit'].includes(o.status) &&
        !o.airwayBillNo?.trim()
    );
    const onTheWayOrders = active.filter((o) =>
      ['Purchased Overseas', 'At Origin Hub', 'In Air Transit', 'Customs Cleared'].includes(o.status)
    );
    const deliveredOrders = active.filter((o) => o.status === 'Delivered');

    return {
      totalCount: orders.length,
      activeCount: active.length,
      pipelineBdt,
      pendingQuotes,
      followUpsCount,
      collectedAdvanceBdt,
      balanceDueBdt,
      toBuyCount: toBuyOrders.length,
      noTrackingCount: noTrackingOrders.length,
      onTheWayCount: onTheWayOrders.length,
      deliveredCount: deliveredOrders.length,
    };
  }, [orders]);

  const quotationOrders = useMemo(
    () => orders.filter((o) => o.status === 'Quote Requested'),
    [orders]
  );

  const followUpOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'Cancelled' &&
          (o.status === 'Quote Approved' ||
            o.paymentStatus === 'Unpaid' ||
            o.paymentStatus === 'Advance Submitted')
      ),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (hubFilter !== 'All' && o.hub !== hubFilter) return false;
      if (!q) return true;
      return (
        o.trackingCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.marketplace.toLowerCase().includes(q)
      );
    });
  }, [orders, searchTerm, statusFilter, hubFilter]);

  const shipmentOrders = useMemo(() => {
    const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
    switch (shipmentFilter) {
      case 'to_buy':
        return nonCancelled.filter(
          (o) =>
            o.status === 'Quote Approved' &&
            (o.paymentStatus === '50% Verified' || o.paymentStatus === '100% Paid')
        );
      case 'no_tracking':
        return nonCancelled.filter(
          (o) =>
            ['Purchased Overseas', 'At Origin Hub', 'In Air Transit'].includes(o.status) &&
            !o.airwayBillNo?.trim()
        );
      case 'on_way':
        return nonCancelled.filter((o) =>
          ['Purchased Overseas', 'At Origin Hub', 'In Air Transit', 'Customs Cleared'].includes(
            o.status
          )
        );
      case 'delivered':
        return nonCancelled.filter((o) => o.status === 'Delivered');
      default:
        return nonCancelled.filter((o) => o.status !== 'Quote Requested');
    }
  }, [orders, shipmentFilter]);

  const invoiceOrders = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    return orders
      .filter((o) => o.status !== 'Cancelled')
      .filter((o) => {
        if (invoiceFilter === 'unpaid') {
          return o.paymentStatus === 'Unpaid' || o.paymentStatus === 'Advance Submitted';
        }
        if (invoiceFilter === 'advance') {
          return o.paymentStatus === '50% Verified';
        }
        if (invoiceFilter === 'paid') {
          return o.paymentStatus === '100% Paid';
        }
        return true;
      })
      .filter((o) => {
        if (!q) return true;
        const inv = getAutoInvoiceNumber(o.trackingCode).toLowerCase();
        return (
          inv.includes(q) ||
          o.trackingCode.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.productName.toLowerCase().includes(q)
        );
      });
  }, [orders, invoiceFilter, invoiceSearch]);

  const customersSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        email: string;
        district: string;
        orderCount: number;
        totalSpendBdt: number;
        balanceDueBdt: number;
      }
    >();
    for (const o of orders) {
      const key = o.customerPhone || o.customerEmail || o.userId;
      const existing = map.get(key);
      if (existing) {
        existing.orderCount += 1;
        if (o.status !== 'Cancelled') {
          existing.totalSpendBdt += o.totalBdt;
          existing.balanceDueBdt += o.balanceDueBdt;
        }
      } else {
        map.set(key, {
          key,
          name: o.customerName,
          phone: o.customerPhone,
          email: o.customerEmail,
          district: o.deliveryDistrict,
          orderCount: 1,
          totalSpendBdt: o.status === 'Cancelled' ? 0 : o.totalBdt,
          balanceDueBdt: o.status === 'Cancelled' ? 0 : o.balanceDueBdt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSpendBdt - a.totalSpendBdt);
  }, [orders]);

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFx(true);
    setCrmNotice(null);
    try {
      await savePricingConfig(fxForm);
      await onPricingUpdated();
      setCrmNotice('Live FX rates & air freight fees updated across the storefront.');
    } finally {
      setSavingFx(false);
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    setCrmNotice(null);
    try {
      await saveStorePaymentConfig(paymentForm);
      await onPaymentUpdated();
      setCrmNotice('bKash, Nagad, Bank & WhatsApp support details updated for customers.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleSeedCatalog = async () => {
    setSavingCatalog(true);
    setCrmNotice(null);
    try {
      await seedCatalogToFirestore();
      await onCatalogUpdated();
      setCrmNotice('Starter global drops synced to Firestore catalog.');
    } finally {
      setSavingCatalog(false);
    }
  };

  const resetCatalogForm = () => {
    setEditingProductId(null);
    setNewTitle('');
    setNewBrand('');
    setNewCategory('Laptops & Tablets');
    setNewHub('USA');
    setNewCurrency('USD');
    setNewOriginPrice('999');
    setNewWeightKg('1.5');
    setNewSourceUrl('https://www.amazon.com/');
    setNewImageUrl(DEFAULT_STUDIO_IMAGE);
    setImagePreviewError(false);
    setNewSpecs('');
    setNewIsActive(true);
    setAutoCalcBdt(true);
  };

  const handleEditCatalogItem = (item: CatalogProduct) => {
    setEditingProductId(item.id);
    setNewTitle(item.title);
    setNewBrand(item.brand);
    setNewCategory(item.category);
    setNewHub(item.hub);
    setNewCurrency(item.originCurrency);
    setNewOriginPrice(String(item.originPrice));
    setNewWeightKg(String(item.estimatedWeightKg));
    setNewAllBdt(String(item.allInclusiveBdt));
    setNewSourceUrl(item.sourceUrl || 'https://bayqube.com');
    setNewImageUrl(item.imageUrl || DEFAULT_STUDIO_IMAGE);
    setImagePreviewError(false);
    setNewSpecs(item.specs || '');
    setNewIsActive(item.isActive !== false);
    setAutoCalcBdt(false);
    setConfirmDeleteId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveCatalogProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBrand.trim()) return;
    setSavingCatalog(true);
    setCrmNotice(null);
    try {
      const total = Math.max(100, parseInt(newAllBdt, 10) || catalogQuotePreview.totalBdt || 10000);
      const isNew = !editingProductId;
      await saveCatalogProduct(
        {
          id: editingProductId || `cat-${Date.now()}`,
          title: newTitle.trim(),
          brand: newBrand.trim(),
          category: newCategory,
          hub: newHub,
          originCurrency: newCurrency,
          originPrice: Math.max(0.01, parseFloat(newOriginPrice) || 100),
          estimatedWeightKg: Math.max(0.05, parseFloat(newWeightKg) || 1),
          allInclusiveBdt: total,
          advance50Bdt: Math.round(total / 2),
          deliveryWindow: HUB_ETA_WINDOWS[newHub],
          imageUrl: newImageUrl.trim() || DEFAULT_STUDIO_IMAGE,
          sourceUrl: newSourceUrl.trim() || 'https://bayqube.com',
          specs: newSpecs.trim() || 'Verified BayQube Global Drop · Sealed Box',
          isActive: newIsActive,
        },
        isNew
      );
      resetCatalogForm();
      await onCatalogUpdated();
      setCrmNotice(
        isNew
          ? 'New pre-order item published to Global Drops.'
          : 'Catalog product updated and synced to Global Drops.'
      );
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleToggleVisibility = async (item: CatalogProduct) => {
    setTogglingId(item.id);
    setCrmNotice(null);
    try {
      await toggleCatalogProductVisibility(item);
      await onCatalogUpdated();
      setCrmNotice(
        item.isActive === false
          ? `"${item.title}" is now visible on Global Drops.`
          : `"${item.title}" hidden from storefront.`
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteCatalogItem = async (productId: string) => {
    setSavingCatalog(true);
    setCrmNotice(null);
    try {
      await deleteCatalogProduct(productId);
      if (editingProductId === productId) {
        resetCatalogForm();
      }
      setConfirmDeleteId(null);
      await onCatalogUpdated();
      setCrmNotice('Product removed from Global Drops.');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBootstrappedOwner) return;
    setTeamError(null);
    setCrmNotice(null);
    const uid = adminUidInput.trim();
    const email = adminEmailInput.trim().toLowerCase();
    if (!uid || !email || !email.includes('@')) {
      setTeamError('Select a signed-in user or enter a valid Gmail and Firebase UID.');
      return;
    }
    setSavingAdmin(true);
    try {
      await saveAdminMember({ uid, email, role: adminRoleInput });
      setAdminUidInput('');
      setAdminEmailInput('');
      setAdminRoleInput('manager');
      await loadTeamDirectory();
      setCrmNotice(`CRM access (${adminRoleInput}) granted to ${email}.`);
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Could not grant admin access.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleToggleAdminRole = async (member: AdminMember) => {
    if (!isBootstrappedOwner) return;
    setSavingAdmin(true);
    setTeamError(null);
    setCrmNotice(null);
    const nextRole: AdminRole = member.role === 'owner' ? 'manager' : 'owner';
    try {
      await saveAdminMember({
        uid: member.uid,
        email: member.email,
        role: nextRole,
      });
      await loadTeamDirectory();
      setCrmNotice(`Updated ${member.email} role to ${nextRole}.`);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (member: AdminMember) => {
    if (!isBootstrappedOwner) return;
    setSavingAdmin(true);
    setTeamError(null);
    setCrmNotice(null);
    try {
      await removeAdminMember(member.uid);
      setConfirmRemoveAdminUid(null);
      await loadTeamDirectory();
      setCrmNotice(`Revoked CRM access for ${member.email}.`);
    } finally {
      setSavingAdmin(false);
    }
  };

  const candidateUsers = useMemo(() => {
    const adminUids = new Set(adminMembers.map((a) => a.uid));
    const q = userSearch.trim().toLowerCase();
    return registeredUsers
      .filter(
        (u) =>
          u.email.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          !adminUids.has(u.uid)
      )
      .filter((u) => {
        if (!q) return true;
        return (
          u.email.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
        );
      });
  }, [registeredUsers, adminMembers, userSearch]);

  const selectSection = (section: CrmSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  if (!user) {
    return (
      <section className="py-16 bg-slate-50 min-h-[75vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Database className="w-8 h-8 text-amber-600 mx-auto mb-3" />
          <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
            BayQube CRM Control
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Sign in with your authorized Google account ({BOOTSTRAPPED_ADMIN_EMAIL}) to manage
            pre-order quotes, shipments, auto-invoices, and live FX rules.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center justify-center gap-2 w-full px-5 py-2.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign In with Google
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="py-16 bg-slate-50 min-h-[75vh] flex items-center justify-center px-4">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto mb-3" />
          <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
            Staff CRM Access Required
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            Signed in as <span className="font-mono font-medium">{user.email}</span>. Full CRM
            administration is restricted to authorized store operators.
          </p>
          <button
            type="button"
            onClick={onOpenTracking}
            className="px-5 py-2.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer"
          >
            Go to My Orders &amp; Tracking
          </button>
        </div>
      </section>
    );
  }

  const sidebarItems: Array<{
    group?: string;
    items: Array<{
      id: CrmSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }>;
  }> = [
    {
      items: [{ id: 'overview', label: 'Overview', icon: LayoutGrid }],
    },
    {
      group: 'Daily work',
      items: [
        { id: 'quotations', label: 'Quotations', icon: Calculator, badge: kpis.pendingQuotes },
        { id: 'followups', label: 'Follow-ups', icon: Clock, badge: kpis.followUpsCount },
        { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: kpis.totalCount },
        { id: 'shipments', label: 'Shipments', icon: Truck, badge: kpis.onTheWayCount },
      ],
    },
    {
      group: 'Records',
      items: [
        { id: 'invoices', label: 'Invoices', icon: FileText, badge: kpis.activeCount },
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'catalog', label: 'Catalog', icon: PackagePlus },
      ],
    },
    {
      group: 'Manage',
      items: [
        { id: 'team', label: 'Team & Admins', icon: ShieldCheck, badge: adminMembers.length + 1 },
        { id: 'pricing', label: 'FX & Pricing', icon: Settings },
      ],
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-4 py-5 border-b border-slate-800/80 flex items-center gap-3">
        <span className="w-9 h-9 rounded-lg bg-[#FFA500] text-slate-950 flex items-center justify-center shrink-0">
          <Plane className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-white truncate">BayQube</p>
          <p className="text-[11px] text-slate-400 truncate">Pre-Order Control</p>
        </div>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {sidebarItems.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {section.group && (
              <p className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
                {section.group}
              </p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#FFA500]/15 text-[#FFA500] border border-[#FFA500]/30'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#FFA500]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded tabular-nums ${
                        active
                          ? 'bg-[#FFA500] text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Staff Card */}
      <div className="p-3 border-t border-slate-800/80">
        <div className="px-3 py-2.5 rounded-lg bg-slate-900/90 border border-slate-800">
          <p className="text-xs font-semibold text-white truncate">
            {profile?.displayName || user.displayName || 'Store Owner'}
          </p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">Owner · {user.email}</p>
        </div>
      </div>
    </div>
  );

  return (
    <section className="bg-slate-50 min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row">
      {/* Desktop Dark Sidebar */}
      <aside className="hidden lg:block w-64 bg-slate-950 text-slate-200 shrink-0 border-r border-slate-800">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Bar & Drawer */}
      <div className="lg:hidden bg-slate-950 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-[#FFA500] text-slate-950 flex items-center justify-center">
            <Plane className="w-4 h-4" />
          </span>
          <span className="font-display text-sm font-bold">BayQube Control</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 border border-slate-700 rounded-lg cursor-pointer"
        >
          <Menu className="w-4 h-4 text-[#FFA500]" />
          Menu
        </button>
      </div>

      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-slate-950 text-slate-200 h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Close CRM menu"
            onClick={() => setMobileNavOpen(false)}
            className="flex-1 bg-slate-950/50"
          />
        </div>
      )}

      {/* Main Workspace Viewport */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
        {crmNotice && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {crmNotice}
          </div>
        )}

        {/* OVERVIEW */}
        {activeSection === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">Overview</h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  live snapshot of quotes, pre-orders, air shipments, and auto-invoices
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadCrmOrders()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                Sync Orders
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Active Pipeline</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {formatBdt(kpis.pipelineBdt)}
                </p>
                <p className="text-xs font-mono text-slate-500 mt-1">
                  {formatUsd(bdtToUsd(kpis.pipelineBdt, pricingConfig.usdToBdt))} USD ·{' '}
                  {kpis.activeCount} orders
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Quotes Pending Review</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {kpis.pendingQuotes}
                </p>
                <p className="text-xs text-slate-500 mt-1">confirm BDT quote &amp; dispatch</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Verified Advance Paid</p>
                <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatBdt(kpis.collectedAdvanceBdt)}
                </p>
                <p className="text-xs text-slate-500 mt-1">cleared bKash / Nagad / Bank</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Balance Receivable</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {formatBdt(kpis.balanceDueBdt)}
                </p>
                <p className="text-xs text-slate-500 mt-1">due upon Dhaka arrival</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Actionable Quotations Box */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      Quotations Waiting Dispatch
                    </h2>
                    <p className="text-xs text-slate-500">lock quote and send via WhatsApp/Email</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('quotations')}
                    className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {quotationOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    All pending quote requests have been reviewed.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {quotationOrders.slice(0, 5).map((order) => (
                      <div
                        key={order.id || order.trackingCode}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {order.productName}
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {order.trackingCode} · {order.customerName} · {formatBdt(order.totalBdt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shrink-0 cursor-pointer"
                        >
                          Quote
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Latest Auto-Generated Invoices Box */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      Recent Auto-Invoices
                    </h2>
                    <p className="text-xs text-slate-500">auto-generated on every booking</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('invoices')}
                    className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                  >
                    All invoices
                  </button>
                </div>
                {invoiceOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Invoices appear automatically as soon as customers submit a pre-order.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {invoiceOrders.slice(0, 5).map((order) => (
                      <div
                        key={order.id || order.trackingCode}
                        className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-bold text-slate-900">
                            {getAutoInvoiceNumber(order.trackingCode)}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {order.customerName} · {formatBdt(order.totalBdt)} ({order.paymentStatus})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Invoice
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* QUOTATIONS & FOLLOW-UPS QUEUES */}
        {(activeSection === 'quotations' || activeSection === 'followups') && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  {activeSection === 'quotations' ? 'Quotations' : 'Follow-ups'}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeSection === 'quotations'
                    ? 'new custom link and drop requests awaiting fixed BDT confirmation'
                    : 'approved orders waiting for advance payment verification or follow-up'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadCrmOrders()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                Sync
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {(activeSection === 'quotations' ? quotationOrders : followUpOrders).length === 0 ? (
                <div className="p-12 text-center">
                  <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-900">Queue is clear</p>
                  <p className="text-xs text-slate-500 mt-1">
                    No pre-orders currently waiting in this queue.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4 text-right">Total (BDT / USD)</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4 text-right">Quick Dispatch &amp; Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {(activeSection === 'quotations' ? quotationOrders : followUpOrders).map(
                        (order) => {
                          const msg = buildCustomerQuoteMessage({
                            trackingCode: order.trackingCode,
                            customerName: order.customerName,
                            productName: order.productName,
                            quantity: order.quantity,
                            hub: order.hub,
                            foreignPrice: order.foreignPrice,
                            foreignCurrency: order.foreignCurrency,
                            totalBdt: order.totalBdt,
                            advancePercent: order.advancePercent,
                            advanceAmountBdt: order.advanceAmountBdt,
                            balanceDueBdt: order.balanceDueBdt,
                            status: order.status,
                          });
                          return (
                            <tr
                              key={order.id || order.trackingCode}
                              className="hover:bg-slate-50 transition-colors"
                            >
                              <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                {order.trackingCode}
                              </td>
                              <td className="py-3.5 px-4 max-w-[260px]">
                                <p className="font-medium text-slate-900 truncate">
                                  {order.productName}
                                </p>
                                <p className="text-slate-500 truncate">
                                  {order.hub} · {formatForeign(order.foreignPrice, order.foreignCurrency)}
                                </p>
                              </td>
                              <td className="py-3.5 px-4">
                                <p className="font-medium text-slate-900">{order.customerName}</p>
                                <p className="font-mono text-slate-500">{order.customerPhone}</p>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                                <p className="font-semibold text-slate-900">
                                  {formatBdt(order.totalBdt)}
                                </p>
                                <p className="text-slate-500">
                                  {formatUsd(bdtToUsd(order.totalBdt, pricingConfig.usdToBdt))}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-semibold text-amber-700">
                                  {order.paymentStatus}
                                </span>
                                {order.transactionId && (
                                  <p className="font-mono text-[11px] text-slate-500">
                                    {order.transactionId}
                                  </p>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={buildWhatsAppQuoteUrl(order.customerPhone, msg)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                                    title="Send quote on WhatsApp"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={buildMailtoQuoteUrl(
                                      order.customerEmail,
                                      order.trackingCode,
                                      order.productName,
                                      msg
                                    )}
                                    className="p-1.5 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md"
                                    title="Send quote via Email"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => setInvoiceOrder(order)}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                                  >
                                    Invoice
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedOrder(order)}
                                    className="px-2.5 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-md cursor-pointer"
                                  >
                                    Manage
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SHIPMENTS VIEW (Modeled after reference dashboard + #FFA500 air route bar) */}
        {activeSection === 'shipments' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Shipments</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                what is arriving, what still needs an airway bill, and what is waiting to be bought
              </p>
            </div>

            {/* 4 Clean Summary Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1.5">In air transit &amp; active</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {kpis.onTheWayCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">flying to Dhaka hub</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1.5">Delivered to customer</p>
                <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {kpis.deliveredCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">completed orders</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1.5">No tracking number</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {kpis.noTrackingCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">bought or shipped without AWB</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1.5">Paid, waiting to be bought</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {kpis.toBuyCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">buy these first</p>
              </div>
            </div>

            {/* Segmented Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'Everything' },
                  { id: 'to_buy', label: 'To buy', count: kpis.toBuyCount },
                  { id: 'no_tracking', label: 'No tracking', count: kpis.noTrackingCount },
                  { id: 'on_way', label: 'On the way', count: kpis.onTheWayCount },
                  { id: 'delivered', label: 'Delivered', count: kpis.deliveredCount },
                ] as const
              ).map((tab) => {
                const active = shipmentFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setShipmentFilter(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-slate-950 text-[#FFA500] border-slate-950'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {'count' in tab && (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${
                          active ? 'bg-[#FFA500]/20 text-[#FFA500]' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Shipments Table with Route Visualization */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-900">
                  {shipmentFilter === 'on_way'
                    ? 'Everything on the way'
                    : shipmentFilter === 'to_buy'
                    ? 'Paid orders ready to buy'
                    : shipmentFilter === 'no_tracking'
                    ? 'Missing Airway Bill'
                    : shipmentFilter === 'delivered'
                    ? 'Completed deliveries'
                    : 'All active shipments'}
                </p>
                <span className="text-xs text-slate-500 font-mono">
                  {shipmentOrders.length} orders
                </span>
              </div>

              {shipmentOrders.length === 0 ? (
                <div className="p-12 text-center text-xs text-slate-500">
                  No shipments match this filter right now.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <th className="py-3 px-4">Order</th>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">ETA</th>
                        <th className="py-3 px-4">Tracking</th>
                        <th className="py-3 px-4">Route</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {shipmentOrders.map((order) => (
                        <tr
                          key={order.id || order.trackingCode}
                          onClick={() => setSelectedOrder(order)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {order.trackingCode}
                          </td>
                          <td className="py-3.5 px-4 max-w-[280px]">
                            <p className="font-medium text-slate-900 truncate">
                              {order.productName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {order.hub} · {order.status}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                            {order.customerName}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-mono text-[11px] font-semibold">
                              {getHubEtaLabel(order.hub, order.status)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                            {order.airwayBillNo || 'none'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <ShipmentRouteTrack status={order.status} />
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedOrder(order);
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                            >
                              Update
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* AUTO-GENERATED INVOICES VIEW */}
        {activeSection === 'invoices' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Auto-Generated Invoices
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  every pre-order automatically generates an itemized BDT &amp; USD invoice ready for PDF print or dispatch
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Invoices Generated</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {kpis.activeCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Total Invoiced Value</p>
                <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {formatBdt(kpis.pipelineBdt)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Collected Advance</p>
                <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatBdt(kpis.collectedAdvanceBdt)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500 mb-1">Balance Receivable</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums">
                  {formatBdt(kpis.balanceDueBdt)}
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Invoices' },
                      { id: 'unpaid', label: 'Due / Unpaid' },
                      { id: 'advance', label: '50% Advance Paid' },
                      { id: 'paid', label: '100% Paid' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInvoiceFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        invoiceFilter === tab.id
                          ? 'bg-slate-950 text-[#FFA500]'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Search INV-PO-, customer..."
                    className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              {invoiceOrders.length === 0 ? (
                <div className="p-12 text-center">
                  <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-900">No matching invoices</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <th className="py-3 px-4">Invoice #</th>
                        <th className="py-3 px-4">Issued</th>
                        <th className="py-3 px-4">Customer &amp; Item</th>
                        <th className="py-3 px-4 text-right">Total (BDT / USD)</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {invoiceOrders.map((order) => {
                        const invMsg = buildAutoInvoiceMessage(order);
                        return (
                          <tr
                            key={order.id || order.trackingCode}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                              <p className="font-bold text-slate-900">
                                {getAutoInvoiceNumber(order.trackingCode)}
                              </p>
                              <p className="text-[11px] text-slate-500">{order.trackingCode}</p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                              {formatOrderDate(order.createdAt)}
                            </td>
                            <td className="py-3.5 px-4 max-w-[260px]">
                              <p className="font-semibold text-slate-900 truncate">
                                {order.customerName}
                              </p>
                              <p className="text-slate-500 truncate">{order.productName}</p>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                              <p className="font-semibold text-slate-900">
                                {formatBdt(order.totalBdt)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {formatUsd(bdtToUsd(order.totalBdt, pricingConfig.usdToBdt))} · Due:{' '}
                                {formatBdt(order.balanceDueBdt)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  order.paymentStatus === '100% Paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : order.paymentStatus === '50% Verified'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                <CreditCard className="w-3 h-3" />
                                {order.paymentStatus}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <a
                                  href={buildWhatsAppQuoteUrl(order.customerPhone, invMsg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md"
                                  title="Send invoice on WhatsApp"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                                <a
                                  href={buildMailtoInvoiceUrl(order, invMsg)}
                                  className="p-1.5 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md"
                                  title="Email invoice"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => setInvoiceOrder(order)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-md cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  View / Print
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ORDERS PIPELINE VIEW */}
        {activeSection === 'orders' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Orders</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                complete pre-order ledger across every marketplace and Bangladesh delivery hub
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search tracking code, customer, phone..."
                      className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'All' | OrderStatus)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="All">All Stages</option>
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={hubFilter}
                    onChange={(e) => setHubFilter(e.target.value as 'All' | HubRegion)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  >
                    <option value="All">All Hubs</option>
                    {HUB_REGIONS.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void loadCrmOrders()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer self-start"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                  Sync
                </button>
              </div>

              {loadingOrders ? (
                <div className="p-6 space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-11 bg-slate-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="p-12 text-center">
                  <p className="text-sm font-semibold text-slate-900">
                    No pre-orders match your current filter
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    New quotes submitted from the Pre-Order Link form appear here in real time.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <th className="py-3 px-4">Tracking</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Product &amp; Hub</th>
                        <th className="py-3 px-4 text-right">Total BDT</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4">Stage</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredOrders.map((order) => (
                        <tr
                          key={order.id || order.trackingCode}
                          onClick={() => setSelectedOrder(order)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {order.trackingCode}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{order.customerName}</p>
                            <p className="font-mono text-slate-500">{order.customerPhone}</p>
                          </td>
                          <td className="py-3 px-4 max-w-[260px]">
                            <p className="font-medium text-slate-900 truncate">
                              {order.productName}
                            </p>
                            <p className="text-slate-500 truncate">
                              {order.hub} · {order.marketplace} ·{' '}
                              {formatForeign(order.foreignPrice, order.foreignCurrency)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            <p className="font-semibold text-slate-900">
                              {formatBdt(order.totalBdt)}
                            </p>
                            <p className="text-slate-500">Due: {formatBdt(order.balanceDueBdt)}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-800">{order.paymentStatus}</p>
                            <p className="text-slate-500 font-mono">
                              {order.paymentMethod}
                              {order.transactionId ? ` · ${order.transactionId}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-semibold text-amber-700">
                            {order.status}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInvoiceOrder(order);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                              >
                                Invoice
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedOrder(order);
                                }}
                                className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-md cursor-pointer"
                              >
                                Manage
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS DIRECTORY */}
        {activeSection === 'customers' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Customers</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                customer accounts, order history, and outstanding balances
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {customersSummary.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-600">
                  No customer records yet. Customers are added automatically when pre-orders arrive.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">District</th>
                        <th className="py-3 px-4 text-right">Orders</th>
                        <th className="py-3 px-4 text-right">Total Value</th>
                        <th className="py-3 px-4 text-right">Balance Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {customersSummary.map((c) => (
                        <tr
                          key={c.key}
                          onClick={() => {
                            setSearchTerm(c.phone || c.name);
                            selectSection('orders');
                          }}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{c.name}</p>
                            <p className="text-slate-500">{c.email}</p>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700">{c.phone}</td>
                          <td className="py-3 px-4 text-slate-700">{c.district}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                            {c.orderCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatBdt(c.totalSpendBdt)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                            {formatBdt(c.balanceDueBdt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CATALOG MANAGER */}
        {activeSection === 'catalog' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Catalog</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                publish, edit, hide, or remove products listed on your Global Drops storefront
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      {editingProductId ? 'Edit Global Drop' : 'Add Curated Global Drop'}
                    </h2>
                    {editingProductId && (
                      <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                        Updating existing storefront listing
                      </p>
                    )}
                  </div>
                  {editingProductId ? (
                    <button
                      type="button"
                      onClick={resetCatalogForm}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel Edit
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingCatalog}
                      onClick={() => void handleSeedCatalog()}
                      className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md cursor-pointer"
                    >
                      Sync Default Drops
                    </button>
                  )}
                </div>

                <form onSubmit={(e) => void handleSaveCatalogProduct(e)} className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Product Title *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g. MacBook Air M4 13-inch (16GB / 256GB)"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Brand *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={newBrand}
                        onChange={(e) => setNewBrand(e.target.value)}
                        placeholder="e.g. Apple"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Category
                      </label>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                      >
                        {PRODUCT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Source Store Link (Auto-detects hub when pasted)
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      value={newSourceUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSourceUrl(val);
                        const detected = detectMarketplaceFromUrl(val);
                        if (detected.suggestedHub) {
                          setNewHub(detected.suggestedHub);
                        }
                        if (detected.suggestedCurrency) {
                          setNewCurrency(detected.suggestedCurrency);
                        }
                      }}
                      placeholder="https://www.amazon.com/dp/..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Origin Hub
                      </label>
                      <select
                        value={newHub}
                        onChange={(e) => {
                          const hub = e.target.value as HubRegion;
                          setNewHub(hub);
                          setNewCurrency(HUB_DEFAULT_CURRENCY[hub]);
                        }}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                      >
                        {HUB_REGIONS.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Currency
                      </label>
                      <select
                        value={newCurrency}
                        onChange={(e) => setNewCurrency(e.target.value as OriginCurrency)}
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                      >
                        {ORIGIN_CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Foreign Price
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={newOriginPrice}
                        onChange={(e) => setNewOriginPrice(e.target.value)}
                        placeholder="999"
                        className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoCalcBdt}
                          onChange={(e) => setAutoCalcBdt(e.target.checked)}
                          className="rounded border-slate-300 text-amber-600 focus:ring-[#FFA500]"
                        />
                        Auto-calculate from live FX &amp; Freight
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setNewAllBdt(String(catalogQuotePreview.totalBdt));
                          setAutoCalcBdt(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-amber-800 bg-amber-100/80 hover:bg-amber-100 rounded cursor-pointer"
                      >
                        <Calculator className="w-3 h-3" />
                        Recalc
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Weight (kg)
                        </label>
                        <input
                          type="number"
                          min="0.1"
                          max="100"
                          step="0.1"
                          value={newWeightKg}
                          onChange={(e) => setNewWeightKg(e.target.value)}
                          placeholder="1.5"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          All-Inclusive BDT
                        </label>
                        <input
                          type="number"
                          min="100"
                          value={newAllBdt}
                          onChange={(e) => {
                            setAutoCalcBdt(false);
                            setNewAllBdt(e.target.value);
                          }}
                          placeholder="148000"
                          className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-semibold text-slate-900"
                        />
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 font-mono flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-200/80">
                      <span>
                        Card USD:{' '}
                        {formatUsd(
                          bdtToUsd(
                            parseInt(newAllBdt, 10) || catalogQuotePreview.totalBdt,
                            pricingConfig.usdToBdt
                          )
                        )}
                      </span>
                      <span className="font-semibold text-amber-700">
                        50% Adv:{' '}
                        {formatBdt(
                          Math.round(
                            (parseInt(newAllBdt, 10) || catalogQuotePreview.totalBdt) / 2
                          )
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                    <div className="flex items-start gap-3">
                      <div className="w-20 h-16 rounded-lg border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                        {newImageUrl && !imagePreviewError ? (
                          <img
                            src={newImageUrl}
                            alt="Preview"
                            referrerPolicy="no-referrer"
                            onError={() => setImagePreviewError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Product Image URL (or pick studio photo below)
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          value={newImageUrl}
                          onChange={(e) => {
                            setNewImageUrl(e.target.value);
                            setImagePreviewError(false);
                          }}
                          placeholder="https://... or studio asset path"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5">
                      {STUDIO_IMAGE_PRESETS.map((preset) => {
                        const active = newImageUrl === preset.url;
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => {
                              setNewImageUrl(preset.url);
                              setImagePreviewError(false);
                            }}
                            className={`group text-center rounded-md p-0.5 border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#FFA500] bg-amber-50'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                            title={`Use ${preset.label} studio photo`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              className="w-full h-9 object-cover rounded"
                            />
                            <span className="block text-[10px] font-medium text-slate-600 truncate mt-0.5">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Specs &amp; Variant Summary
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={newSpecs}
                      onChange={(e) => setNewSpecs(e.target.value)}
                      placeholder="e.g. Midnight · 16GB RAM · 256GB SSD · US Keyboard · Sealed Box"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newIsActive}
                      onChange={(e) => setNewIsActive(e.target.checked)}
                      className="rounded border-slate-300 text-amber-600 focus:ring-[#FFA500]"
                    />
                    Visible to customers on Global Drops storefront
                  </label>

                  <button
                    type="submit"
                    disabled={savingCatalog}
                    className="w-full py-2.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {savingCatalog
                      ? 'Saving...'
                      : editingProductId
                        ? 'Save Product Changes'
                        : 'Publish to Global Drops'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Storefront Catalog ({catalogProducts.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {catalogProducts.filter((p) => p.isActive !== false).length} visible ·{' '}
                      {catalogProducts.filter((p) => p.isActive === false).length} hidden
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingCatalog}
                    onClick={() => void handleSeedCatalog()}
                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    Restore Default 6 Drops
                  </button>
                </div>

                <div className="divide-y divide-slate-200">
                  {catalogProducts.map((item) => {
                    const isHidden = item.isActive === false;
                    const isEditing = editingProductId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                          isEditing ? 'bg-amber-50/70' : isHidden ? 'bg-slate-50/80 opacity-80' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <img
                            src={item.imageUrl || DEFAULT_STUDIO_IMAGE}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-16 h-14 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="font-medium text-slate-700">{item.brand}</span>
                              <span>·</span>
                              <span>{item.hub}</span>
                              <span>·</span>
                              <span>{item.deliveryWindow}</span>
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                                  isHidden
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {isHidden ? 'Hidden' : 'Live'}
                              </span>
                            </div>
                            <p className="font-semibold text-sm text-slate-900 truncate mt-0.5">
                              {item.title}
                            </p>
                            <p className="font-mono text-xs text-slate-700 tabular-nums mt-0.5">
                              {formatUsd(bdtToUsd(item.allInclusiveBdt, pricingConfig.usdToBdt))}{' '}
                              ({formatBdt(item.allInclusiveBdt)}) ·{' '}
                              {formatForeign(item.originPrice, item.originCurrency)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            disabled={togglingId === item.id}
                            onClick={() => void handleToggleVisibility(item)}
                            title={isHidden ? 'Show on storefront' : 'Hide from storefront'}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            {isHidden ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Show
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Hide
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditCatalogItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>

                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={savingCatalog}
                                onClick={() => void handleDeleteCatalogItem(item.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="Delete product"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FX & PRICING RULES */}
        {activeSection === 'pricing' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">FX &amp; Pricing</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                live currency conversion rates, air cargo per-kg freight, and buyer protection fee
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl">
              <form onSubmit={(e) => void handleSavePricing(e)} className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {(
                    [
                      ['usdToBdt', 'USD → BDT'],
                      ['gbpToBdt', 'GBP → BDT'],
                      ['aedToBdt', 'AED → BDT'],
                      ['cnyToBdt', 'CNY → BDT'],
                      ['myrToBdt', 'MYR → BDT'],
                      ['thbToBdt', 'THB → BDT'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {label}
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        value={fxForm[field]}
                        onChange={(e) =>
                          setFxForm((prev) => ({
                            ...prev,
                            [field]: parseFloat(e.target.value) || 1,
                          }))
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      USA / UK Freight (৳/kg)
                    </label>
                    <input
                      type="number"
                      value={fxForm.usaUkFreightPerKg}
                      onChange={(e) =>
                        setFxForm((prev) => ({
                          ...prev,
                          usaUkFreightPerKg: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Dubai / China / MY Freight (৳/kg)
                    </label>
                    <input
                      type="number"
                      value={fxForm.regionalFreightPerKg}
                      onChange={(e) =>
                        setFxForm((prev) => ({
                          ...prev,
                          regionalFreightPerKg: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      AliExpress Freight (৳/kg)
                    </label>
                    <input
                      type="number"
                      value={fxForm.aliexpressFreightPerKg}
                      onChange={(e) =>
                        setFxForm((prev) => ({
                          ...prev,
                          aliexpressFreightPerKg: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Service &amp; Protection Fee (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={fxForm.serviceFeePercent}
                      onChange={(e) =>
                        setFxForm((prev) => ({
                          ...prev,
                          serviceFeePercent: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Minimum Advance (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={fxForm.advanceMinPercent}
                      onChange={(e) =>
                        setFxForm((prev) => ({
                          ...prev,
                          advanceMinPercent: parseInt(e.target.value, 10) || 50,
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingFx}
                  className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {savingFx ? 'Saving Configuration...' : 'Save Live Pricing Rules'}
                </button>
              </form>
            </div>

            {/* Payment Accounts & WhatsApp Support Desk */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl">
              <div className="mb-5">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Payment Accounts &amp; WhatsApp Support Desk
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shown with 1-click Copy on checkout drawers &amp; Track Orders so customers know where to send 50% advance.
                </p>
              </div>

              <form onSubmit={(e) => void handleSavePaymentConfig(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      bKash Number
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={paymentForm.bkashNumber}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({ ...prev, bkashNumber: e.target.value }))
                      }
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      bKash Type
                    </label>
                    <select
                      value={paymentForm.bkashType}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({
                          ...prev,
                          bkashType: e.target.value as StorePaymentConfig['bkashType'],
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="Merchant">Merchant (Payment)</option>
                      <option value="Personal">Personal (Send Money)</option>
                      <option value="Agent">Agent (Cash Out)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nagad Number
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={paymentForm.nagadNumber}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({ ...prev, nagadNumber: e.target.value }))
                      }
                      placeholder="017XXXXXXXX"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nagad Type
                    </label>
                    <select
                      value={paymentForm.nagadType}
                      onChange={(e) =>
                        setPaymentForm((prev) => ({
                          ...prev,
                          nagadType: e.target.value as StorePaymentConfig['nagadType'],
                        }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="Merchant">Merchant</option>
                      <option value="Personal">Personal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank Transfer Details (A/C Name, Number, Bank, Branch / Routing)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={paymentForm.bankDetails}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, bankDetails: e.target.value }))
                    }
                    placeholder="Primeway Solution Ltd. · City Bank Gulshan · A/C 1403XXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp Customer Support Number
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={paymentForm.whatsappSupport}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, whatsappSupport: e.target.value }))
                    }
                    placeholder="+8801XXXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Powers the floating WhatsApp Help button for all storefront shoppers.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {savingPayment ? 'Saving Accounts...' : 'Save Payment & Support Details'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TEAM & ADMIN ACCESS */}
        {activeSection === 'team' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Team &amp; Admin Access
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  grant or revoke BayQube CRM console access for your staff members
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadTeamDirectory()}
                disabled={loadingTeam}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingTeam ? 'animate-spin' : ''}`} />
                Refresh Users
              </button>
            </div>

            {teamError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs">
                {teamError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Grant Access Form */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#FFA500]/15 text-amber-700 flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-900">
                      Add CRM Admin / Staff
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Ask your staff member to click Sign In once on BayQube, then pick them below.
                    </p>
                  </div>
                </div>

                {!isBootstrappedOwner ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                    Only the primary owner (<span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>)
                    can grant or remove CRM admin permissions.
                  </div>
                ) : (
                  <>
                    {/* Quick Pick from Registered Google Users */}
                    <div className="space-y-2">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Quick-Pick Signed-In User ({candidateUsers.length})
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Filter by Gmail or name..."
                          className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>

                      <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 bg-slate-50/50">
                        {candidateUsers.length === 0 ? (
                          <p className="p-3 text-[11px] text-slate-500 text-center">
                            No pending signed-in users found. Ask them to sign in once on the storefront, or enter UID below.
                          </p>
                        ) : (
                          candidateUsers.map((u) => {
                            const selected = adminUidInput === u.uid;
                            return (
                              <button
                                key={u.uid}
                                type="button"
                                onClick={() => {
                                  setAdminUidInput(u.uid);
                                  setAdminEmailInput(u.email);
                                  setTeamError(null);
                                }}
                                className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  selected ? 'bg-amber-50' : 'hover:bg-white'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-slate-900 truncate">
                                    {u.displayName}
                                  </p>
                                  <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                                    selected
                                      ? 'bg-[#FFA500] text-slate-950'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {selected ? 'Selected' : 'Select'}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <form onSubmit={(e) => void handleGrantAdmin(e)} className="space-y-3 pt-2 border-t border-slate-200">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Staff Gmail Address
                        </label>
                        <input
                          type="email"
                          required
                          maxLength={160}
                          value={adminEmailInput}
                          onChange={(e) => setAdminEmailInput(e.target.value)}
                          placeholder="staff@gmail.com"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Firebase User UID
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={128}
                          value={adminUidInput}
                          onChange={(e) => setAdminUidInput(e.target.value)}
                          placeholder="Auto-filled when you pick a user above"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          CRM Role
                        </label>
                        <select
                          value={adminRoleInput}
                          onChange={(e) => setAdminRoleInput(e.target.value as AdminRole)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="manager">Manager (Orders, Quotes, Invoices, Catalog)</option>
                          <option value="owner">Co-Owner (Full CRM Access)</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        disabled={savingAdmin}
                        className="w-full py-2.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        {savingAdmin ? 'Granting Access...' : 'Grant CRM Admin Access'}
                      </button>
                    </form>
                  </>
                )}
              </div>

              {/* Right: Active Team Roster */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Authorized CRM Team ({adminMembers.length + 1})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Only Google accounts listed here can open the BayQube CRM console
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {/* Primary Bootstrapped Owner (Immutable) */}
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50/40">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {BOOTSTRAPPED_ADMIN_EMAIL}
                        </p>
                        <span className="px-2 py-0.5 rounded bg-slate-950 text-[#FFA500] text-[10px] font-bold">
                          Primary Owner
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Protected root account · Full control over orders, pricing &amp; team permissions
                      </p>
                    </div>
                  </div>

                  {adminMembers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No additional staff admins added yet.
                    </div>
                  ) : (
                    adminMembers.map((member) => (
                      <div
                        key={member.uid}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-sm text-slate-900 truncate">
                              {member.email}
                            </p>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${
                                member.role === 'owner'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {member.role}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-slate-500 mt-0.5 truncate">
                            UID: {member.uid}
                          </p>
                        </div>

                        {isBootstrappedOwner && (
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              disabled={savingAdmin}
                              onClick={() => void handleToggleAdminRole(member)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer disabled:opacity-50"
                            >
                              {member.role === 'owner' ? 'Set Manager' : 'Set Owner'}
                            </button>

                            {confirmRemoveAdminUid === member.uid ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={savingAdmin}
                                  onClick={() => void handleRemoveAdmin(member)}
                                  className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveAdminUid(null)}
                                  className="px-2 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveAdminUid(member.uid)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <CrmOrderInspector
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onSaved={() => void loadCrmOrders()}
        onOpenInvoice={(ord) => setInvoiceOrder(ord)}
      />

      <CrmInvoiceModal
        order={invoiceOrder}
        usdToBdt={pricingConfig.usdToBdt}
        onClose={() => setInvoiceOrder(null)}
      />
    </section>
  );
}
