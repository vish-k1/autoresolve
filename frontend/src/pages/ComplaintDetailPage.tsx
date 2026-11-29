import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, ArrowRightLeft, CalendarClock, Check, Copy, Download, Eye, EyeOff, FileText, Image as ImageIcon, Lock,
  MessageSquareText, RotateCcw, Shield, StickyNote, UserRound,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Complaint, ComplaintStatus, ComplaintVisibility, User, UserRole } from '../types';
import { complaintsApi, getEvidenceUrl, usersApi } from '../lib/api';
import {
  formatDate, formatDateShort, getAvailableStatusTransitions, getCategoryLabel, getErrorMessage, getFileSize,
  getRoleLabel, getVisibilityLabel, parseDate, STATUS_CHART_COLOR, STATUS_META, timeAgo,
} from '../lib/utils';
import { Card, CardHeader } from '../components/ui/Card';
import { Badge, OverdueBadge, StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select, Textarea } from '../components/ui/Field';
import { Avatar, EmptyState, PageLoader } from '../components/ui/Page';

type TimelineEvent = {
  id: string;
  at: string;
  color: string;
  icon: React.ReactNode;
  title: React.ReactNode;
  body?: React.ReactNode;
  by?: string;
  internal?: boolean;
};

const MetaRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2.5">
    <dt className="shrink-0 text-[13px] text-muted">{label}</dt>
    <dd className="text-right text-[13px] font-medium text-ink">{children}</dd>
  </div>
);

