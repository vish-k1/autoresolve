from datetime import datetime, timedelta
from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_
from app.models import (
    User, Complaint, Evidence, InternalNote, StatusUpdate, 
    Reassignment, ReviewRequest, DivisionAssignment, CategoryRouting,
    UserRole, ComplaintStatus, ComplaintCategory, ComplaintVisibility, AcademicYear, Division
)
from app.schemas import (
    UserCreate, UserUpdate, ComplaintCreate, ComplaintUpdate,
    StatusUpdateCreate, ReassignmentCreate, ReviewRequestCreate,
    DivisionAssignmentCreate, CategoryRoutingUpdate
)
from app.core.security import verify_password, get_password_hash, create_access_token, decode_token
from app.core.config import settings
import os
import uuid
from fastapi import UploadFile, HTTPException


class AuthService:
    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> Optional[User]:
        user = db.query(User).filter(User.email == email).first()
        if not user or not verify_password(password, user.hashed_password):
            return None
        if not user.is_active:
            return None
        return user

    @staticmethod
    def create_user(db: Session, user_data: UserCreate) -> User:
        hashed_password = get_password_hash(user_data.password)
        user = User(
            email=user_data.email,
            hashed_password=hashed_password,
            full_name=user_data.full_name,
            role=user_data.role,
            academic_year=user_data.academic_year,
            division=user_data.division,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def get_user(db: Session, user_id: int) -> Optional[User]:
        return db.query(User).filter(User.id == user_id).first()

    @staticmethod
    def get_user_by_email(db: Session, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email).first()

    @staticmethod
    def update_user(db: Session, user_id: int, user_data: UserUpdate) -> Optional[User]:
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            return None
        for field, value in user_data.model_dump(exclude_unset=True).items():
            setattr(user, field, value)
        user.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def create_token(user: User) -> str:
        return create_access_token(data={"sub": str(user.id), "role": user.role.value})

    @staticmethod
    def verify_token(token: str) -> Optional[dict]:
        return decode_token(token)


class FileService:
    @staticmethod
    def save_file(file: UploadFile, complaint_id: int) -> dict:
        # Validate file extension
        ext = file.filename.split(".")[-1].lower()
        if ext not in settings.ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail="File type not allowed")

        # Create upload directory
        upload_dir = os.path.join(settings.UPLOAD_DIR, str(complaint_id))
        os.makedirs(upload_dir, exist_ok=True)

        # Generate unique filename
        unique_filename = f"{uuid.uuid4()}.{ext}"
        file_path = os.path.join(upload_dir, unique_filename)

        # Save file
        content = file.file.read()
        if len(content) > settings.MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File too large")

        with open(file_path, "wb") as f:
            f.write(content)

        return {
            "filename": unique_filename,
            "original_filename": file.filename,
            "file_path": file_path,
            "file_size": len(content),
            "mime_type": file.content_type or "application/octet-stream"
        }

    @staticmethod
    def delete_file(file_path: str):
        if os.path.exists(file_path):
            os.remove(file_path)


