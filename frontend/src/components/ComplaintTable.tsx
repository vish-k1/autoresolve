import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, EyeOff } from 'lucide-react';
import { ComplaintListItem, ComplaintVisibility } from '../types';
import { formatDateShort, getCategoryLabel, timeAgo } from '../lib/utils';
import { OverdueBadge, StatusBadge } from './ui/Badge';

interface ComplaintTableProps {
  complaints: ComplaintListItem[];
  showStudent?: boolean;
  showAssignee?: boolean;
  showClass?: boolean;
  showDeadline?: boolean;
}

export const ComplaintTable: React.FC<ComplaintTableProps> = ({
  complaints,
  showStudent = false,
  showAssignee = false,
  showClass = false,
  showDeadline = false,
}) => {
  const navigate = useNavigate();
  const open = (id: number) => navigate(`/complaints/${id}`);

  return (
    <div className="table-wrap">
      <table className="data-table is-clickable">
        <thead>
          <tr>
            <th>Complaint</th>
            <th>Status</th>
            {showStudent && <th>Raised by</th>}
            {showAssignee && <th>Assigned to</th>}
            {showClass && <th>Class</th>}
            <th>Submitted</th>
            {showDeadline && <th>Due</th>}
            <th className="w-10"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        <tbody>
          {complaints.map((c) => (
            <tr
              key={c.id}
              onClick={() => open(c.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), open(c.id))}
              tabIndex={0}
              aria-label={`Open complaint ${c.tracking_id}: ${c.title}`}
              className="group focus-visible:bg-subtle focus-visible:outline-none"
            >
              <td className="min-w-[260px] max-w-[420px]">
                <p className="truncate font-medium text-ink">{c.title}</p>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                  <span className="tracking-id text-[11.5px]">{c.tracking_id}</span>
                  <span className="text-faint">·</span>
                  <span className="truncate">{getCategoryLabel(c.category)}</span>
                </p>
              </td>
              <td>
                <div className="flex items-center gap-1.5">
                  <StatusBadge status={c.status} />
                  {c.is_overdue && <OverdueBadge />}
                </div>
              </td>
              {showStudent && (
                <td className="whitespace-nowrap">
                  {c.visibility === ComplaintVisibility.ANONYMOUS || c.student_name === 'Anonymous' ? (
                    <span className="inline-flex items-center gap-1.5 text-muted"><EyeOff className="h-3.5 w-3.5" /> Anonymous</span>
                  ) : (
                    c.student_name || '—'
                  )}
                </td>
              )}
              {showAssignee && (
                <td className="whitespace-nowrap">
                  {c.assigned_teacher_name || <span className="text-faint">Unassigned</span>}
                </td>
              )}
              {showClass && (
                <td className="whitespace-nowrap text-muted">Y{c.academic_year} · Div {c.division}</td>
              )}
              <td className="whitespace-nowrap text-muted" title={formatDateShort(c.created_at)}>
                {timeAgo(c.created_at)}
              </td>
              {showDeadline && (
                <td className={`whitespace-nowrap ${c.is_overdue ? 'font-medium text-danger' : 'text-muted'}`}>
                  {c.deadline ? formatDateShort(c.deadline) : '—'}
                </td>
              )}
              <td className="text-right">
                <ChevronRight className="ml-auto h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
