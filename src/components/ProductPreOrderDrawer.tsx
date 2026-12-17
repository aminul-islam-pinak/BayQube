import { CheckCircle2, ExternalLink, Mail, MessageCircle, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';
import {
  bdtToUsd,
  DEFAULT_PRICING_CONFIG,
  DEFAULT_STORE_PAYMENT_CONFIG,
  detectMarketplaceFromUrl,
  formatBdt,
  formatForeign,
  formatUsd,
} from '../lib/pricing';
import { createPreOrderAtomic } from '../lib/preorderService';
import {
  buildCustomerQuoteMessage,
  buildMailtoQuoteUrl,
  buildWhatsAppQuoteUrl,
} from '../lib/quoteDispatch';
import {
  BD_DISTRICTS,
  CatalogProduct,
  FIELD_LIMITS,
  PAYMENT_METHODS,
  PaymentMethod,
  StorePaymentConfig,
} from '../types/preorder';
import { PaymentAccountsCard } from './PaymentAccountsCard';

interface ProductPreOrderDrawerProps {
  product: CatalogProduct | null;
  usdToBdt?: number;
  paymentConfig?: StorePaymentConfig;
  onClose: () => void;
  onOrderCreated: (trackingCode: string) => void;
}

export function ProductPreOrderDrawer({
  product,
  usdToBdt = DEFAULT_PRICING_CONFIG.usdToBdt,
  paymentConfig = DEFAULT_STORE_PAYMENT_CONFIG,
  onClose,
  onOrderCreated,
}: ProductPreOrderDrawerProps) {
  const { user, profile, signInWithGoogle } = useFirebase();

  const [quantity, setQuantity] = useState(1);
  const [advancePercent, setAdvancePercent] = useState<50 | 100>(50);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryDistrict, setDeliveryDistrict] = useState('Dhaka Metro');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [transactionId, setTransactionId] = useState('');
  const [variantSpec, setVariantSpec] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneTracking, setDoneTracking] = useState<string | null>(null);
  const [dispatchLinks, setDispatchLinks] = useState<{ wa: string; mail: string } | null>(null);

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setAdvancePercent(50);
      setVariantSpec(product.specs.slice(0, 120));
      setTransactionId('');
      setErrorMsg(null);
      setDoneTracking(null);
      setDispatchLinks(null);
    }
  }, [product]);

  useEffect(() => {
    if (user) {
      if (!customerName) setCustomerName(profile?.displayName || user.displayName || '');
      if (!customerEmail) setCustomerEmail(user.email || '');
      if (!customerPhone && profile?.phone) setCustomerPhone(profile.phone);
      if (!deliveryAddress && profile?.address) setDeliveryAddress(profile.address);
    }
  }, [user, profile, customerName, customerEmail, customerPhone, deliveryAddress]);

  if (!product) return null;

  const totalBdt = Math.round(product.allInclusiveBdt * quantity);
  const advanceAmountBdt =
    advancePercent === 100 ? totalBdt : Math.round(product.advance50Bdt * quantity);
  const balanceDueBdt = Math.max(0, totalBdt - advanceAmountBdt);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerPhone.trim() || customerPhone.trim().length < 6) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (!deliveryAddress.trim() || deliveryAddress.trim().length < 4) {
      setErrorMsg('Please enter your delivery address.');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await signInWithGoogle();
      if (!activeUser) {
        setErrorMsg('Please sign in with Google to confirm your pre-order.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const detected = detectMarketplaceFromUrl(product.sourceUrl);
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
        hub: product.hub,
        marketplace: detected.marketplace,
        productUrl: product.sourceUrl,
        productName: product.title.slice(0, FIELD_LIMITS.productNameMax),
        variantSpec: variantSpec.trim() || product.specs.slice(0, 100),
        category: product.category,
        quantity,
        weightKg: product.estimatedWeightKg,
        foreignCurrency: product.originCurrency,
        foreignPrice: product.originPrice,
        exchangeRate: Math.round(product.allInclusiveBdt / product.originPrice),
        freightBdt: Math.round(totalBdt * 0.12),
        customsDutyBdt: Math.round(totalBdt * 0.1),
        serviceFeeBdt: Math.round(totalBdt * 0.06),
        totalBdt,
        advancePercent,
        advanceAmountBdt,
        balanceDueBdt,
        paymentMethod,
        transactionId: transactionId.trim(),
        customerNote: `Catalog Pre-Order (${product.deliveryWindow})`,
      });
      const finalEmail = (customerEmail.trim() || activeUser.email || '').slice(
        0,
        FIELD_LIMITS.customerEmailMax
      );
      const finalPhone = customerPhone.trim().slice(0, FIELD_LIMITS.customerPhoneMax);
      const finalName = (customerName.trim() || activeUser.displayName || 'Customer').slice(
        0,
        FIELD_LIMITS.customerNameMax
      );
      const msg = buildCustomerQuoteMessage({
        trackingCode: res.trackingCode,
        customerName: finalName,
        productName: product.title,
        quantity,
        hub: product.hub,
        foreignPrice: product.originPrice,
        foreignCurrency: product.originCurrency,
        totalBdt,
        advancePercent,
        advanceAmountBdt,
        balanceDueBdt,
        status: 'Quote Requested',
      });
      setDispatchLinks({
        wa: buildWhatsAppQuoteUrl(finalPhone, msg),
        mail: buildMailtoQuoteUrl(finalEmail, res.trackingCode, product.title, msg),
      });
      setDoneTracking(res.trackingCode);
      onOrderCreated(res.trackingCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Pre-order submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div>
            <p className="text-xs text-slate-500">
              {product.hub} Hub · {product.deliveryWindow}
            </p>
            <h3 className="font-display text-base font-bold text-slate-900">
              Confirm Catalog Pre-Order
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Close pre-order drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="flex gap-4 pb-5 border-b border-slate-200">
            <img
              src={product.imageUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-24 h-20 object-cover rounded-lg border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <h4 className="font-display text-sm font-bold text-slate-900">{product.title}</h4>
              <p className="text-xs text-slate-600 mt-1">
                Origin: {formatForeign(product.originPrice, product.originCurrency)} ·{' '}
                {product.estimatedWeightKg} kg
              </p>
              <a
                href={product.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline mt-1.5"
              >
                Official Product Link
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {doneTracking ? (
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                Pre-Order Booked!
              </div>
              <p className="text-sm text-emerald-900">
                Your tracking code is{' '}
                <span className="font-mono font-bold">{doneTracking}</span>. You can submit or
                update your 50% advance TxID anytime from Track Orders.
              </p>
              {dispatchLinks && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={dispatchLinks.wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send to WhatsApp
                  </a>
                  <a
                    href={dispatchLinks.mail}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Send to Email
                  </a>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Plan
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAdvancePercent(50)}
                      className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                        advancePercent === 50
                          ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdvancePercent(100)}
                      className={`py-1.5 text-xs font-semibold rounded cursor-pointer ${
                        advancePercent === 100
                          ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      100%
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Variant / Spec Note
                </label>
                <input
                  type="text"
                  value={variantSpec}
                  onChange={(e) => setVariantSpec(e.target.value)}
                  maxLength={FIELD_LIMITS.variantSpecMax}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    maxLength={FIELD_LIMITS.customerNameMax}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+8801..."
                    maxLength={FIELD_LIMITS.customerPhoneMax}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivery District
                  </label>
                  <select
                    value={deliveryDistrict}
                    onChange={(e) => setDeliveryDistrict(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery Address *
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House, Road, Area or Bashundhara City Shopping Mall Pickup"
                  maxLength={FIELD_LIMITS.deliveryAddressMax}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <PaymentAccountsCard
                paymentConfig={paymentConfig}
                selectedMethod={paymentMethod}
                amountBdt={advanceAmountBdt}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Advance TxID (Optional)
                </label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="bKash / Nagad / Bank Ref"
                  maxLength={FIELD_LIMITS.transactionIdMax}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">All-Inclusive Total</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatUsd(bdtToUsd(totalBdt, usdToBdt))} USD{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({formatBdt(totalBdt)})
                    </span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Advance ({advancePercent}%)</span>
                  <span className="font-mono font-semibold text-amber-700 tabular-nums">
                    {formatUsd(bdtToUsd(advanceAmountBdt, usdToBdt))} USD{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({formatBdt(advanceAmountBdt)})
                    </span>
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Balance on Delivery</span>
                  <span className="font-mono tabular-nums">
                    {formatUsd(bdtToUsd(balanceDueBdt, usdToBdt))} USD ({formatBdt(balanceDueBdt)})
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 text-sm font-bold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Creating Order...'
                  : user
                  ? `Confirm Pre-Order (${formatUsd(bdtToUsd(advanceAmountBdt, usdToBdt))} Advance)`
                  : 'Sign In & Confirm Pre-Order'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
