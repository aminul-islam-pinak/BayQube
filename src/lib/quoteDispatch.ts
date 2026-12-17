import { formatBdt, formatForeign } from './pricing';
import { HubRegion, OriginCurrency, PreOrder } from '../types/preorder';

export function normalizeBdWhatsAppPhone(rawPhone: string): string {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0') && digits.length >= 10) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith('1')) return `880${digits}`;
  return digits;
}

export interface QuoteDispatchPayload {
  trackingCode: string;
  customerName: string;
  productName: string;
  quantity: number;
  hub: HubRegion;
  foreignPrice: number;
  foreignCurrency: OriginCurrency;
  totalBdt: number;
  advancePercent: number;
  advanceAmountBdt: number;
  balanceDueBdt: number;
  status: string;
  airwayBillNo?: string;
  localCourierRef?: string;
  customerNote?: string;
}

export function buildCustomerQuoteMessage(p: QuoteDispatchPayload): string {
  const lines = [
    `Assalamu Alaikum ${p.customerName || 'Customer'},`,
    `Here is your confirmed BayQube price quote:`,
    ``,
    `Tracking Code: ${p.trackingCode}`,
    `Product: ${p.productName} (${p.quantity}x)`,
    `Origin Hub: ${p.hub} (${formatForeign(p.foreignPrice, p.foreignCurrency)})`,
    `Current Status: ${p.status}`,
    ``,
    `All-Inclusive Total: ${formatBdt(p.totalBdt)} (Includes Air Freight, Customs & VAT)`,
    `${p.advancePercent}% Advance Required: ${formatBdt(p.advanceAmountBdt)}`,
    `Balance on Delivery: ${formatBdt(p.balanceDueBdt)}`,
    `Payment Methods: bKash / Nagad / Card / Bank Transfer (No COD on pre-orders)`,
    p.airwayBillNo ? `Airway Bill: ${p.airwayBillNo}` : null,
    p.localCourierRef ? `Courier Tracking: ${p.localCourierRef}` : null,
    p.customerNote ? `Note: ${p.customerNote}` : null,
    ``,
    `48-Hour Full Refund Cancellation Guarantee · Bashundhara City Shopping Mall Hub, Dhaka`,
  ];
  return lines.filter((line) => line !== null).join('\n');
}

export function buildWhatsAppQuoteUrl(phone: string, message: string): string {
  const normalized = normalizeBdWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildMailtoQuoteUrl(
  email: string,
  trackingCode: string,
  productName: string,
  message: string
): string {
  const subject = encodeURIComponent(
    `BayQube Quote (${trackingCode}) — ${productName}`
  );
  const body = encodeURIComponent(message);
  const targetEmail = (email || '').trim();
  return `mailto:${targetEmail}?subject=${subject}&body=${body}`;
}

export function getAutoInvoiceNumber(trackingCode: string): string {
  return `INV-${(trackingCode || 'PO').trim().toUpperCase()}`;
}

export function timestampToDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const sec = Number((ts as { seconds?: number }).seconds);
    if (Number.isFinite(sec)) return new Date(sec * 1000);
  }
  return new Date();
}

export function formatOrderDate(ts: unknown): string {
  return timestampToDate(ts).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildAutoInvoiceMessage(order: PreOrder): string {
  const invNo = getAutoInvoiceNumber(order.trackingCode);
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

  return [
    `INVOICE ${invNo} · BayQube (Primeway Solution Ltd.)`,
    `Date: ${formatOrderDate(order.createdAt)} | Tracking: ${order.trackingCode}`,
    `Bill To: ${order.customerName} (${order.customerPhone})`,
    `Delivery: ${order.deliveryDistrict} — ${order.deliveryAddress}`,
    ``,
    `Item: ${order.productName} (${order.quantity}x · ${order.weightKg}kg · ${order.hub} Hub)`,
    `1. Product Base (${formatForeign(order.foreignPrice, order.foreignCurrency)} @ ৳${order.exchangeRate}): ${formatBdt(baseBdt)}`,
    `2. International Air Freight: ${formatBdt(order.freightBdt)}`,
    `3. Customs Duty & VAT Clearance: ${formatBdt(order.customsDutyBdt)}`,
    `4. Sourcing & Buyer Protection Fee: ${formatBdt(order.serviceFeeBdt)}`,
    ``,
    `All-Inclusive Total: ${formatBdt(order.totalBdt)}`,
    `Paid (${order.paymentStatus} · ${order.paymentMethod}${order.transactionId ? ` #${order.transactionId}` : ''}): ${formatBdt(paidAmountBdt)}`,
    `Balance Due on Delivery: ${formatBdt(order.balanceDueBdt)}`,
    order.airwayBillNo ? `Airway Bill: ${order.airwayBillNo}` : null,
    ``,
    `Bashundhara City Shopping Mall, Dhaka · BayQube`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

export function buildMailtoInvoiceUrl(order: PreOrder, invoiceMessage: string): string {
  const invNo = getAutoInvoiceNumber(order.trackingCode);
  const subject = encodeURIComponent(
    `Invoice ${invNo} (${order.trackingCode}) — BayQube`
  );
  const body = encodeURIComponent(invoiceMessage);
  return `mailto:${(order.customerEmail || '').trim()}?subject=${subject}&body=${body}`;
}