class ComplaintService:
    STATUS_TRANSITIONS = {
        ComplaintStatus.SUBMITTED: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS},
            UserRole.HOD: {ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED},
            UserRole.PRINCIPAL: {ComplaintStatus.ASSIGNED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED},
        },
        ComplaintStatus.ASSIGNED: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW},
            UserRole.HOD: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW, ComplaintStatus.ESCALATED},
            UserRole.PRINCIPAL: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.UNDER_REVIEW, ComplaintStatus.ESCALATED},
        },
        ComplaintStatus.IN_PROGRESS: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED},
            UserRole.HOD: {ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED},
            UserRole.PRINCIPAL: {ComplaintStatus.UNDER_REVIEW, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED},
        },
        ComplaintStatus.UNDER_REVIEW: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS},
            UserRole.HOD: {ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED},
            UserRole.PRINCIPAL: {ComplaintStatus.RESOLVED, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ESCALATED},
        },
        ComplaintStatus.RESOLVED: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS},
            UserRole.HOD: {ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS},
            UserRole.PRINCIPAL: {ComplaintStatus.CLOSED, ComplaintStatus.IN_PROGRESS},
        },
        ComplaintStatus.REVIEW_REQUESTED: {
            UserRole.CLASS_TEACHER: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED},
            UserRole.HOD: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED},
            UserRole.PRINCIPAL: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.ESCALATED},
        },
        ComplaintStatus.ESCALATED: {
            UserRole.HOD: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED},
            UserRole.PRINCIPAL: {ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED},
        },
    }

    @staticmethod
    def generate_tracking_id(db: Session) -> str:
        """Generate unique tracking ID like AR-2024-0001"""
        # Use the highest existing sequence number rather than a row count, so
        # deleted complaints can't cause an ID to be handed out twice.
        year = datetime.utcnow().year
        prefix = f"AR-{year}-"
        existing = db.query(Complaint.tracking_id).filter(
            Complaint.tracking_id.like(f"{prefix}%")
        ).all()
        highest = 0
        for (tid,) in existing:
            try:
                highest = max(highest, int(tid[len(prefix):]))
            except ValueError:
                continue
        return f"{prefix}{highest + 1:04d}"

    @staticmethod
    def determine_routing(db: Session, complaint: ComplaintCreate, student: User) -> tuple:
        """Determine initial assignment based on category and rules"""
        routing = db.query(CategoryRouting).filter(
            CategoryRouting.category == complaint.category
        ).first()

        # Check if complaint is against a teacher
        if complaint.is_against_teacher and complaint.accused_teacher_id:
            accused = db.query(User).filter(User.id == complaint.accused_teacher_id).first()
            if accused and accused.role == UserRole.HOD:
                return UserRole.PRINCIPAL, None  # Goes to Principal
            return UserRole.HOD, None  # Goes to HOD

        # Check if complaint is against HOD
        if complaint.is_against_hod:
            return UserRole.PRINCIPAL, None

        # Default routing from category config
        if routing and routing.default_assignee_role:
            if routing.default_assignee_role == UserRole.CLASS_TEACHER:
                # Find class teacher for student's division
                teacher_assignment = db.query(DivisionAssignment).filter(
                    DivisionAssignment.academic_year == student.academic_year,
                    DivisionAssignment.division == student.division,
                    DivisionAssignment.is_active == True
                ).first()
                if teacher_assignment:
                    return UserRole.CLASS_TEACHER, teacher_assignment.teacher_id
            elif routing.default_assignee_role == UserRole.HOD:
                return UserRole.HOD, None

        # Fallback to class teacher
        teacher_assignment = db.query(DivisionAssignment).filter(
            DivisionAssignment.academic_year == student.academic_year,
            DivisionAssignment.division == student.division,
            DivisionAssignment.is_active == True
        ).first()
        if teacher_assignment:
            return UserRole.CLASS_TEACHER, teacher_assignment.teacher_id

        return UserRole.HOD, None

    @staticmethod
    def create_complaint(db: Session, complaint_data: ComplaintCreate, student: User, evidence_files: List = None) -> Complaint:
        tracking_id = ComplaintService.generate_tracking_id(db)
        
        # Determine routing
        assigned_role, assigned_teacher_id = ComplaintService.determine_routing(db, complaint_data, student)
        
        # Set deadline based on category routing
        deadline = None
        routing = db.query(CategoryRouting).filter(
            CategoryRouting.category == complaint_data.category
        ).first()
        if routing and routing.escalation_days:
            deadline = datetime.utcnow() + timedelta(days=routing.escalation_days)

        complaint = Complaint(
            tracking_id=tracking_id,
            title=complaint_data.title,
            description=complaint_data.description,
            category=complaint_data.category,
            visibility=complaint_data.visibility,
            student_id=student.id,
            academic_year=complaint_data.academic_year,
            division=complaint_data.division,
            is_against_teacher=complaint_data.is_against_teacher,
            accused_teacher_id=complaint_data.accused_teacher_id,
            is_against_hod=complaint_data.is_against_hod,
            assigned_teacher_id=assigned_teacher_id,
            original_teacher_id=assigned_teacher_id,
            deadline=deadline,
        )
        db.add(complaint)
        db.flush()

        # Add evidence if provided
        if evidence_files:
            for file_data in evidence_files:
                evidence = Evidence(
                    complaint_id=complaint.id,
                    **file_data
                )
                db.add(evidence)

        # Add initial status update
        status_update = StatusUpdate(
            complaint_id=complaint.id,
            author_id=student.id,
            new_status=ComplaintStatus.SUBMITTED,
            message="Complaint submitted",
            is_visible_to_student=True
        )
        db.add(status_update)

        db.commit()
        db.refresh(complaint)
        return complaint

    @staticmethod
    def get_complaint(db: Session, complaint_id: int, user: User) -> Optional[Complaint]:
        """Get complaint with access control"""
        query = db.query(Complaint).filter(Complaint.id == complaint_id)
        
        if user.role == UserRole.STUDENT:
            query = query.filter(Complaint.student_id == user.id)
        elif user.role == UserRole.CLASS_TEACHER:
            # Can see complaints assigned to them or from their division
            assigned_divisions = db.query(DivisionAssignment).filter(
                DivisionAssignment.teacher_id == user.id,
                DivisionAssignment.is_active == True
            ).all()
            division_filters = []
            for div in assigned_divisions:
                division_filters.append(
                    and_(
                        Complaint.academic_year == div.academic_year,
                        Complaint.division == div.division
                    )
                )
            query = query.filter(
                or_(
                    Complaint.assigned_teacher_id == user.id,
                    *division_filters
                )
            )
            # Cannot see anonymous complaints' student identity
        elif user.role == UserRole.HOD:
            # HOD complaints do not identify a specific HOD in the data model,
            # so keep them out of every HOD's view. Principals can review them.
            query = query.filter(Complaint.is_against_hod == False)
        elif user.role == UserRole.PRINCIPAL:
            # Can see all including against HOD
            pass

        return query.first()

    @staticmethod
    def get_complaints(
        db: Session, 
        user: User, 
        page: int = 1, 
        page_size: int = 20,
        status: Optional[ComplaintStatus] = None,
        category: Optional[ComplaintCategory] = None,
        academic_year: Optional[AcademicYear] = None,
        division: Optional[Division] = None,
        search: Optional[str] = None,
        scope: Optional[str] = None,
    ):
        query = db.query(Complaint)
        
        # Apply role-based filters
        if user.role == UserRole.STUDENT:
            query = query.filter(Complaint.student_id == user.id)
        elif user.role == UserRole.CLASS_TEACHER:
            assigned_divisions = db.query(DivisionAssignment).filter(
                DivisionAssignment.teacher_id == user.id,
                DivisionAssignment.is_active == True
            ).all()
            division_filters = []
            for div in assigned_divisions:
                division_filters.append(
                    and_(
                        Complaint.academic_year == div.academic_year,
                        Complaint.division == div.division
                    )
                )
            if scope == "assigned":
                query = query.filter(Complaint.assigned_teacher_id == user.id)
            elif scope == "division":
                query = query.filter(or_(*division_filters)) if division_filters else query.filter(False)
            else:
                query = query.filter(
                    or_(
                        Complaint.assigned_teacher_id == user.id,
                        *division_filters
                    )
                )
        elif user.role == UserRole.HOD:
            # HOD complaints do not identify a specific HOD in the data model.
            query = query.filter(Complaint.is_against_hod == False)
        
        # Apply filters
        if status:
            query = query.filter(Complaint.status == status)
        if category:
            query = query.filter(Complaint.category == category)
        if academic_year:
            query = query.filter(Complaint.academic_year == academic_year)
        if division:
            query = query.filter(Complaint.division == division)
        if search:
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(Complaint.tracking_id.ilike(term), Complaint.title.ilike(term))
            )
        
        # Order by created_at desc
        query = query.order_by(Complaint.created_at.desc())
        
        total = query.count()
        complaints = query.offset((page - 1) * page_size).limit(page_size).all()
        
        # Calculate overdue
        now = datetime.utcnow()
        for c in complaints:
            c.is_overdue = c.deadline and c.deadline < now and c.status not in [ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED]
            c.student_name = (
                c.student.full_name if c.student and (user.role == UserRole.STUDENT or c.visibility != ComplaintVisibility.ANONYMOUS)
                else "Anonymous"
            )
            c.assigned_teacher_name = c.assigned_teacher.full_name if c.assigned_teacher else None
        
        return {
            "items": complaints,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size
        }

    @staticmethod
    def update_status(
        db: Session, 
        complaint_id: int, 
        status_data: StatusUpdateCreate, 
        user: User
    ) -> Optional[Complaint]:
        complaint = ComplaintService.get_complaint(db, complaint_id, user)
        if not complaint:
            return None

        if user.role == UserRole.STUDENT:
            raise HTTPException(status_code=403, detail="Students must use the review request flow")
        elif user.role == UserRole.CLASS_TEACHER:
            # Class teachers can update assigned complaints
            if complaint.assigned_teacher_id != user.id:
                return None
        elif user.role == UserRole.HOD:
            # HOD can update any except against themselves
            if complaint.is_against_hod:
                return None

        allowed = ComplaintService.STATUS_TRANSITIONS.get(complaint.status, {}).get(user.role, set())
        if status_data.new_status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot move complaint from {complaint.status.value} to {status_data.new_status.value}",
            )

        old_status = complaint.status
        complaint.status = status_data.new_status
        complaint.updated_at = datetime.utcnow()

        if status_data.new_status == ComplaintStatus.RESOLVED:
            complaint.resolved_at = datetime.utcnow()
        elif status_data.new_status == ComplaintStatus.CLOSED:
            complaint.closed_at = datetime.utcnow()
        else:
            complaint.resolved_at = None
            complaint.closed_at = None

        # Create status update record
        status_update = StatusUpdate(
            complaint_id=complaint.id,
            author_id=user.id,
            old_status=old_status,
            new_status=status_data.new_status,
            message=status_data.message,
            is_visible_to_student=status_data.is_visible_to_student
        )
        db.add(status_update)
        db.commit()
        db.refresh(complaint)
        return complaint

    @staticmethod
    def add_internal_note(db: Session, complaint_id: int, content: str, user: User) -> Optional[InternalNote]:
        complaint = ComplaintService.get_complaint(db, complaint_id, user)
        if not complaint:
            return None

        # Only teachers, HOD, Principal can add internal notes
        if user.role == UserRole.STUDENT:
            return None

        note = InternalNote(
            complaint_id=complaint.id,
            author_id=user.id,
            content=content
        )
        db.add(note)
        db.commit()
        db.refresh(note)
        return note

    @staticmethod
    def reassign_complaint(db: Session, complaint_id: int, reassignment: ReassignmentCreate, user: User) -> Optional[Reassignment]:
        complaint = ComplaintService.get_complaint(db, complaint_id, user)
        if not complaint:
            return None

        # Only HOD and Principal can reassign
        if user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
            return None

        # HOD cannot reassign complaints against themselves
        if user.role == UserRole.HOD and complaint.is_against_hod:
            return None

        teacher = db.query(User).filter(
            User.id == reassignment.to_teacher_id,
            User.role == UserRole.CLASS_TEACHER,
            User.is_active == True,
        ).first()
        if not teacher:
            raise HTTPException(status_code=400, detail="Select an active class teacher")
        if complaint.assigned_teacher_id == teacher.id:
            raise HTTPException(status_code=400, detail="Complaint is already assigned to this teacher")

        from_teacher_id = complaint.assigned_teacher_id
        complaint.assigned_teacher_id = reassignment.to_teacher_id
        complaint.updated_at = datetime.utcnow()

        reassignment_record = Reassignment(
            complaint_id=complaint.id,
            from_teacher_id=from_teacher_id,
            to_teacher_id=reassignment.to_teacher_id,
            reassigned_by=user.id,
            reason=reassignment.reason
        )
        db.add(reassignment_record)

        # Add status update
        status_update = StatusUpdate(
            complaint_id=complaint.id,
            author_id=user.id,
            old_status=complaint.status,
            new_status=complaint.status,
            message=f"Reassigned: {reassignment.reason}",
            is_visible_to_student=True
        )
        db.add(status_update)

        db.commit()
        db.refresh(reassignment_record)
        return reassignment_record

    @staticmethod
    def request_review(db: Session, complaint_id: int, review_request: ReviewRequestCreate, user: User) -> Optional[ReviewRequest]:
        complaint = ComplaintService.get_complaint(db, complaint_id, user)
        if not complaint:
            return None

        if user.role != UserRole.STUDENT or complaint.student_id != user.id:
            return None

        if complaint.status not in [ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED]:
            return None

        # Check if review already requested
        existing = db.query(ReviewRequest).filter(
            ReviewRequest.complaint_id == complaint.id,
            ReviewRequest.status == "pending"
        ).first()
        if existing:
            return None

        old_status = complaint.status
        complaint.status = ComplaintStatus.REVIEW_REQUESTED
        complaint.updated_at = datetime.utcnow()

        review = ReviewRequest(
            complaint_id=complaint.id,
            requested_by=user.id,
            reason=review_request.reason
        )
        db.add(review)

        status_update = StatusUpdate(
            complaint_id=complaint.id,
            author_id=user.id,
            old_status=old_status,
            new_status=ComplaintStatus.REVIEW_REQUESTED,
            message=f"Review requested: {review_request.reason}",
            is_visible_to_student=True
        )
        db.add(status_update)

        db.commit()
        db.refresh(review)
        return review

    @staticmethod
    def decide_review(
        db: Session,
        complaint_id: int,
        review_id: int,
        decision: str,
        review_notes: Optional[str],
        user: User,
    ) -> Optional[ReviewRequest]:
        complaint = ComplaintService.get_complaint(db, complaint_id, user)
        if not complaint or user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
            return None
        if user.role == UserRole.HOD and complaint.is_against_hod:
            return None
        if decision not in {"approved", "rejected"}:
            raise HTTPException(status_code=400, detail="Decision must be approved or rejected")

        review = db.query(ReviewRequest).filter(
            ReviewRequest.id == review_id,
            ReviewRequest.complaint_id == complaint_id,
            ReviewRequest.status == "pending",
        ).first()
        if not review:
            return None

        review.status = decision
        review.reviewed_by = user.id
        review.reviewed_at = datetime.utcnow()
        review.review_notes = review_notes
        old_status = complaint.status
        complaint.status = ComplaintStatus.IN_PROGRESS if decision == "approved" else ComplaintStatus.RESOLVED
        complaint.updated_at = datetime.utcnow()
        if decision == "approved":
            complaint.resolved_at = None
            complaint.closed_at = None
        else:
            complaint.resolved_at = complaint.resolved_at or datetime.utcnow()
            complaint.closed_at = None

        db.add(StatusUpdate(
            complaint_id=complaint.id,
            author_id=user.id,
            old_status=old_status,
            new_status=complaint.status,
            message=f"Review request {decision}: {review_notes or 'No additional notes'}",
            is_visible_to_student=True,
        ))
        db.commit()
        db.refresh(review)
        return review


