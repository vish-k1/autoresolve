export enum UserRole {
  STUDENT = 'student',
  CLASS_TEACHER = 'class_teacher',
  HOD = 'hod',
  PRINCIPAL = 'principal',
}

export enum ComplaintStatus {
  SUBMITTED = 'submitted',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  UNDER_REVIEW = 'under_review',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
  REVIEW_REQUESTED = 'review_requested',
  ESCALATED = 'escalated',
}

export enum ComplaintCategory {
  TEACHER_RELATED = 'teacher_related',
  CLASSROOM = 'classroom',
  CLEANING = 'cleaning',
  LAB = 'lab',
  LIFT = 'lift',
  TIMETABLE = 'timetable',
  FACILITIES = 'facilities',
  OTHER = 'other',
}

export enum ComplaintVisibility {
  PUBLIC = 'public',
  CONFIDENTIAL = 'confidential',
  ANONYMOUS = 'anonymous',
}

export enum AcademicYear {
  YEAR_1 = '1',
  YEAR_2 = '2',
  YEAR_3 = '3',
  YEAR_4 = '4',
}

export enum Division {
  A = 'A',
  B = 'B',
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  academic_year?: AcademicYear;
  division?: Division;
  is_active: boolean;
  created_at: string;
}

export interface Evidence {
  id: number;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface InternalNote {
  id: number;
  content: string;
  author_id: number;
  author_name: string;
  created_at: string;
}

export interface StatusUpdate {
  id: number;
  old_status?: ComplaintStatus;
  new_status: ComplaintStatus;
  message?: string;
  is_visible_to_student: boolean;
  author_id: number;
  author_name: string;
  author_role: UserRole;
  created_at: string;
}

export interface Reassignment {
  id: number;
  from_teacher_id?: number;
  from_teacher_name?: string;
  to_teacher_id: number;
  to_teacher_name: string;
  reassigned_by: number;
  reassigned_by_name: string;
  reason: string;
  created_at: string;
}

export interface ReviewRequest {
  id: number;
  complaint_id: number;
  requested_by: number;
  requester_name: string;
  reason: string;
  status: string;
  reviewed_by?: number;
  reviewer_name?: string;
  reviewed_at?: string;
  review_notes?: string;
  created_at: string;
}

export interface Complaint {
  id: number;
  tracking_id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  visibility: ComplaintVisibility;
  status: ComplaintStatus;
  student_id: number;
  student_name?: string;
  assigned_teacher_id?: number;
  assigned_teacher_name?: string;
  original_teacher_id?: number;
  academic_year: AcademicYear;
  division: Division;
  is_against_teacher: boolean;
  accused_teacher_id?: number;
  is_against_hod: boolean;
  deadline?: string;
  resolved_at?: string;
  closed_at?: string;
  created_at: string;
  updated_at: string;
  evidence: Evidence[];
  status_updates: StatusUpdate[];
  internal_notes: InternalNote[];
  reassignments: Reassignment[];
  review_requests: ReviewRequest[];
  is_overdue?: boolean;
}

export interface ComplaintListItem {
  id: number;
  tracking_id: string;
  title: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  student_name?: string;
  assigned_teacher_name?: string;
  academic_year: AcademicYear;
  division: Division;
  created_at: string;
  deadline?: string;
  is_overdue?: boolean;
  visibility?: ComplaintVisibility;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DashboardStats {
  total_complaints: number;
  pending_complaints: number;
  in_progress_complaints: number;
  resolved_complaints: number;
  overdue_complaints: number;
  by_category: Record<string, number>;
  by_status: Record<string, number>;
}

export interface TeacherWorkload {
  teacher_id: number;
  teacher_name: string;
  assigned_count: number;
  resolved_count: number;
  overdue_count: number;
  avg_resolution_days?: number;
}

export interface DivisionAssignment {
  id: number;
  teacher_id: number;
  teacher_name: string;
  academic_year: AcademicYear;
  division: Division;
  is_active: boolean;
  assigned_at: string;
}

export interface CategoryRouting {
  category: ComplaintCategory;
  default_assignee_role?: UserRole;
  requires_hod_approval: boolean;
  escalation_days: number;
  config?: Record<string, unknown>;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  academic_year: AcademicYear;
  division: Division;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ComplaintCreate {
  title: string;
  description: string;
  category: ComplaintCategory;
  visibility?: ComplaintVisibility;
  academic_year: AcademicYear;
  division: Division;
  is_against_teacher?: boolean;
  accused_teacher_id?: number;
  is_against_hod?: boolean;
}

export interface StatusUpdateCreate {
  new_status: ComplaintStatus;
  message?: string;
  is_visible_to_student?: boolean;
}

export interface InternalNoteCreate {
  content: string;
}

export interface ReassignmentCreate {
  to_teacher_id: number;
  reason: string;
}

export interface ReviewRequestCreate {
  reason: string;
}

export interface DivisionAssignmentCreate {
  teacher_id: number;
  academic_year: AcademicYear;
  division: Division;
}

export interface CategoryRoutingUpdate {
  default_assignee_role?: UserRole;
  requires_hod_approval?: boolean;
  escalation_days?: number;
  config?: Record<string, unknown>;
}
export interface AnalyticsData {
  monthly_trend: { month: string; submitted: number; resolved: number }[];
  avg_resolution_by_category: { category: ComplaintCategory; avg_days: number; count: number }[];
  resolution_rate: number;
  avg_resolution_days: number | null;
}
