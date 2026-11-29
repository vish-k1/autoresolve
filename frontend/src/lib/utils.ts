import { ComplaintStatus, ComplaintCategory, ComplaintVisibility, UserRole, AcademicYear, Division } from '../types';

/**
 * The API returns naive UTC timestamps ("2026-11-29T19:43:00") with no zone.
 * `new Date()` would read those as local time, so mark them as UTC first.
 */
export const parseDate = (value: string): Date =>
  new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`);

export const formatDate = (dateString: string): string => {
  const date = parseDate(dateString);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDateShort = (dateString: string): string => {
  const date = parseDate(dateString);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const isOverdue = (deadline?: string, status?: ComplaintStatus): boolean => {
  if (!deadline) return false;
  if (status === ComplaintStatus.RESOLVED || status === ComplaintStatus.CLOSED) return false;
  return parseDate(deadline) < new Date();
};

export const getStatusColor = (status: ComplaintStatus): string => {
  switch (status) {
    case ComplaintStatus.SUBMITTED:
      return 'bg-gray-100 text-gray-800';
    case ComplaintStatus.ASSIGNED:
      return 'bg-blue-100 text-blue-800';
    case ComplaintStatus.IN_PROGRESS:
      return 'bg-indigo-100 text-indigo-800';
    case ComplaintStatus.UNDER_REVIEW:
      return 'bg-purple-100 text-purple-800';
    case ComplaintStatus.RESOLVED:
      return 'bg-green-100 text-green-800';
    case ComplaintStatus.CLOSED:
      return 'bg-gray-100 text-gray-800';
    case ComplaintStatus.REVIEW_REQUESTED:
      return 'bg-yellow-100 text-yellow-800';
    case ComplaintStatus.ESCALATED:
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

export const getStatusLabel = (status: ComplaintStatus): string => {
  switch (status) {
    case ComplaintStatus.SUBMITTED:
      return 'Submitted';
    case ComplaintStatus.ASSIGNED:
      return 'Assigned';
    case ComplaintStatus.IN_PROGRESS:
      return 'In Progress';
    case ComplaintStatus.UNDER_REVIEW:
      return 'Under Review';
    case ComplaintStatus.RESOLVED:
      return 'Resolved';
    case ComplaintStatus.CLOSED:
      return 'Closed';
    case ComplaintStatus.REVIEW_REQUESTED:
      return 'Review Requested';
    case ComplaintStatus.ESCALATED:
      return 'Escalated';
    default:
      return status;
  }
};

export const getCategoryLabel = (category: ComplaintCategory): string => {
  switch (category) {
    case ComplaintCategory.TEACHER_RELATED:
      return 'Teacher Related';
    case ComplaintCategory.CLASSROOM:
      return 'Classroom';
    case ComplaintCategory.CLEANING:
      return 'Cleaning & Housekeeping';
    case ComplaintCategory.LAB:
      return 'Computer Lab & Equipment';
    case ComplaintCategory.LIFT:
      return 'Lift & Infrastructure';
    case ComplaintCategory.TIMETABLE:
      return 'Timetable & Academic';
    case ComplaintCategory.FACILITIES:
      return 'Facilities & Maintenance';
    case ComplaintCategory.OTHER:
      return 'Other';
    default:
      return category;
  }
};

export const getVisibilityLabel = (visibility: ComplaintVisibility): string => {
  switch (visibility) {
    case ComplaintVisibility.PUBLIC:
      return 'Public';
    case ComplaintVisibility.CONFIDENTIAL:
      return 'Confidential';
    case ComplaintVisibility.ANONYMOUS:
      return 'Anonymous';
    default:
      return visibility;
  }
};

export const getRoleLabel = (role: UserRole): string => {
  switch (role) {
    case UserRole.STUDENT:
      return 'Student';
    case UserRole.CLASS_TEACHER:
      return 'Class Teacher';
    case UserRole.HOD:
      return 'HOD';
    case UserRole.PRINCIPAL:
      return 'Principal';
    default:
      return role;
  }
};

export const getAcademicYearLabel = (year: AcademicYear): string => {
  return `Year ${year}`;
};

export const getFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const getFileIcon = (mimeType: string): string => {
  if (mimeType.startsWith('image/')) return '🖼️';
  if (mimeType === 'application/pdf') return '📄';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  return '📎';
};

export const canUserAccessComplaint = (
  complaint: any,
  user: any
): boolean => {
  if (!user) return false;
  
  switch (user.role) {
    case UserRole.STUDENT:
      return complaint.student_id === user.id;
    case UserRole.CLASS_TEACHER:
      return complaint.assigned_teacher_id === user.id;
    case UserRole.HOD:
      return !complaint.is_against_hod || complaint.accused_teacher_id !== user.id;
    case UserRole.PRINCIPAL:
      return true;
    default:
      return false;
  }
};

export const getAvailableStatusTransitions = (
  currentStatus: ComplaintStatus,
  userRole: UserRole
): ComplaintStatus[] => {
  const transitions: Record<ComplaintStatus, Record<UserRole, ComplaintStatus[]>> = {
    [ComplaintStatus.SUBMITTED]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS],
      [UserRole.HOD]: [ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED],
    },
    [ComplaintStatus.ASSIGNED]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW],
      [UserRole.HOD]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW, ComplaintStatus.ESCALATED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW, ComplaintStatus.ESCALATED],
    },
    [ComplaintStatus.IN_PROGRESS]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED],
      [UserRole.HOD]: [ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED],
    },
    [ComplaintStatus.UNDER_REVIEW]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS],
      [UserRole.HOD]: [ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED],
    },
    [ComplaintStatus.RESOLVED]: {
      [UserRole.STUDENT]: [ComplaintStatus.REVIEW_REQUESTED],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS],
      [UserRole.HOD]: [ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS],
      [UserRole.PRINCIPAL]: [ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS],
    },
    [ComplaintStatus.CLOSED]: {
      [UserRole.STUDENT]: [ComplaintStatus.REVIEW_REQUESTED],
      [UserRole.CLASS_TEACHER]: [],
      [UserRole.HOD]: [],
      [UserRole.PRINCIPAL]: [],
    },
    [ComplaintStatus.REVIEW_REQUESTED]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED],
      [UserRole.HOD]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED],
    },
    [ComplaintStatus.ESCALATED]: {
      [UserRole.STUDENT]: [],
      [UserRole.CLASS_TEACHER]: [],
      [UserRole.HOD]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED],
      [UserRole.PRINCIPAL]: [ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED],
    },
  };
  
  return transitions[currentStatus]?.[userRole] || [];
};

/** One colour per status, shared by badges, timeline dots and charts. */
export const STATUS_META: Record<ComplaintStatus, { label: string; color: string; bg: string }> = {
  [ComplaintStatus.SUBMITTED]: { label: 'Submitted', color: '#475467', bg: '#f2f4f7' },
  [ComplaintStatus.ASSIGNED]: { label: 'Assigned', color: '#175cd3', bg: '#eff8ff' },
  [ComplaintStatus.IN_PROGRESS]: { label: 'In Progress', color: '#b54708', bg: '#fffaeb' },
  [ComplaintStatus.UNDER_REVIEW]: { label: 'Under Review', color: '#6941c6', bg: '#f4f3ff' },
  [ComplaintStatus.RESOLVED]: { label: 'Resolved', color: '#067647', bg: '#ecfdf3' },
  [ComplaintStatus.CLOSED]: { label: 'Closed', color: '#344054', bg: '#eaecf0' },
  [ComplaintStatus.REVIEW_REQUESTED]: { label: 'Review Requested', color: '#c4320a', bg: '#fff6ed' },
  [ComplaintStatus.ESCALATED]: { label: 'Escalated', color: '#d92d20', bg: '#fef3f2' },
};

/** Chart colour for each status — slightly brighter than the badge text colour. */
export const STATUS_CHART_COLOR: Record<ComplaintStatus, string> = {
  [ComplaintStatus.SUBMITTED]: '#98a2b3',
  [ComplaintStatus.ASSIGNED]: '#2e90fa',
  [ComplaintStatus.IN_PROGRESS]: '#f79009',
  [ComplaintStatus.UNDER_REVIEW]: '#7a5af8',
  [ComplaintStatus.RESOLVED]: '#17b26a',
  [ComplaintStatus.CLOSED]: '#475467',
  [ComplaintStatus.REVIEW_REQUESTED]: '#ef6820',
  [ComplaintStatus.ESCALATED]: '#f04438',
};

export const CATEGORY_SHORT_LABEL: Record<ComplaintCategory, string> = {
  [ComplaintCategory.TEACHER_RELATED]: 'Teacher',
  [ComplaintCategory.CLASSROOM]: 'Classroom',
  [ComplaintCategory.CLEANING]: 'Cleaning',
  [ComplaintCategory.LAB]: 'Lab',
  [ComplaintCategory.LIFT]: 'Lift',
  [ComplaintCategory.TIMETABLE]: 'Timetable',
  [ComplaintCategory.FACILITIES]: 'Facilities',
  [ComplaintCategory.OTHER]: 'Other',
};

export const getInitials = (name?: string): string =>
  (name || '?')
    .replace(/^(Dr|Prof|Mr|Mrs|Ms)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

export const timeAgo = (dateString: string): string => {
  const seconds = Math.round((Date.now() - parseDate(dateString).getTime()) / 1000);
  const abs = Math.abs(seconds);
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, 'second'], [3600, 'minute'], [86400, 'hour'], [604800, 'day'], [2629800, 'week'], [31557600, 'month'], [Infinity, 'year'],
  ];
  const divisors = [1, 60, 3600, 86400, 604800, 2629800, 31557600];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (let i = 0; i < units.length; i++) {
    if (abs < units[i][0]) return rtf.format(-Math.round(seconds / divisors[i]), units[i][1]);
  }
  return formatDateShort(dateString);
};

export const getErrorMessage = (error: unknown, fallback: string): string => {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, '');
  return fallback;
};
