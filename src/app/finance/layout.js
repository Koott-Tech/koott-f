'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { 
  BarChart3, 
  Calendar, 
  DollarSign,
  Receipt,
  TrendingUp,
  LogOut,
  Menu,
  X,
  Wallet,
  FileText,
  Percent,
  CreditCard,
  ChevronDown,
  ChevronRight,
  Users,
  ClipboardList,
  Target,
  Scale,
  Package,
  Landmark,
} from 'lucide-react';
import TaskDock from '@/components/tasks/TaskDock';
import { useAuth } from '@/contexts/AuthContext';
// BoardUI's sheet with the Koott theme: the Finance pages are restyled to the
// admin kit (admin redesign Phase 5) and each wraps itself in its own
// BoardRoot. Safe for the rest of this layout; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';


// Cache removed - always fetch fresh data from API

export default function FinanceLayout({ children }) {
  // Desktop (>= 1024px): open by default, Mobile: closed by default
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return false;
  });
  const { user, isAuthenticated, hasRole, isLoading: authStarting, isConfirming, logout } = useAuth();
  // Until koott-b has confirmed a kept profile (story 10.3): the role shown is koott-b's.
  const authLoading = authStarting || Boolean(isConfirming);
  const router = useRouter();
  const pathname = usePathname();
  
  // (The layout used to fetch the whole finance dashboard on every finance page, and again
  // every 5 minutes, into header stats that nothing displays — the heaviest finance call,
  // twice on /finance itself. Removed; each page loads its own data.)

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.push('/');
        return;
      }
      
      if (!hasRole('finance') && !hasRole('admin') && !hasRole('superadmin')) {
        router.push('/');
        return;
      }
    }
  }, [authLoading, isAuthenticated, hasRole, router]);



  const handleLogout = () => {
    logout();
    router.push('/');
  };

  const navigation = [
    { name: 'Dashboard', href: '/finance', icon: BarChart3 },
    { name: 'Targets & Forecast', href: '/finance/targets', icon: Target },
    { name: 'Sessions', href: '/finance/sessions', icon: Calendar },
    { name: 'Doctors', href: '/finance/doctors', icon: Users },
    { name: 'Groups', href: '/finance/groups', icon: Users },
    { name: 'Users', href: '/finance/users', icon: Users },
    { name: 'Expenses', href: '/finance/expenses', icon: Receipt },
    { name: 'Profit & Loss', href: '/finance/profit-loss', icon: TrendingUp },
    { name: 'Balance Sheet', href: '/finance/balance-sheet', icon: Scale },
    { name: 'Fixed Assets', href: '/finance/assets', icon: Package },
    { name: 'TDS', href: '/finance/tds', icon: Landmark },
    { name: 'Income', href: '/finance/income', icon: DollarSign },
    { name: 'Payouts', href: '/finance/payouts', icon: CreditCard },
    { name: 'Receipts', href: '/finance/receipts', icon: FileText },
    { name: 'Salaries', href: '/finance/salaries', icon: Users },
    { name: 'Tasks', href: '/finance/tasks', icon: ClipboardList },
  ];

  if (authLoading) {
    return (
      <div className="fixed inset-0 w-screen h-screen flex items-center justify-center z-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-b-accent-700"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile header with menu button and key stats */}
      <div 
        className="lg:hidden fixed top-0 left-0 right-0 bg-white z-50 border-b border-gray-200"
        style={!isSidebarOpen ? { boxShadow: '0 2px 8px rgba(63, 46, 115, 0.15)' } : {}}
      >
        <div className="px-4 py-2">
          <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-md hover:bg-gray-100"
        >
              {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
            <h6 className="text-sm font-semibold text-gray-800">Finance</h6>
            <TaskDock inline only="phone" />
          </div>
        </div>
      </div>

      {/* Mobile sidebar overlay and panel */}
      <div 
        className={`lg:hidden fixed inset-0 z-50 transition duration-500 ease-in-out ${
          isSidebarOpen 
            ? 'opacity-100 visible' 
            : 'opacity-0 invisible pointer-events-none'
        }`}
      >
        {/* Backdrop Overlay */}
        <div 
          className={`fixed inset-0 bg-white/30 backdrop-blur-[1px] transition-opacity duration-500 ease-in-out ${
            isSidebarOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setIsSidebarOpen(false)}
          style={{ willChange: 'opacity' }}
        />
        
        {/* Sidebar Panel */}
        <div 
          className={`fixed inset-y-0 right-0 w-64 bg-white shadow-xl border-l border-accent-700/20 will-change-transform ${
            isSidebarOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          style={{ 
            transform: isSidebarOpen ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
            transition: 'transform 500ms cubic-bezier(0.4, 0, 0.2, 1)',
            contain: 'layout style paint',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            zIndex: 40
          }}
        >
        <div className="flex flex-col h-full">
          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center px-4 py-3 rounded-lg transition-colors ${
                    isActive 
                      ? 'bg-accent-700 text-white' 
                      : 'text-gray-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setIsSidebarOpen(false);
                    }
                  }}
                >
                  <Icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-gray-200">
            <button
              onClick={handleLogout}
              className="w-full flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-red-50 hover:text-red-700 transition-colors"
            >
              <LogOut className="h-5 w-5 mr-3" />
              Logout
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* Desktop sidebar (toggleable on lg and above) */}
      <div className={`hidden lg:flex fixed inset-y-0 left-0 w-64 bg-white shadow-lg border-r border-accent-700/20 z-40 transition-transform duration-300 ease-in-out ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col h-full w-full">
          {/* Navigation */}
          <nav className="flex-1 px-4 py-4 space-y-2 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center px-4 py-3 rounded-lg transition-colors ${
                    isActive 
                      ? 'bg-accent-700 text-white' 
                      : 'text-gray-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <Icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-gray-200">
            <button
              onClick={handleLogout}
              className="w-full flex items-center px-4 py-2 text-gray-700 rounded-lg hover:bg-red-50 hover:text-red-700 transition-colors"
            >
              <LogOut className="h-5 w-5 mr-3" />
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Main content (adjust margin based on sidebar state) */}
      <div className={`transition duration-300 ease-in-out ${isSidebarOpen ? 'lg:ml-64' : 'lg:ml-0'}`}>
        {/* Top bar - Fixed header with Finance Stats */}
        <div className={`hidden lg:block bg-white shadow-sm border-b border-gray-200 fixed top-0 right-0 z-30 transition duration-300 ease-in-out ${
          isSidebarOpen ? 'left-64' : 'left-0'
        }`}>
          <div className="px-6 py-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-4">
                {/* Toggle sidebar button */}
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className="p-2 rounded-md hover:bg-gray-100 transition-colors"
                  aria-label="Toggle sidebar"
                >
                  {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
                <h6 className="text-lg font-semibold text-gray-800">Finance Dashboard</h6>
              </div>
              <div className="flex items-center gap-3">
                {user && (
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">{user.email}</span>
                    <span className="ml-2 text-gray-400 capitalize">({user.role})</span>
                  </div>
                )}
                <TaskDock inline only="laptop" />
              </div>
            </div>
          </div>
        </div>

        {/* Page content - Add padding-top to account for fixed header */}
        <main className="pt-20 lg:pt-24">
          {children}
        </main>
      </div>

    </div>
  );
}
