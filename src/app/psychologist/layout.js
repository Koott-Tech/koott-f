'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  Calendar,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ClipboardList,
} from 'lucide-react';
import TaskDock from '@/components/tasks/TaskDock';
import SafetyAlertButton from '@/components/safety/SafetyAlertButton';
import { useAuth } from '@/contexts/AuthContext';
import { signInUrl } from '@/lib/staffRoles';
// BoardUI's sheet with the Koott theme: the psychologist pages are restyled to
// the admin kit (admin redesign Phase 5) and each wraps itself in its own
// BoardRoot. Safe for the rest of this layout; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

export default function PsychologistLayout({ children }) {
  // Desktop (>= 1024px): open by default, Mobile: closed by default
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      // First visit: open on desktop, closed on mobile
      return window.innerWidth >= 1024;
    }
    return false; // SSR default
  });
  const { user, isAuthenticated, hasRole, isLoading: authStarting, isConfirming, logout } = useAuth();
  // Until koott-b has confirmed a kept profile (story 10.3): the role used is koott-b's.
  const authLoading = authStarting || Boolean(isConfirming);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated()) {
        router.replace(signInUrl(pathname));
        return;
      }
      if (!hasRole('psychologist')) {
        router.push('/');
        return;
      }
    }
  }, [authLoading, isAuthenticated, hasRole, router, pathname]);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  const navigation = [
    { name: 'Dashboard', href: '/psychologist', icon: BarChart3 },
    { name: 'Sessions', href: '/psychologist/sessions', icon: Calendar },
    { name: 'Tasks', href: '/psychologist/tasks', icon: ClipboardList },
    { name: 'Training', href: '/psychologist/training', icon: ClipboardList },
    { name: 'Settings', href: '/psychologist/settings', icon: Settings }
  ];

  if (authLoading) {
    return (
      <div className="fixed inset-0 w-screen h-screen flex items-center justify-center z-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-b-accent-700"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Mobile header with menu button */}
      <div 
        className="lg:hidden fixed top-0 left-0 right-0 bg-white z-50 border-b border-gray-200"
        style={!isSidebarOpen ? { boxShadow: '0 2px 8px rgba(63, 46, 115, 0.15)' } : {}}
      >
        <div className="flex items-center justify-between px-4 py-6 min-h-[4.5rem]">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 rounded-md hover:bg-gray-100"
          >
            {isSidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          <h6 className="text-sm font-semibold text-gray-800">Psychologist Dashboard</h6>
          <TaskDock inline only="phone" />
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
          className={`fixed inset-y-0 left-0 w-64 bg-white shadow-xl border-r border-accent-700/20 will-change-transform ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } lg:translate-x-0`}
          style={{ 
            transform: isSidebarOpen ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
            transition: 'transform 500ms cubic-bezier(0.4, 0, 0.2, 1)',
            contain: 'layout style paint',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            zIndex: 40
          }}
        >
        <div className="flex flex-col h-full">
          {/* Logo/Brand - Mobile only */}
          <div className="lg:hidden h-[4.5rem] px-6 flex items-center border-b border-gray-200">
            <Link
              href="/psychologist"
              className="hover:opacity-80 transition-opacity cursor-pointer"
              aria-label="Koott - Go to psychologist dashboard"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setIsSidebarOpen(false);
                }
              }}
            >
              <img 
                src="/logo-sidebar.png"
                alt="Koott"
                width={110}
                height={36}
                className="object-contain" style={{ height: 36, width: 'auto' }}
              />
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/psychologist' && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  prefetch
                  href={item.href}
                  className={`flex items-center px-4 py-3 text-gray-700 rounded-lg transition-colors ${
                    isActive 
                      ? 'bg-accent-700/10 text-accent-700 font-medium' 
                      : 'hover:bg-accent-700/10 hover:text-accent-700'
                  }`}
                  onClick={() => {
                    // Close mobile sidebar on navigation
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

          {/* Urgent safety path: straight to the clinical lead, never the task queue */}
          <div className="px-4 pb-2"><SafetyAlertButton /></div>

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

      {/* Desktop sidebar (always visible on lg and above) */}
      <div className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-white shadow-lg border-r border-accent-700/20 z-40">
        <div className="flex flex-col h-full w-full">
          {/* Logo/Brand */}
          <div className="h-[4.5rem] px-6 flex items-center border-b border-gray-200">
            <Link
              href="/psychologist"
              className="hover:opacity-80 transition-opacity cursor-pointer"
              aria-label="Koott - Go to psychologist dashboard"
            >
              <img 
                src="/logo-sidebar.png"
                alt="Koott"
                width={110}
                height={36}
                className="object-contain" style={{ height: 36, width: 'auto' }}
              />
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== '/psychologist' && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  prefetch
                  href={item.href}
                  className={`flex items-center px-4 py-3 text-gray-700 rounded-lg transition-colors ${
                    isActive 
                      ? 'bg-accent-700/10 text-accent-700 font-medium' 
                      : 'hover:bg-accent-700/10 hover:text-accent-700'
                  }`}
                >
                  <Icon className="h-5 w-5 mr-3" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Urgent safety path: straight to the clinical lead, never the task queue */}
          <div className="px-4 pb-2"><SafetyAlertButton /></div>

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

      {/* Main content (push right for desktop left sidebar) */}
      <div className={`lg:ml-64 transition duration-300 ease-in-out`}>
        {/* Top bar - Fixed header */}
        <div className="hidden lg:block bg-white shadow-sm border-b border-gray-200 fixed top-0 right-0 left-64 z-30 min-h-[4.5rem]">
          <div className="flex min-h-[4.5rem] items-center px-6">
            <div className="flex w-full items-center justify-between">
              <h6 className="text-lg font-semibold text-gray-800">Psychologist Dashboard</h6>
              <div className="flex items-center gap-3">
                {user && (
                  <div className="text-sm font-medium text-gray-700">
                    {[user.profile?.first_name, user.profile?.last_name].filter(Boolean).join(' ') || user.profile?.name || user.email}
                  </div>
                )}
                <TaskDock inline only="laptop" />
              </div>
            </div>
          </div>
        </div>

        {/* Page content - Add padding-top to account for fixed header */}
        <main className="pt-24 lg:pt-24">
          {children}
        </main>
      </div>
    </div>
  );
}
