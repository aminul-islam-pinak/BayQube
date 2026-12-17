import { ChevronDown, LogIn, LogOut, Menu, Shield, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFirebase } from '../context/FirebaseContext';

export type ActiveView = 'storefront' | 'track' | 'crm';

interface TopBarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView, anchorId?: string) => void;
}

export function TopBar({ activeView, onNavigate }: TopBarProps) {
  const { user, isAdmin, signInWithGoogle, logout } = useFirebase();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLink = (view: ActiveView, anchorId?: string) => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
    onNavigate(view, anchorId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLink('storefront', 'top')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA500] rounded"
        >
          Bay<span className="text-amber-600">Qube</span>
        </button>

        {/* Zone 2: Clean customer-facing navigation links only (never shows CRM) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleLink('storefront', 'request-quote')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
              activeView === 'storefront' ? 'text-slate-950 font-semibold border-b-2 border-[#FFA500]' : ''
            }`}
          >
            Pre-Order Link
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'catalog')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Global Drops
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'how-it-works')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
          >
            Terms &amp; ETA
          </button>
          <button
            type="button"
            onClick={() => handleLink('track')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 ${
              activeView === 'track' ? 'text-amber-700 font-semibold border-b-2 border-[#FFA500]' : ''
            }`}
          >
            Track Orders
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0" ref={menuRef}>
          {user ? (
            isAdmin ? (
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title={user.email || 'Admin Account'}
                >
                  <span className="max-w-[140px] truncate">
                    {user.displayName || user.email}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>
                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50">
                    <button
                      type="button"
                      onClick={() => handleLink('crm')}
                      className="w-full px-4 py-2.5 text-left text-xs font-semibold text-amber-800 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      Open CRM Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void logout();
                      }}
                      className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-slate-500" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void logout()}
                className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={user.email || 'Signed in'}
              >
                <span className="max-w-[140px] truncate">{user.displayName || user.email}</span>
                <LogOut className="w-3.5 h-3.5 text-slate-500" />
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLink('storefront', 'request-quote')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 rounded-lg"
          >
            Pre-Order Link
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'catalog')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 rounded-lg"
          >
            Global Drops
          </button>
          <button
            type="button"
            onClick={() => handleLink('storefront', 'how-it-works')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 rounded-lg"
          >
            Terms &amp; ETA
          </button>
          <button
            type="button"
            onClick={() => handleLink('track')}
            className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 rounded-lg"
          >
            Track Orders
          </button>
          <div className="pt-2 border-t border-slate-100 space-y-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleLink('crm')}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-amber-800 bg-amber-50 rounded-lg"
              >
                <Shield className="w-3.5 h-3.5" />
                Open CRM Workspace
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out ({user.displayName || user.email})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-[#FFA500] hover:bg-[#EB9600] rounded-lg"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
