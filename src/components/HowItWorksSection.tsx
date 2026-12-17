import { CheckCircle2, ChevronDown, PackageCheck, PlaneTakeoff, ShoppingBag } from 'lucide-react';
import { useState } from 'react';

const STEPS = [
  {
    num: '01.',
    icon: ShoppingBag,
    title: 'Paste Link & Lock One Taka Price',
    body: 'Submit any Amazon, Apple, Best Buy, Noon Dubai, China, or AliExpress URL. Our calculator and sourcing desk return a single all-inclusive BDT figure covering item cost, air freight, customs duty, and VAT.',
  },
  {
    num: '02.',
    icon: CheckCircle2,
    title: 'Confirm With 50% Advance',
    body: 'Pay 50% advance via bKash, Nagad, Visa/Mastercard, or Bank Transfer to lock your exchange rate and supplier inventory. Cash on Delivery is not supported on international pre-orders.',
  },
  {
    num: '03.',
    icon: PlaneTakeoff,
    title: 'Overseas Purchase & Air Freight',
    body: 'We purchase directly from the verified merchant, inspect parcels at our USA, UK, Dubai, China, or Malaysia/TH hubs, and dispatch via express air cargo to Dhaka.',
  },
  {
    num: '04.',
    icon: PackageCheck,
    title: 'Dhaka Clearance & Balance on Delivery',
    body: 'Orders arrive in 7–15 working days (Dubai, China, MY/TH) or 12–24 working days (USA, UK). Collect free from our Bashundhara City Shopping Mall hub or receive doorstep delivery anywhere in Bangladesh.',
  },
];

const FAQS = [
  {
    q: 'Are there any extra customs or VAT charges when the item arrives in Dhaka?',
    a: 'No. Every quote from BayQube is an all-inclusive One Taka price. International shipping, Bangladesh customs clearance, and VAT are already calculated into your confirmed quote.',
  },
  {
    q: 'What is the cancellation and refund policy for international pre-orders?',
    a: 'You can cancel any pre-order within 48 hours of placement for a 100% full refund. Delivered items carry a 3-day unopened seal-intact verification window.',
  },
  {
    q: 'Why is 50% advance required instead of Cash on Delivery?',
    a: 'Because international items are purchased overseas specifically for your order from official stores like Amazon, Apple, and AliExpress, a 50% advance confirms procurement while the remaining 50% is settled upon delivery.',
  },
  {
    q: 'How do I track my shipment from overseas to Bangladesh?',
    a: 'Every request generates a unique PO-2026 tracking code immediately. You can monitor all 7 stages—from Overseas Purchase and Origin Hub to Airway Bill Transit, Dhaka Customs Cleared, and Local Courier Dispatch—inside Track Orders.',
  },
];

export function HowItWorksSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="how-it-works" className="py-16 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
        {/* 4-Step Editorial Process */}
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            A-to-Z Cross-Border Fulfillment
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mb-8">
            How BayQube Works
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="border border-slate-200 rounded-xl p-6 bg-slate-50/60 flex flex-col transition-all duration-200 hover:-translate-y-1 hover:bg-white hover:border-[#FFA500]/60 hover:shadow-md"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xs font-bold text-amber-700">
                      {step.num}
                    </span>
                    <Icon className="w-4 h-4 text-amber-600" />
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 mb-2">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.body}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Policies & FAQ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-8 border-t border-slate-200">
          <div className="lg:col-span-4">
            <h3 className="font-display text-xl font-bold text-slate-900 mb-2">
              Pre-Order Policies &amp; FAQ
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Clear terms covering advance booking, customs clearance, delivery timelines, and
              Bangladesh-wide fulfillment from our Bashundhara City Shopping Mall, Dhaka office.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            {FAQS.map((faq, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={faq.q}>
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <span className="font-display text-sm font-semibold text-slate-900">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed animate-fade-slide-up">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