export const ComplaintDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const complaintId = Number(id);

  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [copied, setCopied] = useState(false);

  // Form state
  const [nextStatus, setNextStatus] = useState<ComplaintStatus | ''>('');
  const [statusMessage, setStatusMessage] = useState('');
  const [visibleToStudent, setVisibleToStudent] = useState(true);
  const [showReassign, setShowReassign] = useState(false);
  const [reassignTo, setReassignTo] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [note, setNote] = useState('');

  const role = user?.role ?? UserRole.STUDENT;
  const isStudent = role === UserRole.STUDENT;
  const isAdmin = role === UserRole.HOD || role === UserRole.PRINCIPAL;

  const load = useCallback(async () => {
    try {
      setComplaint(await complaintsApi.get(complaintId));
    } catch (error) {
      toast.error(getErrorMessage(error, 'Complaint not found'));
      navigate('/dashboard', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [complaintId, navigate]);

  useEffect(() => {
    if (complaintId) load();
  }, [complaintId, load]);

  useEffect(() => {
    if (isAdmin) usersApi.getTeachers().then(setTeachers).catch(() => setTeachers([]));
  }, [isAdmin]);

  const run = async (key: string, action: () => Promise<unknown>, success: string, fallback: string) => {
    setBusy(key);
    try {
      await action();
      toast.success(success);
      await load();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, fallback));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const timeline = useMemo<TimelineEvent[]>(() => {
    if (!complaint) return [];
    const events: TimelineEvent[] = [];
    const hasReviewRequests = complaint.review_requests.length > 0;
    complaint.status_updates.forEach((u) => {
      // The review request itself is shown below with its outcome; skip the duplicate status row.
      if (hasReviewRequests && u.new_status === ComplaintStatus.REVIEW_REQUESTED) return;
      const meta = STATUS_META[u.new_status];
      events.push({
        id: `s${u.id}`,
        at: u.created_at,
        color: STATUS_CHART_COLOR[u.new_status],
        icon: <span className="h-2 w-2 rounded-full bg-white" />,
        title: u.old_status ? (
          <>Status changed to <span style={{ color: meta.color }}>{meta.label}</span></>
        ) : (
          'Complaint submitted'
        ),
        body: u.message && u.message !== 'Complaint submitted' ? u.message : undefined,
        by: u.author_name ? `${u.author_name}${u.author_role ? ` · ${getRoleLabel(u.author_role)}` : ''}` : undefined,
        internal: !isStudent && !u.is_visible_to_student,
      });
    });
    complaint.reassignments.forEach((r) => {
      events.push({
        id: `r${r.id}`,
        at: r.created_at,
        color: '#6366f1',
        icon: <ArrowRightLeft className="h-3 w-3 text-white" />,
        title: <>Reassigned from {r.from_teacher_name || 'Unassigned'} to {r.to_teacher_name}</>,
        body: r.reason,
        by: r.reassigned_by_name,
      });
    });
    complaint.review_requests.forEach((r) => {
      events.push({
        id: `v${r.id}`,
        at: r.created_at,
        color: '#ef6820',
        icon: <RotateCcw className="h-3 w-3 text-white" />,
        title: (
          <span className="inline-flex flex-wrap items-center gap-2">
            Review requested
            {r.status !== 'pending' && (
              <Badge tone={r.status === 'approved' ? 'success' : 'neutral'}>{r.status === 'approved' ? 'Approved' : 'Rejected'}</Badge>
            )}
          </span>
        ),
        body: (
          <>
            {r.reason}
            {r.review_notes && <span className="mt-1 block text-muted">Decision note: {r.review_notes}</span>}
          </>
        ),
        by: r.requester_name,
      });
    });
    return events.sort((a, b) => parseDate(b.at).getTime() - parseDate(a.at).getTime());
  }, [complaint, isStudent]);

  if (loading) return <PageLoader label="Loading complaint" />;
  if (!complaint) return null;

  const isAssignedTeacher = role === UserRole.CLASS_TEACHER && complaint.assigned_teacher_id === user?.id;
  const canManage = isAdmin || isAssignedTeacher;
  const transitions = canManage ? getAvailableStatusTransitions(complaint.status, role) : [];
  const canRequestReview =
    isStudent &&
    complaint.student_id === user?.id &&
    [ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED].includes(complaint.status) &&
    !complaint.review_requests.some((r) => r.status === 'pending');
  const pendingReview = complaint.review_requests.find((r) => r.status === 'pending');
  const studentLabel =
    complaint.visibility === ComplaintVisibility.ANONYMOUS && !isStudent ? 'Anonymous' : complaint.student_name || 'Student';

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(complaint.tracking_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const submitStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nextStatus) return;
    const ok = await run(
      'status',
      () => complaintsApi.updateStatus(complaint.id, { new_status: nextStatus, message: statusMessage.trim() || undefined, is_visible_to_student: visibleToStudent }),
      `Status updated to ${STATUS_META[nextStatus].label}`,
      'Failed to update status'
    );
    if (ok) {
      setNextStatus('');
      setStatusMessage('');
      setVisibleToStudent(true);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div>
        <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={copyId}
            className="group inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-0.5 transition-colors hover:border-line-strong"
            title="Copy tracking ID"
          >
            <span className="tracking-id">{complaint.tracking_id}</span>
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5 text-faint group-hover:text-muted" />}
          </button>
          <StatusBadge status={complaint.status} />
          {complaint.is_overdue && <OverdueBadge />}
          {complaint.is_against_teacher && <Badge tone="warning" icon={<Shield />}>About a teacher</Badge>}
          {complaint.is_against_hod && <Badge tone="danger" icon={<Shield />}>About the HOD</Badge>}
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{complaint.title}</h1>
        <p className="mt-1.5 text-sm text-muted">
          {getCategoryLabel(complaint.category)} · Raised by {studentLabel} · {timeAgo(complaint.created_at)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main column */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Description" />
            <p className="whitespace-pre-wrap p-5 text-[14.5px] leading-7 text-ink-2">{complaint.description}</p>
          </Card>

          {complaint.evidence.length > 0 && (
            <Card>
              <CardHeader title="Evidence" description={`${complaint.evidence.length} file${complaint.evidence.length > 1 ? 's' : ''} attached`} />
              <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
                {complaint.evidence.map((file) => {
                  const url = getEvidenceUrl(file.file_path);
                  const isImage = file.mime_type.startsWith('image/');
                  return (
                    <a
                      key={file.id}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-3 rounded-lg border border-line p-2.5 transition-colors hover:border-line-strong hover:bg-subtle"
                    >
                      {isImage ? (
                        <img src={url} alt="" className="h-12 w-12 shrink-0 rounded-md border border-line object-cover" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-hover text-muted">
                          {file.mime_type === 'application/pdf' ? <FileText className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{file.original_filename}</span>
                        <span className="block text-xs text-muted">{getFileSize(file.file_size)} · {formatDateShort(file.uploaded_at)}</span>
                      </span>
                      <Download className="h-4 w-4 shrink-0 text-faint group-hover:text-ink" />
                    </a>
                  );
                })}
              </div>
            </Card>
          )}

          <Card>
            <CardHeader title="Activity" description={isStudent ? 'Updates shared with you' : 'Full history of this complaint'} />
            {timeline.length ? (
              <ol className="p-5">
                {timeline.map((event, i) => (
                  <li key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < timeline.length - 1 && <span className="absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px bg-line" aria-hidden="true" />}
                    <span
                      className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-4 ring-surface"
                      style={{ background: event.color }}
                    >
                      {event.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-sm font-medium text-ink">{event.title}</p>
                        {event.internal && <Badge tone="neutral" icon={<Lock />}>Staff only</Badge>}
                      </div>
                      {event.body && <div className="mt-1.5 rounded-lg bg-subtle px-3 py-2 text-sm text-ink-2">{event.body}</div>}
                      <p className="mt-1 text-xs text-muted" title={formatDate(event.at)}>
                        {event.by && <>{event.by} · </>}
                        {timeAgo(event.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState icon={<CalendarClock />} title="No activity yet" />
            )}
          </Card>

          {!isStudent && (
            <Card>
              <CardHeader icon={<StickyNote />} title="Internal notes" description="Only staff can see these. Students never do." />
              <div className="space-y-4 p-5">
                {complaint.internal_notes.length === 0 && <p className="text-sm text-muted">No notes yet.</p>}
                {complaint.internal_notes.map((n) => (
                  <div key={n.id} className="flex gap-3">
                    <Avatar name={n.author_name} size="sm" />
                    <div className="min-w-0 flex-1 rounded-lg border border-line bg-subtle px-3.5 py-2.5">
                      <p className="text-xs text-muted">
                        <span className="font-medium text-ink">{n.author_name}</span> · {timeAgo(n.created_at)}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-ink-2">{n.content}</p>
                    </div>
                  </div>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!note.trim()) return;
                    if (await run('note', () => complaintsApi.addInternalNote(complaint.id, note.trim()), 'Note added', 'Failed to add note')) setNote('');
                  }}
                  className="flex gap-3 border-t border-line pt-4"
                >
                  <Avatar name={user?.full_name} size="sm" />
                  <div className="flex-1 space-y-2">
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Add a note for other staff…" aria-label="Internal note" />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" variant="secondary" disabled={!note.trim()} loading={busy === 'note'}>
                        Add note
                      </Button>
                    </div>
                  </div>
                </form>
              </div>
            </Card>
          )}
        </div>

        {/* Side column */}
        <div className="space-y-6">
          {transitions.length > 0 && (
            <Card>
              <CardHeader title="Update status" />
              <form onSubmit={submitStatus} className="space-y-4 p-5">
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="New status">
                  {transitions.map((s) => {
                    const meta = STATUS_META[s];
                    const selected = nextStatus === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setNextStatus(selected ? '' : s)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-medium transition-all ${
                          selected ? 'ring-2 ring-offset-1' : 'border-line hover:border-line-strong'
                        }`}
                        style={selected ? { color: meta.color, background: meta.bg, borderColor: meta.color, ['--tw-ring-color' as string]: meta.color } : { color: '#344054' }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_CHART_COLOR[s] }} />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                {nextStatus && (
                  <div className="animate-fade-in space-y-3">
                    <Textarea
                      label="Message"
                      rows={3}
                      value={statusMessage}
                      onChange={(e) => setStatusMessage(e.target.value)}
                      placeholder="What changed? (optional)"
                    />
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-2">
                      <input type="checkbox" className="checkbox" checked={visibleToStudent} onChange={(e) => setVisibleToStudent(e.target.checked)} />
                      Show this update to the student
                    </label>
                    <Button type="submit" variant="primary" fullWidth loading={busy === 'status'}>
                      Move to {STATUS_META[nextStatus].label}
                    </Button>
                  </div>
                )}
              </form>
            </Card>
          )}

          {canManage && pendingReview && (
            <Card className="border-orange-200">
              <CardHeader icon={<RotateCcw />} title="Review requested" description={`By ${pendingReview.requester_name} · ${timeAgo(pendingReview.created_at)}`} />
              <div className="space-y-3 p-5">
                <p className="rounded-lg bg-subtle px-3 py-2 text-sm text-ink-2">{pendingReview.reason}</p>
                <Textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} rows={2} placeholder="Decision note (optional)" aria-label="Decision note" />
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    loading={busy === 'reject'}
                    onClick={async () => {
                      if (await run('reject', () => complaintsApi.decideReview(complaint.id, pendingReview.id, { status: 'rejected', review_notes: reviewNotes.trim() || undefined }), 'Review rejected', 'Failed to update review')) setReviewNotes('');
                    }}
                  >
                    Keep resolved
                  </Button>
                  <Button
                    variant="primary"
                    loading={busy === 'approve'}
                    onClick={async () => {
                      if (await run('approve', () => complaintsApi.decideReview(complaint.id, pendingReview.id, { status: 'approved', review_notes: reviewNotes.trim() || undefined }), 'Complaint reopened', 'Failed to update review')) setReviewNotes('');
                    }}
                  >
                    Reopen
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {canRequestReview && (
            <Card>
              <CardHeader icon={<RotateCcw />} title="Not satisfied?" description="Ask for this complaint to be reviewed again." />
              <form
                className="space-y-3 p-5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!reviewReason.trim()) return;
                  if (await run('review', () => complaintsApi.requestReview(complaint.id, reviewReason.trim()), 'Review requested', 'Failed to request review')) setReviewReason('');
                }}
              >
                <Textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} rows={3} placeholder="Explain why the resolution did not work for you" aria-label="Reason for review" />
                <Button type="submit" variant="primary" fullWidth disabled={!reviewReason.trim()} loading={busy === 'review'}>
                  Request review
                </Button>
              </form>
            </Card>
          )}

          <Card>
            <CardHeader title="Details" />
            <dl className="divide-y divide-line px-5 py-1.5">
              <MetaRow label="Category">{getCategoryLabel(complaint.category)}</MetaRow>
              <MetaRow label="Privacy">
                <span className="inline-flex items-center gap-1.5">
                  {complaint.visibility === ComplaintVisibility.ANONYMOUS ? <EyeOff className="h-3.5 w-3.5 text-muted" /> : complaint.visibility === ComplaintVisibility.CONFIDENTIAL ? <Lock className="h-3.5 w-3.5 text-muted" /> : <Eye className="h-3.5 w-3.5 text-muted" />}
                  {getVisibilityLabel(complaint.visibility)}
                </span>
              </MetaRow>
              <MetaRow label="Class">Year {complaint.academic_year} · Division {complaint.division}</MetaRow>
              {!isStudent && (
                <MetaRow label="Raised by">
                  <span className="inline-flex items-center gap-1.5">
                    {studentLabel === 'Anonymous' ? <EyeOff className="h-3.5 w-3.5 text-muted" /> : <UserRound className="h-3.5 w-3.5 text-muted" />}
                    {studentLabel}
                  </span>
                </MetaRow>
              )}
              <MetaRow label="Assigned to">{complaint.assigned_teacher_name || <span className="text-muted">{complaint.is_against_hod ? 'Principal' : 'HOD'}</span>}</MetaRow>
              <MetaRow label="Submitted">{formatDate(complaint.created_at)}</MetaRow>
              {complaint.deadline && (
                <MetaRow label="Due by">
                  <span className={complaint.is_overdue ? 'text-danger' : ''}>{formatDate(complaint.deadline)}</span>
                </MetaRow>
              )}
              {complaint.resolved_at && <MetaRow label="Resolved"><span className="text-success">{formatDate(complaint.resolved_at)}</span></MetaRow>}
            </dl>
            {isAdmin && (
              <div className="border-t border-line p-4">
                {showReassign ? (
                  <form
                    className="animate-fade-in space-y-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!reassignTo || !reassignReason.trim()) return;
                      const ok = await run('reassign', () => complaintsApi.reassign(complaint.id, { to_teacher_id: Number(reassignTo), reason: reassignReason.trim() }), 'Complaint reassigned', 'Failed to reassign');
                      if (ok) {
                        setShowReassign(false);
                        setReassignTo('');
                        setReassignReason('');
                      }
                    }}
                  >
                    <Select
                      label="Reassign to"
                      value={reassignTo}
                      onChange={(e) => setReassignTo(e.target.value)}
                      placeholder="Select a teacher"
                      options={teachers.filter((t) => t.id !== complaint.assigned_teacher_id).map((t) => ({ value: String(t.id), label: t.full_name }))}
                    />
                    <Textarea label="Reason" rows={2} value={reassignReason} onChange={(e) => setReassignReason(e.target.value)} placeholder="Why is this being reassigned?" />
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => setShowReassign(false)} className="flex-1">Cancel</Button>
                      <Button type="submit" variant="primary" className="flex-1" disabled={!reassignTo || !reassignReason.trim()} loading={busy === 'reassign'}>
                        Reassign
                      </Button>
                    </div>
                  </form>
                ) : (
                  <Button variant="secondary" fullWidth leftIcon={<ArrowRightLeft className="h-4 w-4" />} onClick={() => setShowReassign(true)}>
                    Reassign
                  </Button>
                )}
              </div>
            )}
          </Card>

          {isStudent && (
            <p className="flex items-start gap-2 px-1 text-xs text-muted">
              <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              You will see updates here as staff work on your complaint. <Link to="/complaints" className="font-medium text-brand">All complaints</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
