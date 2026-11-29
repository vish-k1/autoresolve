import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FilePlus2, Inbox, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AcademicYear, ComplaintCategory, ComplaintListItem, ComplaintStatus, Division } from '../types';
import { complaintsApi } from '../lib/api';
import { getCategoryLabel, getStatusLabel } from '../lib/utils';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { EmptyState, PageHeader } from './ui/Page';
import { ComplaintTable } from './ComplaintTable';

interface ComplaintListProps {
  endpoint: 'my' | 'assigned' | 'division' | 'all' | 'escalated';
  title: string;
  description?: string;
  showStudent?: boolean;
  showAssignedTeacher?: boolean;
}

const PAGE_SIZE = 15;
const emptyFilters = { status: '', category: '', academic_year: '', division: '' };

export const ComplaintListPage: React.FC<ComplaintListProps> = ({
  endpoint,
  title,
  description,
  showStudent = false,
  showAssignedTeacher = false,
}) => {
  const lockedStatus = endpoint === 'escalated' ? ComplaintStatus.ESCALATED : '';
  const isStudentView = endpoint === 'my';

  const [complaints, setComplaints] = useState<ComplaintListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });
  const [filters, setFilters] = useState({ ...emptyFilters, status: lockedStatus });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  // Debounce typing so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    complaintsApi
      .list({
        page,
        page_size: PAGE_SIZE,
        search: search || undefined,
        status: filters.status || undefined,
        category: filters.category || undefined,
        academic_year: filters.academic_year || undefined,
        division: filters.division || undefined,
        scope: endpoint === 'assigned' || endpoint === 'division' ? endpoint : undefined,
      })
      .then((res) => {
        if (cancelled) return;
        setComplaints(res.items as unknown as ComplaintListItem[]);
        setMeta({ total: res.total, total_pages: Math.max(1, res.total_pages) });
      })
      .catch(() => !cancelled && toast.error('Failed to load complaints'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [page, search, filters, endpoint]);

  const setFilter = (key: keyof typeof emptyFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const hasFilters =
    !!search || !!filters.category || !!filters.academic_year || !!filters.division || filters.status !== lockedStatus;

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setFilters({ ...emptyFilters, status: lockedStatus });
    setPage(1);
  };

  const from = meta.total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, meta.total);

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        actions={
          isStudentView && (
            <Link to="/complaints/new">
              <Button variant="primary" leftIcon={<FilePlus2 className="h-4 w-4" />}>New complaint</Button>
            </Link>
          )
        }
      />

      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title or tracking ID"
              aria-label="Search complaints"
              className="control h-9 pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!lockedStatus && (
              <select
                value={filters.status}
                onChange={(e) => setFilter('status', e.target.value)}
                className="control h-9 w-auto"
                aria-label="Filter by status"
              >
                <option value="">All statuses</option>
                {Object.values(ComplaintStatus).map((s) => (
                  <option key={s} value={s}>{getStatusLabel(s)}</option>
                ))}
              </select>
            )}
            <select
              value={filters.category}
              onChange={(e) => setFilter('category', e.target.value)}
              className="control h-9 w-auto"
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {Object.values(ComplaintCategory).map((c) => (
                <option key={c} value={c}>{getCategoryLabel(c)}</option>
              ))}
            </select>
            {!isStudentView && (
              <>
                <select
                  value={filters.academic_year}
                  onChange={(e) => setFilter('academic_year', e.target.value)}
                  className="control h-9 w-auto"
                  aria-label="Filter by year"
                >
                  <option value="">All years</option>
                  {Object.values(AcademicYear).map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
                <select
                  value={filters.division}
                  onChange={(e) => setFilter('division', e.target.value)}
                  className="control h-9 w-auto"
                  aria-label="Filter by division"
                >
                  <option value="">All divisions</option>
                  {Object.values(Division).map((d) => (
                    <option key={d} value={d}>Division {d}</option>
                  ))}
                </select>
              </>
            )}
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} leftIcon={<X className="h-3.5 w-3.5" />}>
                Clear
              </Button>
            )}
          </div>
          <p className="text-sm text-muted lg:ml-auto">
            <span className="font-medium text-ink tabular-nums">{meta.total}</span> {meta.total === 1 ? 'complaint' : 'complaints'}
          </p>
        </div>

        {/* Results */}
        {loading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-6 px-5 py-4">
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-2/5" />
                  <div className="skeleton h-3 w-1/4" />
                </div>
                <div className="skeleton h-5 w-20 rounded-full" />
                <div className="skeleton hidden h-4 w-24 sm:block" />
              </div>
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            icon={<Inbox />}
            title={hasFilters ? 'No complaints match your filters' : 'No complaints yet'}
            description={
              hasFilters
                ? 'Try a different search term or clear the filters.'
                : isStudentView
                  ? 'Complaints you raise will show up here.'
                  : 'Complaints routed to you will show up here.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>
              ) : isStudentView ? (
                <Link to="/complaints/new">
                  <Button variant="primary" leftIcon={<FilePlus2 className="h-4 w-4" />}>Raise a complaint</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ComplaintTable
            complaints={complaints}
            showStudent={showStudent}
            showAssignee={showAssignedTeacher}
            showClass={!isStudentView}
            showDeadline
          />
        )}

        {/* Pagination */}
        {!loading && meta.total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-4 border-t border-line px-5 py-3">
            <p className="text-sm text-muted">
              Showing <span className="font-medium text-ink">{from}–{to}</span> of{' '}
              <span className="font-medium text-ink">{meta.total}</span>
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" iconOnly onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm tabular-nums text-muted">
                {page} / {meta.total_pages}
              </span>
              <Button size="sm" iconOnly onClick={() => setPage((p) => p + 1)} disabled={page >= meta.total_pages} aria-label="Next page">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
