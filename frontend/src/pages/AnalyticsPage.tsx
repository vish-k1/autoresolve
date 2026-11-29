import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlarmClock, BarChart3, CheckCircle2, Files, Gauge, RefreshCw, Timer } from 'lucide-react';
import toast from 'react-hot-toast';
import { AnalyticsData, ComplaintCategory, ComplaintStatus, DashboardStats, TeacherWorkload } from '../types';
import { statsApi } from '../lib/api';
import { CATEGORY_SHORT_LABEL, STATUS_CHART_COLOR, STATUS_META } from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Avatar, EmptyState, PageHeader, PageLoader, StatCard } from '../components/ui/Page';
import { ChartTooltip } from './DashboardPage';

const RANGES = [3, 6, 12] as const;
const axis = { fill: '#667085', fontSize: 12 };

export const AnalyticsPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [workload, setWorkload] = useState<TeacherWorkload[]>([]);
  const [months, setMonths] = useState<(typeof RANGES)[number]>(6);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [s, a, w] = await Promise.all([statsApi.getDashboardStats(), statsApi.getAnalytics(months), statsApi.getTeacherWorkload()]);
      setStats(s);
      setAnalytics(a);
      setWorkload(w);
    } catch {
      toast.error('Failed to load analytics');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [months]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const statusData = useMemo(
    () =>
      Object.values(ComplaintStatus).map((s) => ({
        name: STATUS_META[s].label,
        value: stats?.by_status?.[s] || 0,
        color: STATUS_CHART_COLOR[s],
      })),
    [stats]
  );

  if (loading) return <PageLoader label="Loading analytics" />;

  const total = stats?.total_complaints || 0;
  const trendHasData = analytics?.monthly_trend.some((m) => m.submitted || m.resolved);
  const resolution = (analytics?.avg_resolution_by_category || []).map((r) => ({
    name: CATEGORY_SHORT_LABEL[r.category as ComplaintCategory] || r.category,
    value: r.avg_days,
    count: r.count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="How complaints are flowing through the department."
        actions={
          <>
            <div className="segmented" role="group" aria-label="Time range">
              {RANGES.map((r) => (
                <button key={r} type="button" aria-pressed={months === r} onClick={() => setMonths(r)}>
                  {r} months
                </button>
              ))}
            </div>
            <Button iconOnly onClick={fetchData} aria-label="Refresh" disabled={refreshing}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total complaints" value={total} icon={<Files />} tone="brand" />
        <StatCard label="Resolution rate" value={`${analytics?.resolution_rate ?? 0}%`} icon={<Gauge />} tone="green" hint="Resolved or closed" />
        <StatCard
          label="Avg. time to resolve"
          value={analytics?.avg_resolution_days != null ? `${analytics.avg_resolution_days}d` : '—'}
          icon={<Timer />}
          tone="violet"
          hint={analytics?.avg_resolution_days == null ? 'Nothing resolved yet' : 'Submission → resolution'}
        />
        <StatCard
          label="Overdue"
          value={stats?.overdue_complaints || 0}
          icon={<AlarmClock />}
          tone="red"
          hint={total ? `${Math.round(((stats?.overdue_complaints || 0) / total) * 100)}% of all complaints` : undefined}
        />
      </div>

      <Card>
        <CardHeader
          title="Submitted vs resolved"
          description={`Complaints per month over the last ${months} months`}
          action={
            <div className="hidden items-center gap-4 text-xs text-muted sm:flex">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-indigo-500" /> Submitted</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Resolved</span>
            </div>
          }
        />
        {trendHasData ? (
          <div className="h-72 px-2 py-4">
            <ResponsiveContainer>
              <AreaChart data={analytics?.monthly_trend} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gSubmitted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gResolved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#eaecf0" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={axis} tickMargin={10} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axis} width={36} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#d0d5dd' }} />
                <Area type="monotone" dataKey="submitted" name="Submitted" stroke="#6366f1" strokeWidth={2} fill="url(#gSubmitted)" dot={false} activeDot={{ r: 4 }} />
                <Area type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} fill="url(#gResolved)" dot={false} activeDot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState icon={<BarChart3 />} title="No activity in this period" description="Try a longer time range." />
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="By status" description="Current status of every complaint" />
          {total ? (
            <div className="h-72 px-2 py-4">
              <ResponsiveContainer>
                <BarChart data={statusData} layout="vertical" margin={{ top: 0, right: 32, left: 8, bottom: 0 }} barCategoryGap={6}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={118} interval={0} axisLine={false} tickLine={false} tick={axis} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f2f4f7' }} />
                  <Bar dataKey="value" name="Complaints" radius={[0, 6, 6, 0]} maxBarSize={22} label={{ position: 'right', fill: '#344054', fontSize: 12, fontWeight: 600 }}>
                    {statusData.map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<BarChart3 />} title="No complaints yet" />
          )}
        </Card>

        <Card>
          <CardHeader title="Time to resolve" description="Average days from submission to resolution, by category" />
          {resolution.length ? (
            <div className="h-72 px-2 py-4">
              <ResponsiveContainer>
                <BarChart data={resolution} layout="vertical" margin={{ top: 0, right: 40, left: 8, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={84} interval={0} axisLine={false} tickLine={false} tick={axis} />
                  <Tooltip content={<ChartTooltip unit="days" />} cursor={{ fill: '#f2f4f7' }} />
                  <Bar dataKey="value" name="Avg." fill="#8b5cf6" radius={[0, 6, 6, 0]} maxBarSize={24} label={{ position: 'right', fill: '#344054', fontSize: 12, formatter: (v: number) => `${v}d` }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<CheckCircle2 />} title="Nothing resolved yet" description="Resolution times will appear once complaints are resolved." />
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Teacher performance" description="Assigned, resolved and overdue complaints per teacher" />
        {workload.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th className="text-right">Assigned</th>
                  <th className="text-right">Resolved</th>
                  <th className="text-right">Overdue</th>
                  <th className="w-[28%]">Resolution rate</th>
                  <th className="text-right">Avg. days</th>
                </tr>
              </thead>
              <tbody>
                {workload.map((t) => {
                  const rate = t.assigned_count ? (t.resolved_count / t.assigned_count) * 100 : 0;
                  return (
                    <tr key={t.teacher_id}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={t.teacher_name} size="sm" />
                          <span className="font-medium text-ink">{t.teacher_name}</span>
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{t.assigned_count}</td>
                      <td className="text-right tabular-nums">{t.resolved_count}</td>
                      <td className={`text-right tabular-nums ${t.overdue_count ? 'font-medium text-danger' : ''}`}>{t.overdue_count}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${rate}%` }} />
                          </div>
                          <span className="w-10 text-right text-xs tabular-nums text-muted">{Math.round(rate)}%</span>
                        </div>
                      </td>
                      <td className="text-right tabular-nums text-muted">{t.avg_resolution_days ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<BarChart3 />} title="No teachers yet" />
        )}
      </Card>
    </div>
  );
};
