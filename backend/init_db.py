#!/usr/bin/env python3
"""
Database initialization script for AutoResolve.
Creates all tables and inserts default data.
"""
import sys
import os

# Add the backend directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import engine, Base, SessionLocal
from app.models import (
    User, Complaint, Evidence, InternalNote, StatusUpdate,
    Reassignment, ReviewRequest, DivisionAssignment, CategoryRouting,
    UserRole, ComplaintStatus, ComplaintCategory, AcademicYear, Division
)
from app.core.security import get_password_hash


def init_db():
    print("Creating database tables...")
    # Import models to register them with Base
    from app.models import User, Complaint, Evidence, InternalNote, StatusUpdate, Reassignment, ReviewRequest, DivisionAssignment, CategoryRouting
    Base.metadata.create_all(bind=engine)
    print("Tables created successfully!")

    # Create a session to add default data
    db = SessionLocal()
    
    try:
        # Check if default users exist
        hod = db.query(User).filter(User.email == "hod@college.edu").first()
        if not hod:
            print("Creating default users...")
            
            # Create HOD
            hod = User(
                email="hod@college.edu",
                hashed_password=get_password_hash("hod123"),
                full_name="Dr. Rajesh Kumar",
                role=UserRole.HOD,
                is_active=True,
            )
            db.add(hod)
            
            # Create Principal
            principal = User(
                email="principal@college.edu",
                hashed_password=get_password_hash("principal123"),
                full_name="Dr. Priya Sharma",
                role=UserRole.PRINCIPAL,
                is_active=True,
            )
            db.add(principal)
            
            # Create Class Teachers
            teachers = [
                User(
                    email="teacher1@college.edu",
                    hashed_password=get_password_hash("teacher123"),
                    full_name="Prof. Amit Singh",
                    role=UserRole.CLASS_TEACHER,
                    is_active=True,
                ),
                User(
                    email="teacher2@college.edu",
                    hashed_password=get_password_hash("teacher123"),
                    full_name="Prof. Sunita Devi",
                    role=UserRole.CLASS_TEACHER,
                    is_active=True,
                ),
                User(
                    email="teacher3@college.edu",
                    hashed_password=get_password_hash("teacher123"),
                    full_name="Prof. Ravi Patel",
                    role=UserRole.CLASS_TEACHER,
                    is_active=True,
                ),
                User(
                    email="teacher4@college.edu",
                    hashed_password=get_password_hash("teacher123"),
                    full_name="Prof. Meera Nair",
                    role=UserRole.CLASS_TEACHER,
                    is_active=True,
                ),
            ]
            for teacher in teachers:
                db.add(teacher)
            
            db.commit()
            print("Default users created!")
            
            # Create division assignments
            teacher_objects = db.query(User).filter(User.role == UserRole.CLASS_TEACHER).all()
            if len(teacher_objects) >= 4:
                assignments = [
                    DivisionAssignment(teacher_id=teacher_objects[0].id, academic_year=AcademicYear.YEAR_1, division=Division.A),
                    DivisionAssignment(teacher_id=teacher_objects[1].id, academic_year=AcademicYear.YEAR_1, division=Division.B),
                    DivisionAssignment(teacher_id=teacher_objects[2].id, academic_year=AcademicYear.YEAR_2, division=Division.A),
                    DivisionAssignment(teacher_id=teacher_objects[3].id, academic_year=AcademicYear.YEAR_2, division=Division.B),
                ]
                for assignment in assignments:
                    db.add(assignment)
                db.commit()
                print("Division assignments created!")

        # Initialize category routing
        routings = [
            (ComplaintCategory.TEACHER_RELATED, UserRole.HOD, True, 3, {"escalate_to": "principal"}),
            (ComplaintCategory.CLASSROOM, UserRole.CLASS_TEACHER, False, 7, {}),
            (ComplaintCategory.CLEANING, UserRole.CLASS_TEACHER, False, 7, {}),
            (ComplaintCategory.LAB, UserRole.CLASS_TEACHER, False, 5, {}),
            (ComplaintCategory.LIFT, UserRole.CLASS_TEACHER, False, 3, {"escalate_to": "hod"}),
            (ComplaintCategory.TIMETABLE, UserRole.HOD, True, 5, {}),
            (ComplaintCategory.FACILITIES, UserRole.CLASS_TEACHER, False, 7, {}),
            (ComplaintCategory.OTHER, UserRole.CLASS_TEACHER, False, 7, {}),
        ]
        
        for category, role, hod_approval, days, config in routings:
            existing = db.query(CategoryRouting).filter(CategoryRouting.category == category).first()
            if not existing:
                routing = CategoryRouting(
                    category=category,
                    default_assignee_role=role,
                    requires_hod_approval=hod_approval,
                    escalation_days=days,
                    config=config,
                )
                db.add(routing)
        
        db.commit()
        print("Category routing initialized!")
        
        print("\n=== Database Initialization Complete ===")
        print("Default credentials:")
        print("  HOD: hod@college.edu / hod123")
        print("  Principal: principal@college.edu / principal123")
        print("  Teachers: teacher1-4@college.edu / teacher123")
        print("\nStudents can register themselves at /login")
        
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    init_db()