import { ArrowRight, Plane, ShieldCheck } from 'lucide-react';
import { HUB_ETA_WINDOWS, formatBdt } from '../lib/pricing';
import { HUB_REGIONS, HubRegion, PricingConfig } from '../types/preorder';

interface AirCargoRouteVisualizerProps {
  activeHub: HubRegion;
  pricingConfig: PricingConfig;
  onSelectHub: (hub: HubRegion) => void;
  onStartQuote: () => void;
}

interface HubRouteMeta {
  code: string;
  city: string;
  x: number;
  y: number;
  cx: number;
  cy: number;
  stores: string;
}

const DHAKA_NODE = { x: 576, y: 214, code: 'DAC', city: 'Dhaka, BD' };

const HUB_ROUTES: Record<HubRegion, HubRouteMeta> = {
  USA: {
    code: 'JFK',
    city: 'New York, USA',
    x: 196,
    y: 162,
    cx: 392,
    cy: 56,
    stores: 'Amazon US · Apple · Best Buy',
  },
  UK: {
    code: 'LHR',
    city: 'London, UK',
    x: 374,
    y: 126,
    cx: 482,
    cy: 118,
    stores: 'Amazon UK · Apple UK · Selfridges',
  },
  Dubai: {
    code: 'DXB',
    city: 'Dubai, UAE',
    x: 484,
    y: 204,
    cx: 530,
    cy: 176,
    stores: 'Apple UAE · Noon · Amazon AE',
  },
  China: {
    code: 'CAN',
    city: 'Guangzhou, CN',
    x: 650,
    y: 202,
    cx: 614,
    cy: 180,
    stores: '1688 · Taobao · JD Official',
  },
  'Malaysia/TH': {
    code: 'KUL',
    city: 'Kuala Lumpur / BKK',
    x: 622,
    y: 274,
    cx: 594,
    cy: 246,
    stores: 'Lazada · Shopee Official Mall',
  },
  AliExpress: {
    code: 'HGH',
    city: 'Hangzhou Global Hub',
    x: 668,
    y: 178,
    cx: 624,
    cy: 168,
    stores: 'AliExpress Choice & Direct',
  },
};

