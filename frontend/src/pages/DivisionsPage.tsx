import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Plus, RefreshCw, Trash2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { AcademicYear, Division, DivisionAssignment, User } from '../types';
import { divisionsApi, usersApi } from '../lib/api';
import { formatDateShort, getErrorMessage } from '../lib/utils';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Field';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { Avatar, PageHeader, PageLoader } from '../components/ui/Page';

const YEARS = Object.values(AcademicYear);
const DIVISIONS = Object.values(Division);

export const DivisionsPage: React.FC = () => {
  const [assignments, setAssignments] = useState<DivisionAssignment[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ academic_year: string; division: string; teacher_id: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<DivisionAssignment | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [a, t] = await Promise.all([divisionsApi.list(), usersApi.getTeachers()]);
      setAssignments(a.filter((x) => x.is_active));
      setTeachers(t);
    } catch {
      toast.error('Failed to load division assignments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const slot = (year: string, division: string) =>
    assignments.filter((a) => a.academic_year === year && a.division === division);

  const save = async () => {
    if (!modal?.teacher_id) return;
    setSaving(true);
    try {
      await divisionsApi.create({ teacher_id: Number(modal.teacher_id), academic_year: modal.academic_year, division: modal.division });
      toast.success(`Assigned to Year ${modal.academic_year}, Division ${modal.division}`);
      setModal(null);
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to assign teacher'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await divisionsApi.delete(removing.id);
      toast.success(`${removing.teacher_name} removed from Year ${removing.academic_year}, Division ${removing.division}`);
      setRemoving(null);
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to remove assignment'));
    } finally {
      setRemoveBusy(false);
    }
  };

  if (loading) return <PageLoader label="Loading divisions" />;

  const uncovered = YEARS.flatMap((y) => DIVISIONS.map((d) => [y, d])).filter(([y, d]) => slot(y, d).length === 0).length;
  const modalAvailable = modal ? teachers.filter((t) => !slot(modal.academic_year, modal.division).some((a) => a.teacher_id === t.id)) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Division assignment"
        description="Choose which class teacher receives complaints from each year and division."
        actions={
          <>
            <Button iconOnly onClick={fetchData} aria-label="Refresh"><RefreshCw className="h-4 w-4" /></Button>
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModal({ academic_year: '1', division: 'A', teacher_id: '' })}>
              Assign teacher
            </Button>
          </>
        }
      />

      {uncovered > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-warning-soft px-4 py-3 text-sm text-warning">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-medium">{uncovered} {uncovered === 1 ? 'division has' : 'divisions have'} no class teacher.</span>{' '}
            Complaints from those classes will go to the HOD instead.
          </p>
        </div>
      )}

      <div className="space-y-6">
        {YEARS.map((year) => (
          <section key={year}>
            <h2 className="mb-3 text-sm font-semibold text-ink">Year {year}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {DIVISIONS.map((division) => {
                const items = slot(year, division);
                return (
                  <Card key={division} className="flex flex-col">
                    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-soft text-sm font-semibold text-brand-ink">
                          {year}{division}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-ink">Division {division}</p>
                          <p className="text-xs text-muted">Year {year}</p>
                        </div>
                      </div>
                      {items.length ? (
                        <Badge tone="success" dot>{items.length} teacher{items.length > 1 ? 's' : ''}</Badge>
                      ) : (
                        <Badge tone="warning" dot>Unassigned</Badge>
                      )}
                    </div>
                    <div className="flex-1 p-3">
                      {items.length ? (
                        <ul className="space-y-1">
                          {items.map((a) => (
                            <li key={a.id} className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-subtle">
                              <Avatar name={a.teacher_name} size="sm" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-ink">{a.teacher_name}</p>
                                <p className="text-xs text-muted">Since {formatDateShort(a.assigned_at)}</p>
                              </div>
                              <Button
                                variant="danger-ghost"
                                size="sm"
                                iconOnly
                                onClick={() => setRemoving(a)}
                                aria-label={`Remove ${a.teacher_name}`}
                                className="opacity-60 group-hover:opacity-100 focus:opacity-100"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="px-2 py-2 text-sm text-muted">No teacher assigned yet.</p>
                      )}
                    </div>
                    <div className="border-t border-line px-3 py-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<UserPlus className="h-4 w-4" />}
                        onClick={() => setModal({ academic_year: year, division, teacher_id: '' })}
                      >
                        Add teacher
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title="Assign a class teacher"
        description="Complaints from this division will be routed to them."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
            <Button variant="primary" onClick={save} disabled={!modal?.teacher_id} loading={saving}>Assign</Button>
          </>
        }
      >
        {modal && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Academic year"
                value={modal.academic_year}
                onChange={(e) => setModal({ ...modal, academic_year: e.target.value, teacher_id: '' })}
                options={YEARS.map((y) => ({ value: y, label: `Year ${y}` }))}
              />
              <Select
                label="Division"
                value={modal.division}
                onChange={(e) => setModal({ ...modal, division: e.target.value, teacher_id: '' })}
                options={DIVISIONS.map((d) => ({ value: d, label: `Division ${d}` }))}
              />
            </div>
            <Select
              label="Teacher"
              value={modal.teacher_id}
              onChange={(e) => setModal({ ...modal, teacher_id: e.target.value })}
              placeholder={modalAvailable.length ? 'Select a teacher' : 'Every teacher is already assigned here'}
              options={modalAvailable.map((t) => ({ value: String(t.id), label: t.full_name }))}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        loading={removeBusy}
        title="Remove assignment?"
        confirmLabel="Remove"
        description={
          removing && (
            <>
              <span className="font-medium text-ink">{removing.teacher_name}</span> will stop receiving complaints from Year{' '}
              {removing.academic_year}, Division {removing.division}. Complaints already assigned to them are not affected.
            </>
          )
        }
      />
    </div>
  );
};
