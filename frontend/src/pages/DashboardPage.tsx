import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlarmClock, ArrowRight, CheckCircle2, CircleDot, FilePlus2, Files, Hourglass, Inbox } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ComplaintCategory, ComplaintListItem, ComplaintStatus, DashboardStats, TeacherWorkload, UserRole } from '../types';
import { complaintsApi, statsApi } from '../lib/api';
import { CATEGORY_SHORT_LABEL, STATUS_CHART_COLOR, STATUS_META } from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Avatar, EmptyState, PageHeader, PageLoader, StatCard } from '../components/ui/Page';
import { ComplaintTable } from '../components/ComplaintTable';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export const ChartTooltip: React.FC<{ active?: boolean; payload?: any[]; label?: string; unit?: string }> = ({
  active, payload, label, unit = 'complaints',
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      {label && <p className="mb-1 font-medium text-ink">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.payload?.color || p.color }} />
          {p.payload?.name && !label ? p.payload.name : p.name}:
          <span className="font-semibold text-ink tabular-nums">{p.value}</span> {unit}
        </p>
      ))}
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [workload, setWorkload] = useState<TeacherWorkload[]>([]);
  const [recent, setRecent] = useState<ComplaintListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const role = user?.role;
  const isAdmin = role === UserRole.HOD || role === UserRole.PRINCIPAL;
  const isStudent = role === UserRole.STUDENT;

  useEffect(() => {
    if (!role) return;
    let cancelled = false;
    (async () => {
      try {
        const [statsData, list, workloadData] = await Promise.all([
          statsApi.getDashboardStats(),
          complaintsApi.list({ page: 1, page_size: 6 }),
          isAdmin ? statsApi.getTeacherWorkload() : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setStats(statsData);
        setRecent(list.items as unknown as ComplaintListItem[]);
        setWorkload(workloadData);
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, isAdmin]);

  const statusData = useMemo(
    () =>
      Object.values(ComplaintStatus)
        .map((s) => ({ key: s, name: STATUS_META[s].label, value: stats?.by_status?.[s] || 0, color: STATUS_CHART_COLOR[s] }))
        .filter((d) => d.value > 0),
    [stats]
  );
  const categoryData = useMemo(
    () =>
      Object.entries(stats?.by_category || {})
        .map(([cat, count]) => ({ name: CATEGORY_SHORT_LABEL[cat as ComplaintCategory] || cat, value: count as number }))
        .sort((a, b) => b.value - a.value),
    [stats]
  );

  if (loading) return <PageLoader label="Loading dashboard" />;

  const total = stats?.total_complaints || 0;
  const firstName = user?.full_name?.replace(/^(Dr|Prof)\.?\s+/i, '').split(' ')[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={
          isStudent
            ? 'Here is where your complaints stand.'
            : role === UserRole.CLASS_TEACHER
              ? 'Complaints assigned to you and raised in your divisions.'
              : 'A department-wide view of every complaint.'
        }
        actions={
          isStudent ? (
            <Link to="/complaints/new">
              <Button variant="primary" leftIcon={<FilePlus2 className="h-4 w-4" />}>New complaint</Button>
            </Link>
          ) : undefined
        }
      />

      <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${isAdmin ? 'xl:grid-cols-5' : 'lg:grid-cols-4'}`}>
        <StatCard label="Total complaints" value={total} icon={<Files />} tone="brand" />
        <StatCard label={isStudent ? 'Awaiting action' : 'New / unactioned'} value={stats?.pending_complaints || 0} icon={<Hourglass />} tone="slate" />
        <StatCard label="In progress" value={stats?.in_progress_complaints || 0} icon={<CircleDot />} tone="amber" />
        <StatCard label="Resolved" value={stats?.resolved_complaints || 0} icon={<CheckCircle2 />} tone="green" />
        {isAdmin && (
          <StatCard
            label="Overdue"
            value={stats?.overdue_complaints || 0}
            icon={<AlarmClock />}
            tone="red"
            hint={total ? `${Math.round(((stats?.overdue_complaints || 0) / total) * 100)}% of all complaints` : undefined}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="By status" description="Where every complaint stands right now" />
          {statusData.length ? (
            <div className="flex flex-col items-center gap-6 p-5 sm:flex-row lg:flex-col xl:flex-row">
              <div className="relative h-44 w-44 shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" innerRadius={58} outerRadius={84} paddingAngle={statusData.length > 1 ? 2 : 0} stroke="none" startAngle={90} endAngle={-270}>
                      {statusData.map((d) => <Cell key={d.key} fill={d.color} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums">{total}</span>
                  <span className="text-xs text-muted">total</span>
                </div>
              </div>
              <ul className="w-full space-y-1">
                {statusData.map((d) => (
                  <li key={d.key} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm">
                    <span className="flex items-center gap-2.5 text-ink-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <span className="flex items-baseline gap-2 tabular-nums">
                      <span className="font-semibold text-ink">{d.value}</span>
                      <span className="w-9 text-right text-xs text-muted">{Math.round((d.value / total) * 100)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState icon={<CircleDot />} title="No complaints yet" />
          )}
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="By category" description="Which areas generate the most complaints" />
          {categoryData.length ? (
            <div className="px-3 py-4" style={{ height: Math.max(200, categoryData.length * 38 + 32) }}>
              <ResponsiveContainer>
                <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }} barCategoryGap={10}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={92} interval={0} axisLine={false} tickLine={false} tick={{ fill: '#475467', fontSize: 12.5 }} />
                  <Tooltip cursor={{ fill: '#f2f4f7' }} content={<ChartTooltip />} />
                  <Bar dataKey="value" name="Complaints" fill="#6366f1" radius={[0, 6, 6, 0]} maxBarSize={26} label={{ position: 'right', fill: '#344054', fontSize: 12, fontWeight: 600 }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<Files />} title="No complaints yet" />
          )}
        </Card>
      </div>

      <div className={`grid grid-cols-1 gap-6 ${isAdmin && workload.length ? 'xl:grid-cols-3' : ''}`}>
        <Card className={`overflow-hidden ${isAdmin && workload.length ? 'xl:col-span-2' : ''}`}>
          <CardHeader
            title="Recent complaints"
            description="The latest activity across your queue"
            action={
              <Link
                to={isStudent ? '/complaints' : role === UserRole.CLASS_TEACHER ? '/complaints/assigned' : '/complaints/all'}
                className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-hover"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {recent.length ? (
            <ComplaintTable complaints={recent} showStudent={!isStudent} />
          ) : (
            <EmptyState
              icon={<Inbox />}
              title="Nothing here yet"
              description={isStudent ? 'When you raise a complaint, you can follow its progress here.' : 'New complaints will appear here as they come in.'}
              action={
                isStudent && (
                  <Link to="/complaints/new">
                    <Button variant="primary" leftIcon={<FilePlus2 className="h-4 w-4" />}>Raise a complaint</Button>
                  </Link>
                )
              }
            />
          )}
        </Card>

        {isAdmin && workload.length > 0 && (
          <Card>
            <CardHeader
              title="Teacher workload"
              description="Open complaints per teacher"
              action={
                <Link to="/workload" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-hover">
                  Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <ul className="divide-y divide-line">
              {[...workload]
                .sort((a, b) => b.assigned_count - a.assigned_count)
                .map((t) => {
                  const max = Math.max(...workload.map((w) => w.assigned_count), 1);
                  return (
                    <li key={t.teacher_id} className="flex items-center gap-3 px-5 py-3.5">
                      <Avatar name={t.teacher_name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium text-ink">{t.teacher_name}</p>
                          <p className="shrink-0 text-xs tabular-nums text-muted">
                            <span className="font-semibold text-ink">{t.assigned_count}</span> assigned
                            {t.overdue_count > 0 && <span className="ml-1.5 font-medium text-danger">{t.overdue_count} overdue</span>}
                          </p>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-hover">
                          <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(t.assigned_count / max) * 100}%` }} />
                        </div>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
};
