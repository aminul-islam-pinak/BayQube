import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  MessageCircle,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { formatBdt, formatForeign } from '../lib/pricing';
import { adminDeletePreOrder, adminUpdatePreOrder } from '../lib/preorderService';
import {
  buildCustomerQuoteMessage,
  buildMailtoQuoteUrl,
  buildWhatsAppQuoteUrl,
} from '../lib/quoteDispatch';
import {
  FIELD_LIMITS,
  HUB_REGIONS,
  HubRegion,
  ORDER_STATUSES,
  OrderStatus,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentMethod,
  PaymentStatus,
  PreOrder,
} from '../types/preorder';

interface CrmOrderInspectorProps {
  order: PreOrder | null;
  onClose: () => void;
  onSaved: () => void;
  onOpenInvoice?: (order: PreOrder) => void;
}

export function CrmOrderInspector({
  order,
  onClose,
  onSaved,
  onOpenInvoice,
}: CrmOrderInspectorProps) {
  const [productName, setProductName] = useState('');
  const [hub, setHub] = useState<HubRegion>('USA');
  const [foreignPrice, setForeignPrice] = useState(0);
  const [exchangeRate, setExchangeRate] = useState(123.5);
  const [freightBdt, setFreightBdt] = useState(0);
  const [customsDutyBdt, setCustomsDutyBdt] = useState(0);
  const [serviceFeeBdt, setServiceFeeBdt] = useState(0);
  const [advancePercent, setAdvancePercent] = useState<50 | 100>(50);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Unpaid');
  const [transactionId, setTransactionId] = useState('');
  const [status, setStatus] = useState<OrderStatus>('Quote Requested');
  const [supplierOrderRef, setSupplierOrderRef] = useState('');
  const [airwayBillNo, setAirwayBillNo] = useState('');
  const [localCourierRef, setLocalCourierRef] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [crmInternalNote, setCrmInternalNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      setProductName(order.productName);
      setHub(order.hub);
      setForeignPrice(order.foreignPrice);
      setExchangeRate(order.exchangeRate);
      setFreightBdt(order.freightBdt);
      setCustomsDutyBdt(order.customsDutyBdt);
      setServiceFeeBdt(order.serviceFeeBdt);
      setAdvancePercent(order.advancePercent === 100 ? 100 : 50);
      setPaymentMethod(order.paymentMethod);
      setPaymentStatus(order.paymentStatus);
      setTransactionId(order.transactionId || '');
      setStatus(order.status);
      setSupplierOrderRef(order.supplierOrderRef || '');
      setAirwayBillNo(order.airwayBillNo || '');
      setLocalCourierRef(order.localCourierRef || '');
      setCustomerNote(order.customerNote || '');
      setCrmInternalNote(order.crmInternalNote || '');
      setSavedBanner(false);
      setErrorMsg(null);
    }
  }, [order]);

  if (!order) return null;

  const baseBdt = Math.round(foreignPrice * order.quantity * exchangeRate);
  const totalBdt = Math.max(
    1,
    baseBdt + Math.round(freightBdt) + Math.round(customsDutyBdt) + Math.round(serviceFeeBdt)
  );
  const advanceAmountBdt = Math.round((totalBdt * advancePercent) / 100);
  const balanceDueBdt =
    paymentStatus === '100% Paid'
      ? 0
      : paymentStatus === '50% Verified'
      ? Math.max(0, totalBdt - advanceAmountBdt)
      : totalBdt;

  const quoteMessage = buildCustomerQuoteMessage({
    trackingCode: order.trackingCode,
    customerName: order.customerName,
    productName,
    quantity: order.quantity,
    hub,
    foreignPrice,
    foreignCurrency: order.foreignCurrency,
    totalBdt,
    advancePercent,
    advanceAmountBdt,
    balanceDueBdt,
    status,
    airwayBillNo,
    localCourierRef,
    customerNote,
  });

  const whatsAppHref = buildWhatsAppQuoteUrl(order.customerPhone, quoteMessage);
  const mailtoHref = buildMailtoQuoteUrl(
    order.customerEmail,
    order.trackingCode,
    productName,
    quoteMessage
  );

  const handleCopyQuote = async () => {
    await navigator.clipboard.writeText(quoteMessage);
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order.id) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await adminUpdatePreOrder(order.id, {
        productName,
        hub,
        foreignPrice,
        exchangeRate,
        freightBdt,
        customsDutyBdt,
        serviceFeeBdt,
        totalBdt,
        advancePercent,
        advanceAmountBdt,
        balanceDueBdt,
        paymentMethod,
        paymentStatus,
        transactionId,
        status,
        supplierOrderRef,
        airwayBillNo,
        localCourierRef,
        customerNote,
        crmInternalNote,
        trackingCode: order.trackingCode,
        userId: order.userId,
      });
      setSavedBanner(true);
      onSaved();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!order.id) return;
    setSaving(true);
    try {
      await adminDeletePreOrder(order.id, order.trackingCode);
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete order.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <p className="text-xs font-mono text-slate-500">
              {order.trackingCode} · {order.marketplace}
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900">
              CRM Order &amp; Quote Dispatch
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {onOpenInvoice && (
              <button
                type="button"
                onClick={() => onOpenInvoice(order)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Invoice
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyQuote()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              {copiedWa ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedWa ? 'Copied' : 'Copy Quote'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Close inspector"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-6 flex-1">
          {savedBanner && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 animate-fade-slide-up">
              <p className="text-sm font-semibold text-emerald-950">
                Quote saved &amp; tracking synced! Send this price quote or print the invoice for{' '}
                {order.customerName}:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send to Customer WhatsApp ({order.customerPhone})
                </a>
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Send to Customer Email
                </a>
                {onOpenInvoice && (
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(order)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#FFA500]" />
                    Open Auto Invoice
                  </button>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
              {errorMsg}
            </div>
          )}

          {/* Customer Contact & Listing */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Customer</p>
              <p className="font-semibold text-slate-900 text-sm">{order.customerName}</p>
              <p className="font-mono text-slate-700">{order.customerPhone}</p>
              <p className="text-slate-600 truncate">{order.customerEmail}</p>
            </div>
            <div>
              <p className="text-slate-500">Delivery Destination</p>
              <p className="font-semibold text-slate-900">{order.deliveryDistrict}</p>
              <p className="text-slate-600">{order.deliveryAddress}</p>
              <a
                href={order.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-amber-700 font-medium hover:underline mt-1"
              >
                Open Product URL
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Direct Dispatch Bar (Always accessible) */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl">
            <span className="text-xs font-semibold text-slate-800">
              Direct Quote Dispatch to Customer:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Quote
              </a>
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                Email Quote
              </a>
            </div>
          </div>

          {/* Pipeline Stage & Hub */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Title
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                maxLength={FIELD_LIMITS.productNameMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fulfillment Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quote & Pricing Lock */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-slate-900">
                BDT Quote &amp; Cost Breakdown ({order.quantity}× · {order.weightKg}kg)
              </h4>
              <span className="font-mono text-xs text-slate-500">
                Origin: {formatForeign(foreignPrice, order.foreignCurrency)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Origin Hub</label>
                <select
                  value={hub}
                  onChange={(e) => setHub(e.target.value as HubRegion)}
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
                <label className="block text-xs text-slate-600 mb-1">
                  Price ({order.foreignCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={foreignPrice}
                  onChange={(e) => setForeignPrice(parseFloat(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">FX Rate (BDT)</label>
                <input
                  type="number"
                  step="0.1"
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(parseFloat(e.target.value) || 1)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Air Freight (BDT)</label>
                <input
                  type="number"
                  value={freightBdt}
                  onChange={(e) => setFreightBdt(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Customs/VAT (BDT)</label>
                <input
                  type="number"
                  value={customsDutyBdt}
                  onChange={(e) => setCustomsDutyBdt(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Service Fee (BDT)</label>
                <input
                  type="number"
                  value={serviceFeeBdt}
                  onChange={(e) => setServiceFeeBdt(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <span className="text-slate-600">Total BDT: </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatBdt(totalBdt)}
                </span>
              </div>
              <div className="font-mono text-xs text-slate-600 tabular-nums">
                Advance ({advancePercent}%): {formatBdt(advanceAmountBdt)} · Balance Due:{' '}
                <span className="font-semibold text-slate-900">{formatBdt(balanceDueBdt)}</span>
              </div>
            </div>
          </div>

          {/* Payment Verification */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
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
                Verified TxID
              </label>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                maxLength={FIELD_LIMITS.transactionIdMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          {/* Logistics & Supplier Tracking */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supplier Order #
              </label>
              <input
                type="text"
                value={supplierOrderRef}
                onChange={(e) => setSupplierOrderRef(e.target.value)}
                placeholder="Amazon / Ali Order ID"
                maxLength={FIELD_LIMITS.supplierOrderRefMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Int&apos;l Airway Bill #
              </label>
              <input
                type="text"
                value={airwayBillNo}
                onChange={(e) => setAirwayBillNo(e.target.value)}
                placeholder="DHL / Cargo AWB"
                maxLength={FIELD_LIMITS.airwayBillNoMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Local Courier Ref
              </label>
              <input
                type="text"
                value={localCourierRef}
                onChange={(e) => setLocalCourierRef(e.target.value)}
                placeholder="Steadfast / Pathao ID"
                maxLength={FIELD_LIMITS.localCourierRefMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Customer-Visible Tracking Note
              </label>
              <textarea
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                maxLength={FIELD_LIMITS.customerNoteMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Internal CRM Staff Note (Private)
              </label>
              <textarea
                rows={2}
                value={crmInternalNote}
                onChange={(e) => setCrmInternalNote(e.target.value)}
                maxLength={FIELD_LIMITS.crmInternalNoteMax}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Record
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving CRM Update...' : 'Save & Sync Quote'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
