import React, { useCallback, useEffect, useState } from 'react';
import { Check, Info, Pencil, RefreshCw, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { CategoryRouting, ComplaintCategory, UserRole } from '../types';
import { routingApi } from '../lib/api';
import { getCategoryLabel, getErrorMessage, getRoleLabel } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader, PageLoader } from '../components/ui/Page';

// determine_routing() in the backend only understands these two roles.
const ASSIGNEES = [UserRole.CLASS_TEACHER, UserRole.HOD];
const MAX_DAYS = 14;

export const RoutingPage: React.FC = () => {
  const [rules, setRules] = useState<CategoryRouting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ComplaintCategory | null>(null);
  const [draft, setDraft] = useState({ default_assignee_role: UserRole.CLASS_TEACHER as string, requires_hod_approval: false, escalation_days: 7 });
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setRules(await routingApi.list());
    } catch {
      toast.error('Failed to load routing rules');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const startEdit = (category: ComplaintCategory, rule?: CategoryRouting) => {
    setEditing(category);
    setDraft({
      default_assignee_role: rule?.default_assignee_role || UserRole.CLASS_TEACHER,
      requires_hod_approval: !!rule?.requires_hod_approval,
      escalation_days: rule?.escalation_days || 7,
    });
  };

  const save = async (category: ComplaintCategory) => {
    setSaving(true);
    try {
      await routingApi.update(category, draft);
      toast.success(`${getCategoryLabel(category)} rule saved`);
      setEditing(null);
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save rule'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Loading routing rules" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Routing rules"
        description="Decide who receives each kind of complaint and how long they have before it is overdue."
        actions={<Button iconOnly onClick={fetchData} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></Button>}
      />

      <div className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-sm text-muted shadow-card">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
        <p>
          Rules apply to <span className="font-medium text-ink">new</span> complaints. Complaints about a teacher always go to the HOD,
          and complaints about the HOD always go to the Principal, whatever their category.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Sent to</th>
                <th>HOD approval</th>
                <th className="w-[30%]">Escalation window</th>
                <th className="w-px"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {Object.values(ComplaintCategory).map((category) => {
                const rule = rules.find((r) => r.category === category);
                const isEditing = editing === category;
                const days = isEditing ? draft.escalation_days : rule?.escalation_days || 7;
                return (
                  <tr key={category} className={isEditing ? 'bg-brand-soft/40' : ''}>
                    <td className="whitespace-nowrap font-medium text-ink">{getCategoryLabel(category)}</td>
                    <td>
                      {isEditing ? (
                        <select
                          className="control h-9 w-auto"
                          value={draft.default_assignee_role}
                          onChange={(e) => setDraft((d) => ({ ...d, default_assignee_role: e.target.value }))}
                          aria-label="Sent to"
                        >
                          {ASSIGNEES.map((r) => <option key={r} value={r}>{getRoleLabel(r)}</option>)}
                        </select>
                      ) : (
                        <Badge tone={rule?.default_assignee_role === UserRole.HOD ? 'brand' : 'neutral'}>
                          {rule?.default_assignee_role === UserRole.CLASS_TEACHER || !rule?.default_assignee_role
                            ? 'Class teacher'
                            : getRoleLabel(rule.default_assignee_role)}
                        </Badge>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="checkbox"
                            checked={draft.requires_hod_approval}
                            onChange={(e) => setDraft((d) => ({ ...d, requires_hod_approval: e.target.checked }))}
                          />
                          Required
                        </label>
                      ) : rule?.requires_hod_approval ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                          <ShieldCheck className="h-4 w-4 text-brand" /> Required
                        </span>
                      ) : (
                        <span className="text-sm text-faint">Not required</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        {isEditing ? (
                          <input
                            type="range"
                            min={1}
                            max={MAX_DAYS}
                            value={draft.escalation_days}
                            onChange={(e) => setDraft((d) => ({ ...d, escalation_days: Number(e.target.value) }))}
                            className="flex-1"
                            style={{ accentColor: 'var(--brand)' }}
                            aria-label="Escalation days"
                          />
                        ) : (
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hover">
                            <div
                              className={`h-full rounded-full ${days <= 3 ? 'bg-red-400' : days <= 5 ? 'bg-amber-400' : 'bg-indigo-400'}`}
                              style={{ width: `${Math.min(days / MAX_DAYS, 1) * 100}%` }}
                            />
                          </div>
                        )}
                        <span className="w-14 text-right text-sm font-medium tabular-nums text-ink">{days} day{days > 1 ? 's' : ''}</span>
                      </div>
                    </td>
                    <td>
                      {isEditing ? (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" iconOnly onClick={() => setEditing(null)} aria-label="Cancel"><X className="h-4 w-4" /></Button>
                          <Button size="sm" variant="primary" onClick={() => save(category)} loading={saving} leftIcon={<Check className="h-4 w-4" />}>Save</Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          iconOnly
                          onClick={() => startEdit(category, rule)}
                          aria-label={`Edit ${getCategoryLabel(category)} rule`}
                          disabled={editing !== null}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
