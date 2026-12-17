import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  LogIn,
  PackageSearch,
  Printer,
  Search,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import {
  DEFAULT_PRICING_CONFIG,
  DEFAULT_STORE_PAYMENT_CONFIG,
  formatBdt,
  formatForeign,
} from '../lib/pricing';
import {
  cancelCustomerPreOrder,
  fetchCustomerOrders,
  fetchPublicTracking,
  submitCustomerAdvancePayment,
} from '../lib/preorderService';
import {
  ACTIVE_PIPELINE_STAGES,
  FIELD_LIMITS,
  OrderTrackingPublic,
  PAYMENT_METHODS,
  PaymentMethod,
  PreOrder,
  StorePaymentConfig,
} from '../types/preorder';
import { CrmInvoiceModal } from './CrmInvoiceModal';
import { PaymentAccountsCard } from './PaymentAccountsCard';

interface OrderTrackingSectionProps {
  initialTrackingCode?: string | null;
  paymentConfig?: StorePaymentConfig;
  usdToBdt?: number;
}

function StatusBadgeText({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    'Quote Requested': 'text-amber-700',
    'Quote Approved': 'text-blue-700',
    'Purchased Overseas': 'text-indigo-700',
    'At Origin Hub': 'text-indigo-700',
    'In Air Transit': 'text-cyan-700',
    'Customs Cleared': 'text-emerald-700',
    Delivered: 'text-emerald-800',
    Cancelled: 'text-rose-700',
  };
  return (
    <span className={`font-semibold text-xs ${colorMap[status] || 'text-slate-700'}`}>
      {status}
    </span>
  );
}

