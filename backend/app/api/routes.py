from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token, decode_token
from app.schemas import (
    UserCreate, UserUpdate, UserResponse, Token, LoginRequest,
    ComplaintCreate, ComplaintUpdate, ComplaintResponse, ComplaintListItem, PaginatedResponse,
    StatusUpdateCreate, StatusUpdateResponse,
    InternalNoteCreate, InternalNoteResponse,
    ReassignmentCreate, ReassignmentResponse,
    ReviewRequestCreate, ReviewRequestResponse, ReviewDecisionUpdate,
    DivisionAssignmentCreate, DivisionAssignmentResponse,
    CategoryRoutingUpdate, CategoryRoutingResponse,
    DashboardStats, TeacherWorkload, FileUploadResponse,
    EvidenceResponse
)
from app.models import User, Complaint, Evidence, InternalNote, StatusUpdate, Reassignment, ReviewRequest, DivisionAssignment, CategoryRouting, UserRole, ComplaintStatus, ComplaintCategory, ComplaintVisibility, AcademicYear, Division
from app.services import AuthService, FileService, ComplaintService, DivisionService, CategoryRoutingService, StatsService
from app.core.config import settings
from datetime import datetime
import os
import uuid

router = APIRouter()

# Dependency to get current user
from fastapi.security import OAuth2PasswordBearer
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    payload = decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id = int(payload.get("sub"))
    user = AuthService.get_user(db, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive")
    return user


def prepare_complaint_response(complaint: Complaint, current_user: User) -> Complaint:
    """Populate relationship labels consistently and enforce student privacy."""
    if complaint.visibility == ComplaintVisibility.ANONYMOUS and current_user.role != UserRole.STUDENT:
        complaint.student_name = "Anonymous"
    elif complaint.student:
        complaint.student_name = complaint.student.full_name
    complaint.assigned_teacher_name = complaint.assigned_teacher.full_name if complaint.assigned_teacher else None
    complaint.is_overdue = bool(
        complaint.deadline
        and complaint.deadline < datetime.utcnow()
        and complaint.status not in (ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED)
    )

    for note in complaint.internal_notes:
        note.author_name = note.author.full_name if note.author else "Staff"
    for update in complaint.status_updates:
        update.author_name = update.author.full_name if update.author else None
        update.author_role = update.author.role if update.author else None
    for reassignment in complaint.reassignments:
        reassignment.from_teacher_name = reassignment.from_teacher.full_name if reassignment.from_teacher else None
        reassignment.to_teacher_name = reassignment.to_teacher.full_name if reassignment.to_teacher else "Unknown teacher"
        reassignment.reassigned_by_name = reassignment.reassigned_by_user.full_name if reassignment.reassigned_by_user else "Staff"
    for review in complaint.review_requests:
        review.requester_name = review.requester.full_name if review.requester else "Student"
        review.reviewer_name = review.reviewer.full_name if review.reviewer else None

    if current_user.role == UserRole.STUDENT:
        complaint.internal_notes = []
        complaint.status_updates = [u for u in complaint.status_updates if u.is_visible_to_student]
    return complaint


# Auth endpoints
@router.post("/auth/login", response_model=Token)
def login(login_data: LoginRequest, db: Session = Depends(get_db)):
    user = AuthService.authenticate_user(db, login_data.email, login_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = AuthService.create_token(user)
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.get("/auth/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/auth/me", response_model=UserResponse)
def update_current_user(user_data: UserUpdate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user = AuthService.update_user(db, current_user.id, user_data)
    return user


# User management (HOD/Principal)
@router.get("/users", response_model=List[UserResponse])
def list_users(
    role: Optional[UserRole] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    query = db.query(User)
    if role:
        query = query.filter(User.role == role)
    if is_active is not None:
        query = query.filter(User.is_active == is_active)
    return query.all()


@router.post("/users", response_model=UserResponse)
def create_user(user_data: UserCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if AuthService.get_user_by_email(db, user_data.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = AuthService.create_user(db, user_data)
    return user


@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(user_id: int, user_data: UserUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Cannot modify self via this endpoint
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Use /auth/me to update yourself")
    
    user = AuthService.update_user(db, user_id, user_data)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# Complaint endpoints
@router.post("/complaints", response_model=ComplaintResponse)
async def create_complaint(
    title: str = Form(...),
    description: str = Form(...),
    category: ComplaintCategory = Form(...),
    visibility: ComplaintVisibility = Form(ComplaintVisibility.PUBLIC),
    academic_year: AcademicYear = Form(...),
    division: Division = Form(...),
    is_against_teacher: bool = Form(False),
    accused_teacher_id: Optional[int] = Form(None),
    is_against_hod: bool = Form(False),
    files: List[UploadFile] = File([]),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != UserRole.STUDENT:
        raise HTTPException(status_code=403, detail="Only students can submit complaints")
    
    # Validate accused teacher if provided
    if is_against_teacher and accused_teacher_id:
        accused = db.query(User).filter(User.id == accused_teacher_id, User.role == UserRole.CLASS_TEACHER).first()
        if not accused:
            raise HTTPException(status_code=400, detail="Invalid teacher ID")
    
    evidence_files = []
    for file in files:
        if file.filename:
            file_data = FileService.save_file(file, 0)  # complaint_id will be set after creation
            evidence_files.append(file_data)

    complaint_data = ComplaintCreate(
        title=title,
        description=description,
        category=category,
        visibility=visibility,
        academic_year=academic_year,
        division=division,
        is_against_teacher=is_against_teacher,
        accused_teacher_id=accused_teacher_id,
        is_against_hod=is_against_hod
    )

    complaint = ComplaintService.create_complaint(db, complaint_data, current_user, evidence_files)

    # Move temporary evidence files into the complaint-specific directory.
    for evidence in complaint.evidence:
        old_path = evidence.file_path
        new_dir = os.path.join(settings.UPLOAD_DIR, str(complaint.id))
        os.makedirs(new_dir, exist_ok=True)
        new_path = os.path.join(new_dir, evidence.filename)
        if os.path.exists(old_path):
            os.rename(old_path, new_path)
        evidence.file_path = new_path
    db.commit()

    return prepare_complaint_response(complaint, current_user)


@router.get("/complaints", response_model=PaginatedResponse)
def list_complaints(
    page: int = 1,
    page_size: int = 20,
    search: Optional[str] = None,
    status: Optional[ComplaintStatus] = None,
    category: Optional[ComplaintCategory] = None,
    academic_year: Optional[AcademicYear] = None,
    division: Optional[Division] = None,
    scope: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if scope not in (None, "", "assigned", "division"):
        raise HTTPException(status_code=400, detail="scope must be 'assigned' or 'division'")
    page_size = max(1, min(page_size, settings.MAX_PAGE_SIZE))
    result = ComplaintService.get_complaints(db, current_user, page, page_size, status, category, academic_year, division, search, scope or None)
    return result


@router.get("/complaints/{complaint_id}", response_model=ComplaintResponse)
def get_complaint(complaint_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    return prepare_complaint_response(complaint, current_user)


# Also add JSON endpoint for complaint creation
from pydantic import BaseModel
class ComplaintCreateJSON(BaseModel):
    title: str
    description: str
    category: ComplaintCategory
    visibility: ComplaintVisibility = ComplaintVisibility.PUBLIC
    academic_year: AcademicYear
    division: Division
    is_against_teacher: bool = False
    accused_teacher_id: Optional[int] = None
    is_against_hod: bool = False

@router.post("/complaints/json", response_model=ComplaintResponse)
def create_complaint_json(
    complaint_data: ComplaintCreateJSON,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != UserRole.STUDENT:
        raise HTTPException(status_code=403, detail="Only students can submit complaints")
    
    # Validate accused teacher if provided
    if complaint_data.is_against_teacher and complaint_data.accused_teacher_id:
        accused = db.query(User).filter(User.id == complaint_data.accused_teacher_id, User.role == UserRole.CLASS_TEACHER).first()
        if not accused:
            raise HTTPException(status_code=400, detail="Invalid teacher ID")
    
    complaint = ComplaintService.create_complaint(db, complaint_data, current_user)
    return prepare_complaint_response(complaint, current_user)


@router.put("/complaints/{complaint_id}", response_model=ComplaintResponse)
def update_complaint(complaint_id: int, complaint_data: ComplaintUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    # Only student who submitted can update, and only if status is SUBMITTED
    if current_user.role != UserRole.STUDENT or complaint.student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if complaint.status != ComplaintStatus.SUBMITTED:
        raise HTTPException(status_code=400, detail="Cannot update complaint after processing started")
    
    for field, value in complaint_data.model_dump(exclude_unset=True).items():
        setattr(complaint, field, value)
    complaint.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(complaint)
    return prepare_complaint_response(complaint, current_user)


@router.post("/complaints/{complaint_id}/evidence", response_model=EvidenceResponse)
async def upload_evidence(complaint_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    # Only the student who submitted, the assigned teacher, HOD, or Principal can add evidence.
    if current_user.role == UserRole.STUDENT and complaint.student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if current_user.role == UserRole.CLASS_TEACHER and complaint.assigned_teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the assigned teacher can add evidence")
    
    file_data = FileService.save_file(file, complaint_id)
    evidence = Evidence(complaint_id=complaint.id, **file_data)
    db.add(evidence)
    db.commit()
    db.refresh(evidence)
    return evidence


@router.delete("/complaints/{complaint_id}/evidence/{evidence_id}")
def delete_evidence(complaint_id: int, evidence_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if current_user.role == UserRole.STUDENT and complaint.student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    if current_user.role == UserRole.CLASS_TEACHER and complaint.assigned_teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the assigned teacher can delete evidence")
    
    evidence = db.query(Evidence).filter(Evidence.id == evidence_id, Evidence.complaint_id == complaint_id).first()
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found")
    
    FileService.delete_file(evidence.file_path)
    db.delete(evidence)
    db.commit()
    return {"message": "Evidence deleted"}


# Status updates
@router.post("/complaints/{complaint_id}/status", response_model=ComplaintResponse)
def update_complaint_status(complaint_id: int, status_data: StatusUpdateCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.update_status(db, complaint_id, status_data, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found or not authorized")
    return prepare_complaint_response(complaint, current_user)


# Internal notes
@router.post("/complaints/{complaint_id}/notes", response_model=InternalNoteResponse)
def add_internal_note(complaint_id: int, note_data: InternalNoteCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role == UserRole.STUDENT:
        raise HTTPException(status_code=403, detail="Students cannot add internal notes")
    
    note = ComplaintService.add_internal_note(db, complaint_id, note_data.content, current_user)
    if not note:
        raise HTTPException(status_code=404, detail="Complaint not found or not authorized")
    
    note.author_name = current_user.full_name
    return note


@router.get("/complaints/{complaint_id}/notes", response_model=List[InternalNoteResponse])
def get_internal_notes(complaint_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role == UserRole.STUDENT:
        raise HTTPException(status_code=403, detail="Students cannot view internal notes")
    
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    notes = db.query(InternalNote).filter(InternalNote.complaint_id == complaint_id).all()
    for note in notes:
        note.author_name = note.author.full_name
    return notes


# Reassignments
@router.post("/complaints/{complaint_id}/reassign", response_model=ReassignmentResponse)
def reassign_complaint(complaint_id: int, reassignment: ReassignmentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    result = ComplaintService.reassign_complaint(db, complaint_id, reassignment, current_user)
    if not result:
        raise HTTPException(status_code=404, detail="Complaint not found or not authorized")
    
    result.from_teacher_name = result.from_teacher.full_name if result.from_teacher else None
    result.to_teacher_name = result.to_teacher.full_name
    result.reassigned_by_name = result.reassigned_by_user.full_name
    return result


@router.get("/complaints/{complaint_id}/reassignments", response_model=List[ReassignmentResponse])
def get_reassignments(complaint_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    reassignments = db.query(Reassignment).filter(Reassignment.complaint_id == complaint_id).all()
    for r in reassignments:
        r.from_teacher_name = r.from_teacher.full_name if r.from_teacher else None
        r.to_teacher_name = r.to_teacher.full_name
        r.reassigned_by_name = r.reassigned_by_user.full_name
    return reassignments


# Review requests
@router.post("/complaints/{complaint_id}/review", response_model=ReviewRequestResponse)
def request_review(complaint_id: int, review_request: ReviewRequestCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    review = ComplaintService.request_review(db, complaint_id, review_request, current_user)
    if not review:
        raise HTTPException(status_code=404, detail="Complaint not found or review not allowed")
    
    review.requester_name = current_user.full_name
    return review


@router.get("/complaints/{complaint_id}/reviews", response_model=List[ReviewRequestResponse])
def get_reviews(complaint_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    complaint = ComplaintService.get_complaint(db, complaint_id, current_user)
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    reviews = db.query(ReviewRequest).filter(ReviewRequest.complaint_id == complaint_id).all()
    for r in reviews:
        r.requester_name = r.requester.full_name
        r.reviewer_name = r.reviewer.full_name if r.reviewer else None
    return reviews


@router.put("/complaints/{complaint_id}/reviews/{review_id}", response_model=ReviewRequestResponse)
def decide_review(
    complaint_id: int,
    review_id: int,
    decision: ReviewDecisionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    review = ComplaintService.decide_review(
        db, complaint_id, review_id, decision.status, decision.review_notes, current_user
    )
    if not review:
        raise HTTPException(status_code=404, detail="Review request not found or not authorized")
    review.requester_name = review.requester.full_name
    review.reviewer_name = review.reviewer.full_name if review.reviewer else None
    return review


# Division assignments
@router.post("/divisions", response_model=DivisionAssignmentResponse)
def assign_division(assignment: DivisionAssignmentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    assignment_obj = DivisionService.assign_teacher(db, assignment, current_user)
    assignment_obj.teacher_name = assignment_obj.teacher.full_name
    return assignment_obj


@router.get("/divisions", response_model=List[DivisionAssignmentResponse])
def list_divisions(academic_year: Optional[AcademicYear] = None, division: Optional[Division] = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL, UserRole.CLASS_TEACHER]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    assignments = DivisionService.get_assignments(db, academic_year, division)
    for a in assignments:
        a.teacher_name = a.teacher.full_name
    return assignments


@router.delete("/divisions/{assignment_id}")
def remove_division(assignment_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    success = DivisionService.remove_assignment(db, assignment_id, current_user)
    if not success:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return {"message": "Assignment removed"}


# Category routing
@router.get("/routing", response_model=List[CategoryRoutingResponse])
def get_routing(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return CategoryRoutingService.get_all(db)


@router.put("/routing/{category}", response_model=CategoryRoutingResponse)
def update_routing(category: ComplaintCategory, update_data: CategoryRoutingUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return CategoryRoutingService.update(db, category, update_data)


# Statistics
@router.get("/stats/dashboard", response_model=DashboardStats)
def get_dashboard_stats(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return StatsService.get_dashboard_stats(db, current_user)


@router.get("/stats/teacher-workload", response_model=List[TeacherWorkload])
def get_teacher_workload(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return StatsService.get_teacher_workload(db, current_user)


@router.get("/stats/analytics")
def get_analytics(months: int = 6, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return StatsService.get_analytics(db, current_user, max(1, min(months, 24)))


# Get available teachers for assignment
@router.get("/teachers", response_model=List[UserResponse])
def get_teachers(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role not in [UserRole.STUDENT, UserRole.HOD, UserRole.PRINCIPAL]:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(User).filter(User.role == UserRole.CLASS_TEACHER, User.is_active == True).all()