class DivisionService:
    @staticmethod
    def assign_teacher(db: Session, assignment: DivisionAssignmentCreate, user: User) -> DivisionAssignment:
        if user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
            raise HTTPException(status_code=403, detail="Not authorized")

        teacher = db.query(User).filter(
            User.id == assignment.teacher_id,
            User.role == UserRole.CLASS_TEACHER
        ).first()
        if not teacher:
            raise HTTPException(status_code=400, detail="Invalid teacher")

        # Check if already assigned
        existing = db.query(DivisionAssignment).filter(
            DivisionAssignment.teacher_id == assignment.teacher_id,
            DivisionAssignment.academic_year == assignment.academic_year,
            DivisionAssignment.division == assignment.division,
            DivisionAssignment.is_active == True
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Teacher already assigned to this division")

        div_assignment = DivisionAssignment(
            teacher_id=assignment.teacher_id,
            academic_year=assignment.academic_year,
            division=assignment.division
        )
        db.add(div_assignment)
        db.commit()
        db.refresh(div_assignment)
        return div_assignment

    @staticmethod
    def get_assignments(db: Session, academic_year: Optional[AcademicYear] = None, division: Optional[Division] = None):
        query = db.query(DivisionAssignment).filter(DivisionAssignment.is_active == True)
        if academic_year:
            query = query.filter(DivisionAssignment.academic_year == academic_year)
        if division:
            query = query.filter(DivisionAssignment.division == division)
        return query.all()

    @staticmethod
    def remove_assignment(db: Session, assignment_id: int, user: User) -> bool:
        if user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
            raise HTTPException(status_code=403, detail="Not authorized")

        assignment = db.query(DivisionAssignment).filter(DivisionAssignment.id == assignment_id).first()
        if not assignment:
            return False
        assignment.is_active = False
        db.commit()
        return True


class CategoryRoutingService:
    @staticmethod
    def get_all(db: Session):
        return db.query(CategoryRouting).all()

    @staticmethod
    def update(db: Session, category: ComplaintCategory, update_data: CategoryRoutingUpdate) -> CategoryRouting:
        routing = db.query(CategoryRouting).filter(CategoryRouting.category == category).first()
        if not routing:
            routing = CategoryRouting(category=category)
            db.add(routing)
        
        for field, value in update_data.model_dump(exclude_unset=True).items():
            setattr(routing, field, value)
        routing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(routing)
        return routing


class StatsService:
    @staticmethod
    def get_dashboard_stats(db: Session, user: User) -> dict:
        base_query = db.query(Complaint)
        
        # Apply role filters
        if user.role == UserRole.STUDENT:
            base_query = base_query.filter(Complaint.student_id == user.id)
        elif user.role == UserRole.CLASS_TEACHER:
            assigned_divisions = db.query(DivisionAssignment).filter(
                DivisionAssignment.teacher_id == user.id,
                DivisionAssignment.is_active == True
            ).all()
            division_filters = []
            for div in assigned_divisions:
                division_filters.append(
                    and_(
                        Complaint.academic_year == div.academic_year,
                        Complaint.division == div.division
                    )
                )
            base_query = base_query.filter(
                or_(
                    Complaint.assigned_teacher_id == user.id,
                    *division_filters
                )
            )
        elif user.role == UserRole.HOD:
            # Same visibility rule as the complaint list: HODs never see HOD complaints.
            base_query = base_query.filter(Complaint.is_against_hod == False)

        total = base_query.count()
        pending = base_query.filter(Complaint.status == ComplaintStatus.SUBMITTED).count()
        in_progress = base_query.filter(Complaint.status == ComplaintStatus.IN_PROGRESS).count()
        resolved = base_query.filter(Complaint.status == ComplaintStatus.RESOLVED).count()
        
        now = datetime.utcnow()
        overdue = base_query.filter(
            Complaint.deadline < now,
            Complaint.status.notin_([ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED])
        ).count()

        # By category
        subquery = base_query.with_entities(Complaint.id).subquery()
        by_category = dict(db.query(Complaint.category, func.count(Complaint.id))
            .filter(Complaint.id.in_(subquery))
            .group_by(Complaint.category)
            .all())

        # By status
        by_status = dict(db.query(Complaint.status, func.count(Complaint.id))
            .filter(Complaint.id.in_(subquery))
            .group_by(Complaint.status)
            .all())

        return {
            "total_complaints": total,
            "pending_complaints": pending,
            "in_progress_complaints": in_progress,
            "resolved_complaints": resolved,
            "overdue_complaints": overdue,
            "by_category": {k.value: v for k, v in by_category.items()},
            "by_status": {k.value: v for k, v in by_status.items()},
        }

    @staticmethod
    def get_teacher_workload(db: Session, user: User) -> List[dict]:
        if user.role not in [UserRole.HOD, UserRole.PRINCIPAL]:
            return []

        teachers = db.query(User).filter(User.role == UserRole.CLASS_TEACHER, User.is_active == True).all()
        workload = []

        for teacher in teachers:
            assigned = db.query(Complaint).filter(
                Complaint.assigned_teacher_id == teacher.id
            ).count()
            resolved = db.query(Complaint).filter(
                Complaint.assigned_teacher_id == teacher.id,
                Complaint.status == ComplaintStatus.RESOLVED
            ).count()
            now = datetime.utcnow()
            overdue = db.query(Complaint).filter(
                Complaint.assigned_teacher_id == teacher.id,
                Complaint.deadline < now,
                Complaint.status.notin_([ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED])
            ).count()

            # Avg resolution days
            resolved_complaints = db.query(Complaint).filter(
                Complaint.assigned_teacher_id == teacher.id,
                Complaint.status == ComplaintStatus.RESOLVED,
                Complaint.resolved_at.isnot(None)
            ).all()
            avg_days = None
            if resolved_complaints:
                total_days = sum((c.resolved_at - c.created_at).total_seconds() / 86400 for c in resolved_complaints)
                avg_days = total_days / len(resolved_complaints)

            workload.append({
                "teacher_id": teacher.id,
                "teacher_name": teacher.full_name,
                "assigned_count": assigned,
                "resolved_count": resolved,
                "overdue_count": overdue,
                "avg_resolution_days": round(avg_days, 1) if avg_days is not None else None
            })

        return workload

    @staticmethod
    def get_analytics(db: Session, user: User, months: int = 6) -> dict:
        """Real trend data for the analytics page (HOD / Principal only)."""
        query = db.query(Complaint)
        if user.role == UserRole.HOD:
            query = query.filter(Complaint.is_against_hod == False)
        complaints = query.all()

        now = datetime.utcnow()
        # Build the list of the last `months` calendar months, oldest first.
        keys = []
        y, m = now.year, now.month
        for _ in range(months):
            keys.append((y, m))
            m -= 1
            if m == 0:
                y, m = y - 1, 12
        keys.reverse()
        trend = {k: {"submitted": 0, "resolved": 0} for k in keys}

        resolution_days: dict = {}
        for c in complaints:
            k = (c.created_at.year, c.created_at.month)
            if k in trend:
                trend[k]["submitted"] += 1
            if c.resolved_at:
                rk = (c.resolved_at.year, c.resolved_at.month)
                if rk in trend:
                    trend[rk]["resolved"] += 1
                days = (c.resolved_at - c.created_at).total_seconds() / 86400
                resolution_days.setdefault(c.category.value, []).append(days)

        resolved_total = sum(1 for c in complaints if c.status in (ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED))
        all_days = [d for ds in resolution_days.values() for d in ds]

        return {
            "monthly_trend": [
                {"month": datetime(y, m, 1).strftime("%b %Y"), **trend[(y, m)]} for (y, m) in keys
            ],
            "avg_resolution_by_category": [
                {"category": cat, "avg_days": round(sum(ds) / len(ds), 1), "count": len(ds)}
                for cat, ds in sorted(resolution_days.items())
            ],
            "resolution_rate": round(resolved_total / len(complaints) * 100, 1) if complaints else 0.0,
            "avg_resolution_days": round(sum(all_days) / len(all_days), 1) if all_days else None,
        }