export function OrderTrackingSection({
  initialTrackingCode,
  paymentConfig = DEFAULT_STORE_PAYMENT_CONFIG,
  usdToBdt = DEFAULT_PRICING_CONFIG.usdToBdt,
}: OrderTrackingSectionProps) {
  const { user, authReady, signInWithGoogle } = useFirebase();

  const [searchCode, setSearchCode] = useState(initialTrackingCode || '');
  const [trackingResult, setTrackingResult] = useState<OrderTrackingPublic | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);

  const [myOrders, setMyOrders] = useState<PreOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [actionOrder, setActionOrder] = useState<PreOrder | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<PreOrder | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bKash');
  const [txIdInput, setTxIdInput] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadMyOrders = useCallback(async () => {
    if (!authReady || !user) {
      setMyOrders([]);
      return;
    }
    setOrdersLoading(true);
    try {
      const list = await fetchCustomerOrders(user.uid);
      setMyOrders(list);
    } finally {
      setOrdersLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadMyOrders();
  }, [loadMyOrders]);

  const handleTrackLookup = useCallback(
    async (codeToSearch: string) => {
      const cleaned = codeToSearch.trim().toUpperCase();
      if (!cleaned) return;
      setTrackingLoading(true);
      setTrackingError(null);
      setTrackingResult(null);
      try {
        const res = await fetchPublicTracking(cleaned);
        if (!res) {
          setTrackingError(`No shipment found for tracking code "${cleaned}".`);
        } else {
          setTrackingResult(res);
        }
      } catch (err) {
        setTrackingError(err instanceof Error ? err.message : 'Unable to fetch tracking.');
      } finally {
        setTrackingLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialTrackingCode) {
      setSearchCode(initialTrackingCode);
      void handleTrackLookup(initialTrackingCode);
    }
  }, [initialTrackingCode, handleTrackLookup]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleTrackLookup(searchCode);
  };

  const handleAdvanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionOrder?.id) return;
    setActionBusy(true);
    setActionMsg(null);
    try {
      await submitCustomerAdvancePayment({
        orderId: actionOrder.id,
        paymentMethod: payMethod,
        transactionId: txIdInput,
      });
      setActionOrder(null);
      setTxIdInput('');
      setActionMsg('Advance Transaction ID submitted. Our Dhaka desk will verify it shortly.');
      await loadMyOrders();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Failed to submit payment reference.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelOrder = async (order: PreOrder) => {
    if (!order.id) return;
    setActionBusy(true);
    setActionMsg(null);
    try {
      await cancelCustomerPreOrder({
        orderId: order.id,
        trackingCode: order.trackingCode,
        reason: 'Cancelled by customer within 48h window.',
      });
      setActionMsg(`Order ${order.trackingCode} cancelled.`);
      await loadMyOrders();
      if (trackingResult?.trackingCode === order.trackingCode) {
        void handleTrackLookup(order.trackingCode);
      }
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setActionBusy(false);
    }
  };

  const activeStageIndex = trackingResult
    ? ACTIVE_PIPELINE_STAGES.indexOf(trackingResult.status)
    : -1;

  return (
    <section className="py-12 bg-slate-50 min-h-[75vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Public Tracking Lookup */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-slate-500 mb-1">
              Live International Shipment &amp; Quote Lookup
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
              Track Your Pre-Order
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              Enter your tracking code (e.g. <span className="font-mono">PO-2026-4821AB</span>) to
              check live overseas hub, air transit, and Bangladesh customs milestones.
            </p>

            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
                  placeholder="Enter Tracking Code (PO-2026-...)"
                  maxLength={FIELD_LIMITS.trackingCodeMax}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
                />
              </div>
              <button
                type="submit"
                disabled={trackingLoading}
                className="px-6 py-2.5 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {trackingLoading ? 'Checking...' : 'Track Shipment'}
              </button>
            </form>
          </div>

          {trackingError && (
            <div className="mt-6 p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
              {trackingError}
            </div>
          )}

          {trackingResult && (
            <div className="mt-8 pt-6 border-t border-slate-200 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {trackingResult.trackingCode} · {trackingResult.hub} Hub
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                    {trackingResult.productName}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Current Stage</p>
                  <StatusBadgeText status={trackingResult.status} />
                </div>
              </div>

              {trackingResult.status === 'Cancelled' ? (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-900 flex items-center gap-2">
                  <XCircle className="w-4 h-4 shrink-0" />
                  Order Cancelled — {trackingResult.customerNote || 'Cancelled by request.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {ACTIVE_PIPELINE_STAGES.map((stage, idx) => {
                    const reached = activeStageIndex >= idx;
                    return (
                      <div
                        key={stage}
                        className={`p-3 rounded-lg border text-xs ${
                          reached
                            ? 'bg-amber-50 border-[#FFA500] text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <p className="font-mono text-[11px] mb-1">0{idx + 1}</p>
                        <p className="font-semibold leading-tight">{stage}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500 mb-0.5">Airway Bill / Int&apos;l AWB</p>
                  <p className="font-mono font-medium text-slate-900">
                    {trackingResult.airwayBillNo || 'Pending Dispatch'}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500 mb-0.5">Local Courier Ref</p>
                  <p className="font-mono font-medium text-slate-900">
                    {trackingResult.localCourierRef || 'Pending Dhaka Arrival'}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <p className="text-xs text-slate-500 mb-0.5">Latest Update Note</p>
                  <p className="text-slate-900">
                    {trackingResult.customerNote || 'In active processing queue'}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Signed-In Customer Orders & Advance Payment Portal */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                My Pre-Orders &amp; Invoices
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Submit your 50% advance payment TxID, inspect BDT breakdowns, or cancel within 48 hours.
              </p>
            </div>
            {user && (
              <button
                type="button"
                onClick={() => void loadMyOrders()}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Refresh Orders
              </button>
            )}
          </div>

          {actionMsg && (
            <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-950 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
              {actionMsg}
            </div>
          )}

          {!user ? (
            <div className="py-10 text-center max-w-md mx-auto">
              <PackageSearch className="w-9 h-9 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-900">
                Sign in to view your pre-order invoices and advance payments
              </p>
              <p className="text-xs text-slate-600 mt-1 mb-5">
                Your order history, phone number, and delivery address are securely protected.
              </p>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign In with Google
              </button>
            </div>
          ) : ordersLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-20 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : myOrders.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">No pre-orders yet</p>
              <p className="text-xs text-slate-600 mt-1">
                Submit a global product link or choose a catalog drop to create your first pre-order.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {myOrders.map((order) => {
                const canPay =
                  (order.status === 'Quote Requested' || order.status === 'Quote Approved') &&
                  (order.paymentStatus === 'Unpaid' || order.paymentStatus === 'Advance Submitted');
                const canCancel =
                  order.status === 'Quote Requested' || order.status === 'Quote Approved';

                return (
                  <div
                    key={order.id || order.trackingCode}
                    className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">
                          {order.trackingCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.hub} Hub</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.marketplace}</span>
                        <span aria-hidden="true">·</span>
                        <StatusBadgeText status={order.status} />
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                        {order.productName} ({order.quantity}×)
                      </h3>
                      <p className="text-xs text-slate-600">
                        {order.variantSpec} · Origin:{' '}
                        {formatForeign(order.foreignPrice, order.foreignCurrency)} · Delivery:{' '}
                        {order.deliveryDistrict}
                      </p>
                      {order.productUrl && (
                        <a
                          href={order.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
                        >
                          Source Listing
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-6 shrink-0">
                      <div className="text-left lg:text-right">
                        <p className="text-xs text-slate-500">
                          Total · <span className="font-medium">{order.paymentStatus}</span>
                        </p>
                        <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                          {formatBdt(order.totalBdt)}
                        </p>
                        <p className="font-mono text-xs text-slate-600 tabular-nums">
                          Advance ({order.advancePercent}%): {formatBdt(order.advanceAmountBdt)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Invoice
                        </button>
                        {canPay && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionOrder(order);
                              setPayMethod(order.paymentMethod);
                              setTxIdInput(order.transactionId || '');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            {order.transactionId ? 'Update TxID' : 'Pay Advance'}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleCancelOrder(order)}
                            className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Advance Payment Modal */}
      {actionOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <p className="text-xs font-mono text-slate-500">{actionOrder.trackingCode}</p>
              <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                Submit Advance Payment Reference
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Send <span className="font-mono font-semibold">{formatBdt(actionOrder.advanceAmountBdt)}</span>{' '}
                via bKash/Nagad Merchant or Bank Transfer, then paste your Transaction ID below.
              </p>
            </div>

            <PaymentAccountsCard
              paymentConfig={paymentConfig}
              selectedMethod={payMethod}
              amountBdt={actionOrder.advanceAmountBdt}
            />

            <form onSubmit={(e) => void handleAdvanceSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transaction ID / Reference *
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={FIELD_LIMITS.transactionIdMax}
                  value={txIdInput}
                  onChange={(e) => setTxIdInput(e.target.value)}
                  placeholder="e.g. BKH89A12C45"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActionOrder(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {actionBusy ? 'Saving...' : 'Submit Reference'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CrmInvoiceModal
        order={invoiceOrder}
        usdToBdt={usdToBdt}
        onClose={() => setInvoiceOrder(null)}
      />
    </section>
  );
}
