import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlarmClock, ArrowDown, ArrowUp, CheckCircle2, Files, LayoutGrid, List, Plus, RefreshCw, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { AcademicYear, Division, DivisionAssignment, TeacherWorkload, User } from '../types';
import { divisionsApi, statsApi, usersApi } from '../lib/api';
import { getErrorMessage } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge, BadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { Avatar, EmptyState, PageHeader, PageLoader, StatCard } from '../components/ui/Page';

type SortKey = 'teacher_name' | 'assigned_count' | 'resolved_count' | 'overdue_count';

const health = (t: TeacherWorkload): { label: string; tone: BadgeTone } => {
  if (t.assigned_count === 0) return { label: 'No complaints', tone: 'neutral' };
  if (t.overdue_count > 0 && t.overdue_count / t.assigned_count >= 0.5) return { label: 'Needs attention', tone: 'danger' };
  if (t.overdue_count > 0) return { label: 'Some overdue', tone: 'warning' };
  return { label: 'On track', tone: 'success' };
};

export const WorkloadPage: React.FC = () => {
  const [workload, setWorkload] = useState<TeacherWorkload[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [divisions, setDivisions] = useState<DivisionAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'table' | 'cards'>('table');
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'assigned_count', dir: 'desc' });
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ teacher_id: '', academic_year: '1', division: 'A' });
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [w, t, d] = await Promise.all([statsApi.getTeacherWorkload(), usersApi.getTeachers(), divisionsApi.list()]);
      setWorkload(w);
      setTeachers(t);
      setDivisions(d);
    } catch {
      toast.error('Failed to load workload data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sorted = useMemo(
    () =>
      [...workload].sort((a, b) => {
        const av = a[sort.key];
        const bv = b[sort.key];
        const cmp = typeof av === 'string' ? av.localeCompare(bv as string) : (av as number) - (bv as number);
        return sort.dir === 'asc' ? cmp : -cmp;
      }),
    [workload, sort]
  );

  const divisionsFor = (teacherId: number) =>
    divisions.filter((d) => d.teacher_id === teacherId && d.is_active).map((d) => `Y${d.academic_year}-${d.division}`);

  const toggleSort = (key: SortKey) =>
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

  const SortHeader: React.FC<{ k: SortKey; children: React.ReactNode; right?: boolean }> = ({ k, children, right }) => (
    <th className={right ? 'text-right' : ''} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => toggleSort(k)} className={`inline-flex items-center gap-1 hover:text-ink ${right ? 'flex-row-reverse' : ''}`}>
        {children}
        {sort.key === k && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
      </button>
    </th>
  );

  const handleAssign = async () => {
    setSaving(true);
    try {
      await divisionsApi.create({ teacher_id: Number(assignForm.teacher_id), academic_year: assignForm.academic_year, division: assignForm.division });
      const t = teachers.find((x) => x.id === Number(assignForm.teacher_id));
      toast.success(`${t?.full_name} now looks after Year ${assignForm.academic_year}, Division ${assignForm.division}`);
      setAssignOpen(false);
      setAssignForm({ teacher_id: '', academic_year: '1', division: 'A' });
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to assign teacher'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading workload" />;

  const totals = workload.reduce(
    (acc, w) => ({ assigned: acc.assigned + w.assigned_count, resolved: acc.resolved + w.resolved_count, overdue: acc.overdue + w.overdue_count }),
    { assigned: 0, resolved: 0, overdue: 0 }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher workload"
        description="See who is carrying the most complaints and where things are slipping."
        actions={
          <>
            <Button iconOnly onClick={fetchData} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></Button>
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAssignOpen(true)}>Assign division</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active teachers" value={teachers.length} icon={<Users />} tone="brand" />
        <StatCard label="Assigned complaints" value={totals.assigned} icon={<Files />} tone="blue" />
        <StatCard label="Resolved" value={totals.resolved} icon={<CheckCircle2 />} tone="green" />
        <StatCard label="Overdue" value={totals.overdue} icon={<AlarmClock />} tone="red" />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{workload.length} teachers</p>
        <div className="segmented" role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')} className="inline-flex items-center gap-1.5">
            <List className="h-3.5 w-3.5" /> Table
          </button>
          <button type="button" aria-pressed={view === 'cards'} onClick={() => setView('cards')} className="inline-flex items-center gap-1.5">
            <LayoutGrid className="h-3.5 w-3.5" /> Cards
          </button>
        </div>
      </div>

      {workload.length === 0 ? (
        <Card>
          <EmptyState icon={<Users />} title="No teachers yet" description="Add class teachers from the Users page." />
        </Card>
      ) : view === 'table' ? (
        <Card className="overflow-hidden">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <SortHeader k="teacher_name">Teacher</SortHeader>
                  <th>Divisions</th>
                  <SortHeader k="assigned_count" right>Assigned</SortHeader>
                  <SortHeader k="resolved_count" right>Resolved</SortHeader>
                  <SortHeader k="overdue_count" right>Overdue</SortHeader>
                  <th className="text-right">Avg. days</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((t) => {
                  const h = health(t);
                  const divs = divisionsFor(t.teacher_id);
                  return (
                    <tr key={t.teacher_id}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={t.teacher_name} size="sm" />
                          <span className="whitespace-nowrap font-medium text-ink">{t.teacher_name}</span>
                        </span>
                      </td>
                      <td>
                        <span className="flex flex-wrap gap-1">
                          {divs.length ? divs.map((d) => <Badge key={d} tone="brand">{d}</Badge>) : <span className="text-faint">None</span>}
                        </span>
                      </td>
                      <td className="text-right tabular-nums font-medium text-ink">{t.assigned_count}</td>
                      <td className="text-right tabular-nums">{t.resolved_count}</td>
                      <td className={`text-right tabular-nums ${t.overdue_count ? 'font-medium text-danger' : ''}`}>{t.overdue_count}</td>
                      <td className="text-right tabular-nums text-muted">{t.avg_resolution_days ?? '—'}</td>
                      <td><Badge tone={h.tone} dot>{h.label}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((t) => {
            const h = health(t);
            const rate = t.assigned_count ? (t.resolved_count / t.assigned_count) * 100 : 0;
            const divs = divisionsFor(t.teacher_id);
            return (
              <Card key={t.teacher_id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={t.teacher_name} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{t.teacher_name}</p>
                      <p className="text-xs text-muted">{divs.length ? divs.join(', ') : 'No division'}</p>
                    </div>
                  </div>
                  <Badge tone={h.tone} dot>{h.label}</Badge>
                </div>
                <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line text-center">
                  {[
                    ['Assigned', t.assigned_count, 'text-ink'],
                    ['Resolved', t.resolved_count, 'text-success'],
                    ['Overdue', t.overdue_count, t.overdue_count ? 'text-danger' : 'text-ink'],
                  ].map(([label, value, color]) => (
                    <div key={label as string} className="py-3">
                      <p className={`text-xl font-semibold tabular-nums ${color}`}>{value}</p>
                      <p className="text-xs text-muted">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted">Resolution rate</span>
                    <span className="font-medium tabular-nums text-ink">{Math.round(rate)}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-hover">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${rate}%` }} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign a division"
        description="The teacher will receive complaints raised in this division."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAssign} disabled={!assignForm.teacher_id} loading={saving}>Assign</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Teacher"
            value={assignForm.teacher_id}
            onChange={(e) => setAssignForm((f) => ({ ...f, teacher_id: e.target.value }))}
            placeholder="Select a teacher"
            options={teachers.map((t) => ({ value: String(t.id), label: t.full_name }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Academic year"
              value={assignForm.academic_year}
              onChange={(e) => setAssignForm((f) => ({ ...f, academic_year: e.target.value }))}
              options={Object.values(AcademicYear).map((y) => ({ value: y, label: `Year ${y}` }))}
            />
            <Select
              label="Division"
              value={assignForm.division}
              onChange={(e) => setAssignForm((f) => ({ ...f, division: e.target.value }))}
              options={Object.values(Division).map((d) => ({ value: d, label: `Division ${d}` }))}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
