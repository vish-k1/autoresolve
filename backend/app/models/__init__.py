import enum
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, ForeignKey, Enum, Boolean, 
    Index, UniqueConstraint, JSON
)
from sqlalchemy.orm import relationship, declarative_base

Base = declarative_base()


class UserRole(str, enum.Enum):
    STUDENT = "student"
    CLASS_TEACHER = "class_teacher"
    HOD = "hod"
    PRINCIPAL = "principal"


class ComplaintStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    UNDER_REVIEW = "under_review"
    RESOLVED = "resolved"
    CLOSED = "closed"
    REVIEW_REQUESTED = "review_requested"
    ESCALATED = "escalated"


class ComplaintCategory(str, enum.Enum):
    TEACHER_RELATED = "teacher_related"
    CLASSROOM = "classroom"
    CLEANING = "cleaning"
    LAB = "lab"
    LIFT = "lift"
    TIMETABLE = "timetable"
    FACILITIES = "facilities"
    OTHER = "other"


class ComplaintVisibility(str, enum.Enum):
    PUBLIC = "public"
    CONFIDENTIAL = "confidential"
    ANONYMOUS = "anonymous"


class AcademicYear(str, enum.Enum):
    YEAR_1 = "1"
    YEAR_2 = "2"
    YEAR_3 = "3"
    YEAR_4 = "4"


class Division(str, enum.Enum):
    A = "A"
    B = "B"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), nullable=False, index=True)
    academic_year = Column(Enum(AcademicYear), nullable=True)
    division = Column(Enum(Division), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    submitted_complaints = relationship("Complaint", back_populates="student", foreign_keys="Complaint.student_id")
    assigned_complaints = relationship("Complaint", back_populates="assigned_teacher", foreign_keys="Complaint.assigned_teacher_id")
    division_assignments = relationship("DivisionAssignment", back_populates="teacher")
    internal_notes = relationship("InternalNote", back_populates="author")
    status_updates = relationship("StatusUpdate", back_populates="author")
    reassignments = relationship("Reassignment", back_populates="reassigned_by_user", foreign_keys="Reassignment.reassigned_by")

    __table_args__ = (
        Index("ix_users_role_active", "role", "is_active"),
    )


class DivisionAssignment(Base):
    __tablename__ = "division_assignments"

    id = Column(Integer, primary_key=True, index=True)
    teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    academic_year = Column(Enum(AcademicYear), nullable=False)
    division = Column(Enum(Division), nullable=False)
    assigned_at = Column(DateTime, default=datetime.utcnow)
    is_active = Column(Boolean, default=True)

    teacher = relationship("User", back_populates="division_assignments")

    __table_args__ = (
        UniqueConstraint("teacher_id", "academic_year", "division", name="uq_teacher_division"),
        Index("ix_division_active", "academic_year", "division", "is_active"),
    )


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(Integer, primary_key=True, index=True)
    tracking_id = Column(String(50), unique=True, index=True, nullable=False)
    title = Column(String(500), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(Enum(ComplaintCategory), nullable=False, index=True)
    visibility = Column(Enum(ComplaintVisibility), default=ComplaintVisibility.PUBLIC)
    status = Column(Enum(ComplaintStatus), default=ComplaintStatus.SUBMITTED, index=True)
    
    student_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    assigned_teacher_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    original_teacher_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    academic_year = Column(Enum(AcademicYear), nullable=False, index=True)
    division = Column(Enum(Division), nullable=False, index=True)
    
    is_against_teacher = Column(Boolean, default=False)
    accused_teacher_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    is_against_hod = Column(Boolean, default=False)
    
    deadline = Column(DateTime, nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    closed_at = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    student = relationship("User", back_populates="submitted_complaints", foreign_keys=[student_id])
    assigned_teacher = relationship("User", back_populates="assigned_complaints", foreign_keys=[assigned_teacher_id])
    original_teacher = relationship("User", foreign_keys=[original_teacher_id])
    accused_teacher = relationship("User", foreign_keys=[accused_teacher_id])
    evidence = relationship("Evidence", back_populates="complaint", cascade="all, delete-orphan")
    internal_notes = relationship("InternalNote", back_populates="complaint", cascade="all, delete-orphan")
    status_updates = relationship("StatusUpdate", back_populates="complaint", cascade="all, delete-orphan")
    reassignments = relationship("Reassignment", back_populates="complaint", cascade="all, delete-orphan")
    review_requests = relationship("ReviewRequest", back_populates="complaint", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_complaint_student_status", "student_id", "status"),
        Index("ix_complaint_teacher_status", "assigned_teacher_id", "status"),
        Index("ix_complaint_division_year", "division", "academic_year"),
    )


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    uploaded_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="evidence")


class InternalNote(Base):
    __tablename__ = "internal_notes"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="internal_notes")
    author = relationship("User", back_populates="internal_notes")


class StatusUpdate(Base):
    __tablename__ = "status_updates"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    old_status = Column(Enum(ComplaintStatus), nullable=True)
    new_status = Column(Enum(ComplaintStatus), nullable=False)
    message = Column(Text, nullable=True)
    is_visible_to_student = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="status_updates")
    author = relationship("User", back_populates="status_updates")


class Reassignment(Base):
    __tablename__ = "reassignments"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    from_teacher_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    to_teacher_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reassigned_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    reason = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="reassignments")
    from_teacher = relationship("User", foreign_keys=[from_teacher_id])
    to_teacher = relationship("User", foreign_keys=[to_teacher_id])
    reassigned_by_user = relationship("User", back_populates="reassignments", foreign_keys=[reassigned_by])


class ReviewRequest(Base):
    __tablename__ = "review_requests"

    id = Column(Integer, primary_key=True, index=True)
    complaint_id = Column(Integer, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False)
    requested_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    reason = Column(Text, nullable=False)
    status = Column(String(50), default="pending")  # pending, approved, rejected
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    review_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="review_requests")
    requester = relationship("User", foreign_keys=[requested_by])
    reviewer = relationship("User", foreign_keys=[reviewed_by])


class CategoryRouting(Base):
    __tablename__ = "category_routing"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(Enum(ComplaintCategory), unique=True, nullable=False)
    default_assignee_role = Column(Enum(UserRole), nullable=True)  # class_teacher, hod
    requires_hod_approval = Column(Boolean, default=False)
    escalation_days = Column(Integer, default=7)
    config = Column(JSON, nullable=True)  # Additional routing rules
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)