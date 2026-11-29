import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Search, UserCheck, UserX, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { AcademicYear, Division, User, UserRole } from '../types';
import { usersApi } from '../lib/api';
import { formatDateShort, getErrorMessage, getRoleLabel } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge, BadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { Avatar, EmptyState, PageHeader, PageLoader } from '../components/ui/Page';

const ROLE_TONE: Record<UserRole, BadgeTone> = {
  [UserRole.STUDENT]: 'neutral',
  [UserRole.CLASS_TEACHER]: 'success',
  [UserRole.HOD]: 'brand',
  [UserRole.PRINCIPAL]: 'warning',
};

const emptyForm = {
  email: '',
  password: '',
  full_name: '',
  role: UserRole.CLASS_TEACHER as UserRole,
  academic_year: '1',
  division: 'A',
  is_active: true,
};

export const UsersPage: React.FC = () => {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [showInactive, setShowInactive] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<User | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState<User | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setUsers(await usersApi.list());
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const counts = useMemo(
    () => users.reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] || 0) + 1 }), {} as Record<string, number>),
    [users]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => !roleFilter || u.role === roleFilter)
      .filter((u) => showInactive || u.is_active)
      .filter((u) => !q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.full_name.localeCompare(b.full_name));
  }, [users, roleFilter, showInactive, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setFormOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({
      email: u.email,
      password: '',
      full_name: u.full_name,
      role: u.role,
      academic_year: u.academic_year || '1',
      division: u.division || 'A',
      is_active: u.is_active,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const needsClass = form.role === UserRole.STUDENT;

  const save = async () => {
    const e: Record<string, string> = {};
    if (!form.full_name.trim()) e.full_name = 'Enter a name';
    if (!editing) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Enter a valid email';
      if (form.password.length < 8) e.password = 'Use at least 8 characters';
    }
    setFormErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      if (editing) {
        await usersApi.update(editing.id, {
          full_name: form.full_name.trim(),
          role: form.role,
          academic_year: needsClass ? (form.academic_year as AcademicYear) : undefined,
          division: needsClass ? (form.division as Division) : undefined,
          is_active: form.is_active,
        });
        toast.success('User updated');
      } else {
        await usersApi.create({
          email: form.email.trim(),
          password: form.password,
          full_name: form.full_name.trim(),
          role: form.role,
          academic_year: needsClass ? form.academic_year : undefined,
          division: needsClass ? form.division : undefined,
        });
        toast.success(`${form.full_name.trim()} added`);
      }
      setFormOpen(false);
      fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, editing ? 'Failed to update user' : 'Failed to create user'));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (u: User, active: boolean) => {
    setToggleBusy(true);
    try {
      await usersApi.update(u.id, { is_active: active });
      toast.success(`${u.full_name} ${active ? 'reactivated' : 'deactivated'}`);
      setDeactivating(null);
      fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update user'));
    } finally {
      setToggleBusy(false);
    }
  };

  if (loading) return <PageLoader label="Loading users" />;

  const roleTabs: { value: UserRole | ''; label: string; count: number }[] = [
    { value: '', label: 'All', count: users.length },
    ...Object.values(UserRole).map((r) => ({ value: r, label: getRoleLabel(r), count: counts[r] || 0 })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Manage staff and student accounts."
        actions={
          <>
            <Button iconOnly onClick={fetchUsers} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></Button>
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>Add user</Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="tabs px-3" role="tablist" aria-label="Filter by role">
          {roleTabs.map((t) => (
            <button key={t.value || 'all'} role="tab" aria-selected={roleFilter === t.value} className="tab" onClick={() => setRoleFilter(t.value)}>
              {t.label}
              <span className="tab-count">{t.count}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search users"
              className="control h-9 pl-9"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" className="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            Show deactivated
          </label>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={<Users />} title="No users found" description="Try a different search or role." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Class</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th className="w-px"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((u) => (
                  <tr key={u.id} className={u.is_active ? '' : 'opacity-60'}>
                    <td>
                      <span className="flex items-center gap-3">
                        <Avatar name={u.full_name} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">
                            {u.full_name}
                            {u.id === me?.id && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                          </span>
                          <span className="block truncate text-xs text-muted">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td><Badge tone={ROLE_TONE[u.role]}>{getRoleLabel(u.role)}</Badge></td>
                    <td className="whitespace-nowrap text-muted">
                      {u.role === UserRole.STUDENT && u.academic_year ? `Year ${u.academic_year} · Div ${u.division}` : '—'}
                    </td>
                    <td>{u.is_active ? <Badge tone="success" dot>Active</Badge> : <Badge dot>Deactivated</Badge>}</td>
                    <td className="whitespace-nowrap text-muted">{formatDateShort(u.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" iconOnly onClick={() => openEdit(u)} aria-label={`Edit ${u.full_name}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {u.id !== me?.id &&
                          (u.is_active ? (
                            <Button size="sm" variant="danger-ghost" iconOnly onClick={() => setDeactivating(u)} aria-label={`Deactivate ${u.full_name}`}>
                              <UserX className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button size="sm" variant="ghost" iconOnly onClick={() => setActive(u, true)} aria-label={`Reactivate ${u.full_name}`}>
                              <UserCheck className="h-4 w-4" />
                            </Button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit user' : 'Add user'}
        description={editing ? editing.email : 'They can sign in straight away with the password you set.'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={save} loading={saving}>{editing ? 'Save changes' : 'Add user'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input label="Full name" required value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} placeholder="Prof. Anita Rao" error={formErrors.full_name} />
          {!editing && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Email" required type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="name@college.edu" error={formErrors.email} />
              <Input label="Password" required type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} placeholder="At least 8 characters" error={formErrors.password} autoComplete="new-password" />
            </div>
          )}
          <Select
            label="Role"
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as UserRole }))}
            options={Object.values(UserRole).map((r) => ({ value: r, label: getRoleLabel(r) }))}
            hint={form.role === UserRole.CLASS_TEACHER ? 'Assign their divisions from the Division assignment page.' : undefined}
          />
          {needsClass && (
            <div className="grid grid-cols-2 gap-4">
              <Select label="Academic year" value={form.academic_year} onChange={(e) => setForm((f) => ({ ...f, academic_year: e.target.value }))} options={Object.values(AcademicYear).map((y) => ({ value: y, label: `Year ${y}` }))} />
              <Select label="Division" value={form.division} onChange={(e) => setForm((f) => ({ ...f, division: e.target.value }))} options={Object.values(Division).map((d) => ({ value: d, label: `Division ${d}` }))} />
            </div>
          )}
          {editing && editing.id !== me?.id && (
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-2">
              <input type="checkbox" className="checkbox" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
              Account is active
            </label>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deactivating}
        onClose={() => setDeactivating(null)}
        onConfirm={() => deactivating && setActive(deactivating, false)}
        loading={toggleBusy}
        title="Deactivate user?"
        confirmLabel="Deactivate"
        description={
          deactivating && (
            <>
              <span className="font-medium text-ink">{deactivating.full_name}</span> will no longer be able to sign in. You can reactivate them at any time.
            </>
          )
        }
      />
    </div>
  );
};
