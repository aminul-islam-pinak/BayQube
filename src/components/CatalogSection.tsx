import { Package, Plane, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  bdtToUsd,
  DEFAULT_PRICING_CONFIG,
  formatBdt,
  formatForeign,
  formatUsd,
} from '../lib/pricing';
import {
  CatalogProduct,
  HUB_REGIONS,
  HubRegion,
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '../types/preorder';

interface CatalogSectionProps {
  products: CatalogProduct[];
  usdToBdt?: number;
  onSelectProduct: (product: CatalogProduct) => void;
}

const HUB_ORIGIN_CODE: Record<HubRegion, string> = {
  USA: 'JFK',
  UK: 'LHR',
  Dubai: 'DXB',
  China: 'CAN',
  'Malaysia/TH': 'KUL',
  AliExpress: 'HGH',
};

export function CatalogSection({
  products,
  usdToBdt = DEFAULT_PRICING_CONFIG.usdToBdt,
  onSelectProduct,
}: CatalogSectionProps) {
  const [selectedHub, setSelectedHub] = useState<'All' | HubRegion>('All');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [displayCurrency, setDisplayCurrency] = useState<'USD' | 'BDT'>('USD');

  const activeProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (p.isActive === false) return false;
      if (selectedHub !== 'All' && p.hub !== selectedHub) return false;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.specs.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, selectedHub, selectedCategory, searchQuery]);

  return (
    <section id="catalog" className="py-14 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-5">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1.5">
              BayQube Catalog · Verified Global Suppliers
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Trending Global Pre-Orders
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start">
            {/* USD / BDT Currency Toggle */}
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
              role="group"
              aria-label="Card display currency"
            >
              <button
                type="button"
                onClick={() => setDisplayCurrency('USD')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  displayCurrency === 'USD'
                    ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                USD ($)
              </button>
              <button
                type="button"
                onClick={() => setDisplayCurrency('BDT')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  displayCurrency === 'BDT'
                    ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                BDT (৳)
              </button>
            </div>

            {/* Interactive Hub Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedHub('All')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedHub === 'All'
                    ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Hubs
              </button>
              {HUB_REGIONS.map((hub) => (
                <button
                  key={hub}
                  type="button"
                  onClick={() => setSelectedHub(hub)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    selectedHub === hub
                      ? 'bg-slate-950 text-[#FFA500] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {hub}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Search + Category Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-8">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search MacBook, iPhone, Sony, GPU..."
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FFA500]"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as 'All' | ProductCategory)}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FFA500] sm:w-56"
            aria-label="Filter by product category"
          >
            <option value="All">All Categories</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {activeProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Package className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              No curated drops match your current filter
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Clear your search filter or paste any product link in the form above for an instant
              quote.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {activeProducts.map((item, idx) => {
              const originCode = HUB_ORIGIN_CODE[item.hub];
              const staggerDelay = `${(idx % 6) * 0.45}s`;
              const mainPriceText =
                displayCurrency === 'USD'
                  ? formatUsd(bdtToUsd(item.allInclusiveBdt, usdToBdt))
                  : formatBdt(item.allInclusiveBdt);
              const advancePriceText =
                displayCurrency === 'USD'
                  ? formatUsd(bdtToUsd(item.advance50Bdt, usdToBdt))
                  : formatBdt(item.advance50Bdt);

              return (
                <article
                  key={item.id}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-[#FFA500]/70"
                >
                  <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 p-6 text-center">
                        <Package className="w-8 h-8 mb-2 text-slate-400" />
                        <span className="text-xs font-medium">{item.brand}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-800 truncate">{item.brand}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.deliveryWindow}</span>
                      </div>

                      {/* Mini Live Air-Freight Flight Corridor */}
                      <div
                        className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] font-semibold text-amber-700"
                        aria-label={`Air freight from ${originCode} to Dhaka`}
                      >
                        <span>{originCode}</span>
                        <span className="relative w-12 h-3.5 flex items-center">
                          <span className="w-full border-t border-dashed border-amber-400/90" />
                          <span
                            className="animate-card-plane absolute top-1/2 pointer-events-none"
                            style={{ animationDelay: staggerDelay }}
                          >
                            <Plane className="w-3 h-3 text-[#FFA500] fill-[#FFA500]/25 rotate-45" />
                          </span>
                        </span>
                        <span className="text-slate-900">DAC</span>
                      </div>
                    </div>

                    <h3 className="font-display text-base font-semibold text-slate-900 leading-snug mb-1.5">
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-4">{item.specs}</p>

                    <div className="mt-auto pt-4 border-t border-slate-100 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">
                          All-Inclusive ({formatForeign(item.originPrice, item.originCurrency)})
                        </p>
                        <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                          {mainPriceText}{' '}
                          {displayCurrency === 'USD' && (
                            <span className="text-xs font-semibold text-slate-500">USD</span>
                          )}
                        </p>
                        <p className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                          50% Advance: {advancePriceText}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="relative overflow-hidden inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-950 group-hover:bg-[#FFA500] group-hover:text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className="animate-jet-contrail pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-[#FFA500]/35 group-hover:via-white/45 to-transparent"
                          style={{ animationDelay: staggerDelay }}
                        />
                        <span className="relative z-10">Pre-Order</span>
                        <span className="relative z-10 inline-flex items-center justify-center animate-button-plane transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5">
                          <Plane className="w-3.5 h-3.5 text-[#FFA500] group-hover:text-slate-950 transition-colors" />
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
