from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field
from app.models import UserRole, ComplaintStatus, ComplaintCategory, ComplaintVisibility, AcademicYear, Division


# User schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole
    academic_year: Optional[AcademicYear] = None
    division: Optional[Division] = None


class UserCreate(UserBase):
    password: str = Field(..., min_length=8)


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    academic_year: Optional[AcademicYear] = None
    division: Optional[Division] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


# Complaint schemas
class EvidenceBase(BaseModel):
    filename: str
    original_filename: str
    file_size: int
    mime_type: str


class EvidenceResponse(EvidenceBase):
    id: int
    file_path: str
    uploaded_at: datetime

    class Config:
        from_attributes = True


class InternalNoteBase(BaseModel):
    content: str


class InternalNoteCreate(InternalNoteBase):
    pass


class InternalNoteResponse(InternalNoteBase):
    id: int
    author_id: int
    author_name: str
    created_at: datetime

    class Config:
        from_attributes = True


class StatusUpdateBase(BaseModel):
    new_status: ComplaintStatus
    message: Optional[str] = None
    is_visible_to_student: bool = False


class StatusUpdateCreate(StatusUpdateBase):
    old_status: Optional[ComplaintStatus] = None


class StatusUpdateResponse(StatusUpdateBase):
    id: int
    old_status: Optional[ComplaintStatus]
    author_id: int
    author_name: Optional[str] = None
    author_role: Optional[UserRole] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ReassignmentBase(BaseModel):
    to_teacher_id: int
    reason: str


class ReassignmentCreate(ReassignmentBase):
    from_teacher_id: Optional[int] = None


class ReassignmentResponse(ReassignmentBase):
    id: int
    from_teacher_id: Optional[int]
    from_teacher_name: Optional[str]
    to_teacher_name: str
    reassigned_by: int
    reassigned_by_name: str
    created_at: datetime

    class Config:
        from_attributes = True


class ReviewRequestBase(BaseModel):
    reason: str


class ReviewRequestCreate(ReviewRequestBase):
    pass


class ReviewDecisionUpdate(BaseModel):
    status: str
    review_notes: Optional[str] = None


class ReviewRequestResponse(ReviewRequestBase):
    id: int
    complaint_id: int
    requested_by: int
    requester_name: str
    status: str
    reviewed_by: Optional[int] = None
    reviewer_name: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    review_notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ComplaintBase(BaseModel):
    title: str = Field(..., min_length=5, max_length=500)
    description: str = Field(..., min_length=20)
    category: ComplaintCategory
    visibility: ComplaintVisibility = ComplaintVisibility.PUBLIC
    academic_year: AcademicYear
    division: Division
    is_against_teacher: bool = False
    accused_teacher_id: Optional[int] = None
    is_against_hod: bool = False


class ComplaintCreate(ComplaintBase):
    pass


class ComplaintOut(ComplaintBase):
    # Responses must not re-apply input length rules: older rows (or rows
    # created before validation existed) would otherwise fail to serialize.
    title: str
    description: str


class ComplaintUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[ComplaintCategory] = None
    visibility: Optional[ComplaintVisibility] = None


class ComplaintResponse(ComplaintOut):
    id: int
    tracking_id: str
    status: ComplaintStatus
    student_id: int
    is_overdue: bool = False
    student_name: Optional[str] = None
    assigned_teacher_id: Optional[int] = None
    assigned_teacher_name: Optional[str] = None
    original_teacher_id: Optional[int] = None
    deadline: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    evidence: List[EvidenceResponse] = []
    status_updates: List[StatusUpdateResponse] = []
    internal_notes: List[InternalNoteResponse] = []
    reassignments: List[ReassignmentResponse] = []
    review_requests: List[ReviewRequestResponse] = []

    class Config:
        from_attributes = True


class ComplaintListItem(BaseModel):
    id: int
    tracking_id: str
    title: str
    category: ComplaintCategory
    status: ComplaintStatus
    student_name: Optional[str] = None
    assigned_teacher_name: Optional[str] = None
    academic_year: AcademicYear
    division: Division
    created_at: datetime
    deadline: Optional[datetime] = None
    is_overdue: bool = False

    class Config:
        from_attributes = True


class PaginatedResponse(BaseModel):
    items: List[ComplaintListItem]
    total: int
    page: int
    page_size: int
    total_pages: int


# Division Assignment schemas
class DivisionAssignmentCreate(BaseModel):
    teacher_id: int
    academic_year: AcademicYear
    division: Division


class DivisionAssignmentResponse(BaseModel):
    id: int
    teacher_id: int
    teacher_name: str
    academic_year: AcademicYear
    division: Division
    is_active: bool
    assigned_at: datetime

    class Config:
        from_attributes = True


# Category Routing schemas
class CategoryRoutingUpdate(BaseModel):
    default_assignee_role: Optional[UserRole] = None
    requires_hod_approval: Optional[bool] = None
    escalation_days: Optional[int] = None
    config: Optional[dict] = None


class CategoryRoutingResponse(BaseModel):
    category: ComplaintCategory
    default_assignee_role: Optional[UserRole]
    requires_hod_approval: bool
    escalation_days: int
    config: Optional[dict]

    class Config:
        from_attributes = True


# Statistics schemas
class DashboardStats(BaseModel):
    total_complaints: int
    pending_complaints: int
    in_progress_complaints: int
    resolved_complaints: int
    overdue_complaints: int
    by_category: dict
    by_status: dict


class TeacherWorkload(BaseModel):
    teacher_id: int
    teacher_name: str
    assigned_count: int
    resolved_count: int
    overdue_count: int
    avg_resolution_days: Optional[float] = None


# File upload
class FileUploadResponse(BaseModel):
    filename: str
    file_path: str
    file_size: int