export function AirCargoRouteVisualizer({
  activeHub,
  pricingConfig,
  onSelectHub,
  onStartQuote,
}: AirCargoRouteVisualizerProps) {
  const route = HUB_ROUTES[activeHub];
  const pathD = `M ${route.x} ${route.y} Q ${route.cx} ${route.cy} ${DHAKA_NODE.x} ${DHAKA_NODE.y}`;
  const freightRate =
    activeHub === 'USA' || activeHub === 'UK'
      ? pricingConfig.usaUkFreightPerKg
      : activeHub === 'AliExpress'
      ? pricingConfig.aliexpressFreightPerKg
      : pricingConfig.regionalFreightPerKg;

  return (
    <div className="h-full bg-slate-950 text-white rounded-xl border border-slate-800 overflow-hidden flex flex-col justify-between">
      {/* Top Route Telemetry Header */}
      <div className="px-5 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#FFA500]/15 border border-[#FFA500]/40 flex items-center justify-center text-[#FFA500]">
            <Plane className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Active Air Cargo Corridor</p>
            <p className="font-mono text-sm font-semibold text-white">
              {route.code} ({route.city}) → {DHAKA_NODE.code} ({DHAKA_NODE.city})
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-[11px] text-slate-400">Estimated Transit</p>
          <p className="font-mono text-xs font-semibold text-[#FFA500] tabular-nums">
            {HUB_ETA_WINDOWS[activeHub]}
          </p>
        </div>
      </div>

      {/* Interactive SVG World Air Corridor */}
      <div className="relative px-3 py-2 flex-1 flex items-center justify-center min-h-[235px]">
        <svg
          viewBox="0 0 800 350"
          className="w-full h-full max-h-[260px]"
          role="img"
          aria-label={`Animated air freight route from ${route.city} to Dhaka, Bangladesh`}
        >
          <defs>
            <linearGradient id="routeGlow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFA500" />
              <stop offset="55%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
          </defs>

          {/* Subtle Latitude/Longitude Architectural Grid */}
          <g stroke="#1E293B" strokeWidth="0.7" opacity="0.65">
            <line x1="0" y1="88" x2="800" y2="88" />
            <line x1="0" y1="175" x2="800" y2="175" />
            <line x1="0" y1="262" x2="800" y2="262" />
            <line x1="200" y1="0" x2="200" y2="350" />
            <line x1="400" y1="0" x2="400" y2="350" />
            <line x1="600" y1="0" x2="600" y2="350" />
          </g>

          {/* Simplified Architectural Continent Silhouettes */}
          <g fill="#1E293B" stroke="#334155" strokeWidth="0.8" opacity="0.85">
            {/* North America */}
            <path d="M90,85 L155,72 L225,86 L252,126 L220,174 L190,206 L160,198 L138,162 L95,140 Z" />
            {/* South America */}
            <path d="M204,224 L250,236 L270,278 L242,326 L214,314 L200,264 Z" />
            {/* UK & Europe */}
            <path d="M356,92 L416,74 L465,86 L468,136 L418,148 L374,142 L352,118 Z" />
            {/* Africa & Middle East */}
            <path d="M368,168 L434,158 L502,174 L512,216 L466,246 L444,306 L402,304 L380,248 L358,208 Z" />
            {/* Asia (India, Bangladesh, China, SEA) */}
            <path d="M476,104 L590,84 L692,112 L716,162 L674,218 L636,244 L616,282 L584,254 L562,226 L532,248 L504,202 L480,154 Z" />
            {/* Australia */}
            <path d="M652,272 L724,268 L742,310 L692,326 L654,306 Z" />
          </g>

          {/* Inactive Secondary Hub Routes */}
          {HUB_REGIONS.filter((h) => h !== activeHub).map((otherHub) => {
            const m = HUB_ROUTES[otherHub];
            return (
              <path
                key={otherHub}
                d={`M ${m.x} ${m.y} Q ${m.cx} ${m.cy} ${DHAKA_NODE.x} ${DHAKA_NODE.y}`}
                fill="none"
                stroke="#334155"
                strokeWidth="1.2"
                strokeDasharray="3 5"
                opacity="0.55"
              />
            );
          })}

          {/* Active Base Track */}
          <path
            d={pathD}
            fill="none"
            stroke="#FFA500"
            strokeWidth="3"
            opacity="0.28"
          />

          {/* Active Animated Jetstream Arc */}
          <path
            key={activeHub}
            d={pathD}
            fill="none"
            stroke="url(#routeGlow)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray="10 6"
            className="animate-dash-flow"
          />

          {/* Origin Hub Nodes */}
          {HUB_REGIONS.map((h) => {
            const m = HUB_ROUTES[h];
            const isSelected = h === activeHub;
            return (
              <g
                key={h}
                onClick={() => onSelectHub(h)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r="10"
                    fill="#FFA500"
                    opacity="0.34"
                    className="animate-radar-ring"
                  />
                )}
                <circle
                  cx={m.x}
                  cy={m.y}
                  r={isSelected ? 6 : 4}
                  fill={isSelected ? '#FFA500' : '#64748B'}
                  stroke="#0F172A"
                  strokeWidth="1.5"
                />
                <text
                  x={m.x}
                  y={m.y - 11}
                  textAnchor="middle"
                  fill={isSelected ? '#FFD27D' : '#94A3B8'}
                  fontSize={isSelected ? '11' : '9.5'}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={isSelected ? '700' : '500'}
                >
                  {m.code}
                </text>
              </g>
            );
          })}

          {/* Dhaka Bangladesh Destination Node */}
          <g>
            <circle
              cx={DHAKA_NODE.x}
              cy={DHAKA_NODE.y}
              r="11"
              fill="#34D399"
              opacity="0.32"
              className="animate-radar-ring"
            />
            <circle
              cx={DHAKA_NODE.x}
              cy={DHAKA_NODE.y}
              r="6.5"
              fill="#10B981"
              stroke="#0F172A"
              strokeWidth="2"
            />
            <text
              x={DHAKA_NODE.x - 4}
              y={DHAKA_NODE.y + 20}
              textAnchor="middle"
              fill="#6EE7B7"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              DAC · DHAKA
            </text>
          </g>

          {/* Animated Cargo Aircraft Traveling Along Exact Curve */}
          <g
            key={`plane-${activeHub}`}
            style={{
              offsetPath: `path('${pathD}')`,
              offsetRotate: 'auto',
            }}
            className="animate-flight-plane"
          >
            <path
              d="M -9 -3 L 3 -3 L 9 0 L 3 3 L -9 3 L -6 0 Z M -2 -3 L -5 -10 L -1 -10 L 3 -3 Z M -2 3 L -5 10 L -1 10 L 3 3 Z"
              fill="#FFFFFF"
              stroke="#FFA500"
              strokeWidth="1.1"
            />
          </g>
        </svg>
      </div>

      {/* Interactive Hub Selector Strip + Quick Action */}
      <div className="bg-slate-900/90 border-t border-slate-800 px-5 py-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {HUB_REGIONS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => onSelectHub(h)}
              className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeHub === h
                  ? 'bg-[#FFA500] text-slate-950 font-bold shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              {HUB_ROUTES[h].code} · {h}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-[#FFA500] shrink-0" />
            <span>
              Air Freight: <strong className="font-mono text-white">{formatBdt(freightRate)}/kg</strong>{' '}
              · {route.stores}
            </span>
          </div>
          <button
            type="button"
            onClick={onStartQuote}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-white hover:bg-amber-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Quote from {activeHub}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
