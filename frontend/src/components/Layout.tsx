import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, ChevronDown, FilePlus2, FileText, Inbox, LayoutDashboard, LogOut, Menu, Route as RouteIcon,
  ShieldAlert, ShieldCheck, UserCog, Users, UsersRound, X, type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types';
import { getRoleLabel } from '../lib/utils';
import { Avatar } from './ui/Page';

interface NavItem {
  group: string;
  name: string;
  href: string;
  icon: LucideIcon;
  roles: UserRole[];
}

const ALL = [UserRole.STUDENT, UserRole.CLASS_TEACHER, UserRole.HOD, UserRole.PRINCIPAL];
const ADMIN = [UserRole.HOD, UserRole.PRINCIPAL];

const navigation: NavItem[] = [
  { group: 'Overview', name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ALL },
  { group: 'Complaints', name: 'My complaints', href: '/complaints', icon: FileText, roles: [UserRole.STUDENT] },
  { group: 'Complaints', name: 'New complaint', href: '/complaints/new', icon: FilePlus2, roles: [UserRole.STUDENT] },
  { group: 'Complaints', name: 'Assigned to me', href: '/complaints/assigned', icon: Inbox, roles: [UserRole.CLASS_TEACHER] },
  { group: 'Complaints', name: 'My divisions', href: '/complaints/division', icon: UsersRound, roles: [UserRole.CLASS_TEACHER] },
  { group: 'Complaints', name: 'All complaints', href: '/complaints/all', icon: FileText, roles: ADMIN },
  { group: 'Complaints', name: 'Escalated', href: '/complaints/escalated', icon: ShieldAlert, roles: [UserRole.PRINCIPAL] },
  { group: 'Insights', name: 'Analytics', href: '/analytics', icon: BarChart3, roles: ADMIN },
  { group: 'Insights', name: 'Teacher workload', href: '/workload', icon: Users, roles: ADMIN },
  { group: 'Administration', name: 'Division assignment', href: '/divisions', icon: UsersRound, roles: ADMIN },
  { group: 'Administration', name: 'Routing rules', href: '/routing', icon: RouteIcon, roles: ADMIN },
  { group: 'Administration', name: 'Users', href: '/users', icon: UserCog, roles: ADMIN },
];

/** Page title for the header, including routes that are not in the sidebar. */
const pageTitle = (pathname: string): string => {
  const exact = navigation.find((item) => item.href === pathname);
  if (exact) return exact.name;
  if (/^\/complaints\/\d+$/.test(pathname)) return 'Complaint details';
  return 'AutoResolve';
};

const Brand: React.FC = () => (
  <Link to="/dashboard" className="flex items-center gap-2.5">
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-400 to-indigo-600 shadow-[0_0_0_1px_rgba(255,255,255,0.1)_inset]">
      <ShieldCheck className="h-[18px] w-[18px] text-white" />
    </span>
    <span className="text-[15px] font-semibold tracking-tight text-white">AutoResolve</span>
  </Link>
);

const Sidebar: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { user } = useAuth();
  const items = navigation.filter((item) => user && item.roles.includes(user.role));

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-slate-900/50 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col transition-transform duration-200 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: 'var(--sidebar)' }}
        aria-label="Sidebar"
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5">
          <Brand />
          <button
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          {items.map((item, index) => (
            <React.Fragment key={item.href}>
              {(index === 0 || items[index - 1].group !== item.group) && <p className="nav-group">{item.group}</p>}
              <NavLink to={item.href} end onClick={onClose} className="nav-item">
                <item.icon className="h-[18px] w-[18px] shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </NavLink>
            </React.Fragment>
          ))}
        </nav>

        <div className="border-t border-white/[0.06] p-4">
          <div className="rounded-lg bg-white/[0.04] px-3 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Signed in as</p>
            <p className="mt-0.5 truncate text-sm font-medium text-slate-200">{user ? getRoleLabel(user.role) : ''}</p>
            {user?.academic_year && user.role === UserRole.STUDENT && (
              <p className="text-xs text-slate-500">Year {user.academic_year} · Division {user.division}</p>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};

const UserMenu: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-hover"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user.full_name} size="sm" />
        <span className="hidden text-left sm:block">
          <span className="block text-[13px] font-medium leading-4 text-ink">{user.full_name}</span>
          <span className="block text-xs leading-4 text-muted">{getRoleLabel(user.role)}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-faint" />
      </button>
      {open && (
        <div role="menu" className="animate-pop-in absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-line bg-surface p-1.5 shadow-pop">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium text-ink">{user.full_name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <button
            role="menuitem"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-hover"
          >
            <LogOut className="h-4 w-4 text-muted" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `${pageTitle(pathname)} · AutoResolve`;
  }, [pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="-ml-1.5 rounded-md p-1.5 text-muted hover:bg-hover hover:text-ink lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="truncate text-sm font-medium text-ink">{pageTitle(pathname)}</p>
          </div>
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
};
