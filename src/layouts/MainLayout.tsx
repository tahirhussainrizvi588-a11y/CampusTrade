import { Compass, Heart, Home, MessageSquare, PlusCircle } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Footer } from '@/src/components/common/Footer';
import { Navbar } from '@/src/components/common/Navbar';
import { isSupabaseConfigured } from '@/src/lib/supabase';

export function MainLayout() {
  const mobileItemClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium ${
      isActive ? 'text-emerald-800' : 'text-slate-500'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 pb-16 md:pb-0">
      <Navbar />

      {!isSupabaseConfigured && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900">
          Supabase environment variables (<code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>) are not configured yet.
          Follow <code className="font-mono">README.md</code> to connect your project.
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />

      {/* Mobile Bottom Navigation (compact 56px = ~7% viewport height) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid h-14 grid-cols-5 border-t border-slate-200 bg-white md:hidden"
      >
        <NavLink to="/" end className={mobileItemClass}>
          <Home className="h-5 w-5" aria-hidden="true" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/browse" className={mobileItemClass}>
          <Compass className="h-5 w-5" aria-hidden="true" />
          <span>Browse</span>
        </NavLink>
        <NavLink to="/dashboard/listings/new" className={mobileItemClass}>
          <PlusCircle className="h-5 w-5" aria-hidden="true" />
          <span>Sell</span>
        </NavLink>
        <NavLink to="/dashboard/wishlist" className={mobileItemClass}>
          <Heart className="h-5 w-5" aria-hidden="true" />
          <span>Saved</span>
        </NavLink>
        <NavLink to="/dashboard/messages" className={mobileItemClass}>
          <MessageSquare className="h-5 w-5" aria-hidden="true" />
          <span>Chat</span>
        </NavLink>
      </nav>
    </div>
  );
}
