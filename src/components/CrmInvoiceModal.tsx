import { Check, Copy, Mail, MessageCircle, Plane, Printer, X } from 'lucide-react';
import { useState } from 'react';
import { bdtToUsd, DEFAULT_PRICING_CONFIG, formatBdt, formatForeign, formatUsd } from '../lib/pricing';
import {
  buildAutoInvoiceMessage,
  buildMailtoInvoiceUrl,
  buildWhatsAppQuoteUrl,
  formatOrderDate,
  getAutoInvoiceNumber,
} from '../lib/quoteDispatch';
import { PreOrder } from '../types/preorder';

interface CrmInvoiceModalProps {
  order: PreOrder | null;
  usdToBdt?: number;
  onClose: () => void;
}

export function CrmInvoiceModal({
  order,
  usdToBdt = DEFAULT_PRICING_CONFIG.usdToBdt,
  onClose,
}: CrmInvoiceModalProps) {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const invoiceNo = getAutoInvoiceNumber(order.trackingCode);
  const issueDate = formatOrderDate(order.createdAt);
  const baseBdt = Math.max(
    0,
    order.totalBdt - order.freightBdt - order.customsDutyBdt - order.serviceFeeBdt
  );
  const paidAmountBdt =
    order.paymentStatus === '100% Paid'
      ? order.totalBdt
      : order.paymentStatus === '50% Verified'
      ? order.advanceAmountBdt
      : 0;

  const invoiceMessage = buildAutoInvoiceMessage(order);
  const whatsAppHref = buildWhatsAppQuoteUrl(order.customerPhone, invoiceMessage);
  const mailtoHref = buildMailtoInvoiceUrl(order, invoiceMessage);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(invoiceMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] overflow-y-auto p-4 sm:p-6 flex items-start justify-center print:static print:bg-white print:p-0">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden my-4 print:my-0 print:border-0 print:shadow-none print:max-w-none">
        {/* Toolbar (hidden when printing PDF) */}
        <div className="px-5 py-3.5 bg-slate-950 text-white flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-md bg-[#FFA500] text-slate-950 flex items-center justify-center">
              <Plane className="w-4 h-4" />
            </span>
            <div>
              <p className="text-xs font-mono font-bold text-[#FFA500]">{invoiceNo}</p>
              <p className="text-[11px] text-slate-300">Auto-Generated Invoice · {order.trackingCode}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={whatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg"
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </a>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              aria-label="Close invoice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Document */}
        <div id="printable-invoice" className="p-6 sm:p-8 space-y-6 bg-white text-slate-900">
          {/* Top Accent & Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="inline-flex items-center gap-2 mb-2">
                <span className="w-6 h-6 rounded bg-[#FFA500] text-slate-950 flex items-center justify-center">
                  <Plane className="w-3.5 h-3.5" />
                </span>
                <span className="font-display text-lg font-bold tracking-tight text-slate-950">
                  Bay<span className="text-amber-600">Qube</span>
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800">Primeway Solution Ltd.</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Arjotpara, Mohakhali Rail Gate, Tejgaon, Dhaka 1215
              </p>
              <p className="text-xs text-slate-500">Global Air Freight &amp; Pre-Order Desk</p>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-semibold text-slate-500">Tax &amp; Logistics Invoice</p>
              <p className="font-mono text-xl font-bold text-slate-950 mt-0.5">{invoiceNo}</p>
              <div className="text-xs text-slate-600 mt-1 space-y-0.5 font-mono">
                <p>Issued: {issueDate}</p>
                <p>Tracking: {order.trackingCode}</p>
                <p className="font-sans font-semibold text-amber-700">
                  Payment: {order.paymentStatus}
                </p>
              </div>
            </div>
          </div>

          {/* Bill To + Logistics Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div>
              <p className="font-semibold text-slate-500 mb-1.5">Billed To</p>
              <p className="text-sm font-bold text-slate-900">{order.customerName}</p>
              <p className="font-mono text-slate-700 mt-0.5">{order.customerPhone}</p>
              <p className="text-slate-600">{order.customerEmail}</p>
              <p className="text-slate-700 mt-1.5">
                {order.deliveryAddress}, {order.deliveryDistrict}
              </p>
            </div>

            <div className="sm:text-right">
              <p className="font-semibold text-slate-500 mb-1.5">Sourcing &amp; Freight Route</p>
              <p className="font-semibold text-slate-900">
                {order.hub} Hub → Dhaka (DAC) · {order.marketplace}
              </p>
              <p className="text-slate-600 mt-0.5">Stage: {order.status}</p>
              <p className="font-mono text-slate-600 mt-0.5">
                Method: {order.paymentMethod}
                {order.transactionId ? ` · TxID: ${order.transactionId}` : ''}
              </p>
              {order.airwayBillNo && (
                <p className="font-mono text-slate-700 mt-0.5">AWB: {order.airwayBillNo}</p>
              )}
            </div>
          </div>

          {/* Itemized Breakdown Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Reference</th>
                  <th className="py-2.5 px-4 text-right">USD</th>
                  <th className="py-2.5 px-4 text-right">BDT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{order.productName}</p>
                    <p className="text-slate-500 mt-0.5">
                      {order.variantSpec || order.category} · Qty {order.quantity}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">
                    {formatForeign(order.foreignPrice, order.foreignCurrency)} × {order.quantity} @ ৳
                    {order.exchangeRate}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatUsd(bdtToUsd(baseBdt, usdToBdt))}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatBdt(baseBdt)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-800">
                    International Air Cargo Freight
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">
                    {order.hub} Hub · {order.weightKg} kg
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatUsd(bdtToUsd(order.freightBdt, usdToBdt))}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatBdt(order.freightBdt)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-800">
                    Bangladesh Customs Duty &amp; VAT Clearance
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">{order.category}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatUsd(bdtToUsd(order.customsDutyBdt, usdToBdt))}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatBdt(order.customsDutyBdt)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-800">
                    BayQube Sourcing &amp; Buyer Protection
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600">48h Refund Guarantee</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatUsd(bdtToUsd(order.serviceFeeBdt, usdToBdt))}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatBdt(order.serviceFeeBdt)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-2">
            <div className="text-xs text-slate-500 max-w-sm space-y-1">
              <p className="font-semibold text-slate-700">Terms &amp; Pre-Order Policy</p>
              <p>
                All-inclusive fixed Taka quote covers global checkout, air freight, and customs
                clearance. Zero cash-on-delivery (50% or 100% advance via bKash, Nagad, Card, or
                Bank). Full refund within 48 hours of booking.
              </p>
            </div>

            <div className="w-full sm:w-72 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">All-Inclusive Total</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatBdt(order.totalBdt)} ({formatUsd(bdtToUsd(order.totalBdt, usdToBdt))})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Required ({order.advancePercent}% Plan)</span>
                <span className="font-mono font-medium text-slate-800 tabular-nums">
                  {formatBdt(order.advanceAmountBdt)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Amount Verified / Paid</span>
                <span className="font-mono tabular-nums">-{formatBdt(paidAmountBdt)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-slate-950">
                <span>Balance Due</span>
                <span className="font-mono tabular-nums text-amber-700">
                  {formatBdt(order.balanceDueBdt)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
