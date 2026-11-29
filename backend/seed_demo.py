#!/usr/bin/env python3
"""
Fill the database with realistic demo data: students, complaints across the
last six months in every status, staff notes, a reassignment and review
requests. Run init_db.py first.

    python init_db.py && python seed_demo.py

Safe to re-run: it does nothing if complaints already exist (use --force to add anyway).
"""
import os
import random
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import SessionLocal  # noqa: E402
from app.core.security import get_password_hash  # noqa: E402
from app.models import (  # noqa: E402
    AcademicYear, CategoryRouting, Complaint, ComplaintCategory, ComplaintStatus, ComplaintVisibility,
    Division, InternalNote, Reassignment, ReviewRequest, StatusUpdate, User, UserRole,
)
from app.services import ComplaintService  # noqa: E402

random.seed(7)
NOW = datetime.now(timezone.utc).replace(tzinfo=None)

STUDENTS = [
    # email, name, year, division  (student1 is the demo login: student123)
    ("student1@college.edu", "Aarav Mehta", "1", "A"),
    ("diya.k@college.edu", "Diya Kulkarni", "1", "A"),
    ("rohan.p@college.edu", "Rohan Patil", "1", "B"),
    ("sneha.r@college.edu", "Sneha Rao", "1", "B"),
    ("kabir.s@college.edu", "Kabir Shah", "2", "A"),
    ("ananya.j@college.edu", "Ananya Joshi", "2", "B"),
    ("vihaan.d@college.edu", "Vihaan Desai", "3", "A"),
    ("isha.n@college.edu", "Isha Nair", "4", "B"),
]

C = ComplaintCategory
S = ComplaintStatus
V = ComplaintVisibility

# (student index, days ago, category, visibility, title, description, final status, extras)
COMPLAINTS = [
    (0, 2, C.CLASSROOM, V.PUBLIC, "Projector in Room 204 keeps switching off",
     "The projector in Room 204 turns off every 10–15 minutes during lectures. It has been happening since Monday and we lose a lot of class time restarting it.", S.SUBMITTED, {}),
    (0, 9, C.LAB, V.PUBLIC, "Three computers in Lab 2 won't boot",
     "Systems 14, 15 and 21 in Computer Lab 2 show a black screen after the BIOS logo. We have to share machines during practicals.", S.IN_PROGRESS,
     {"notes": ["Raised a ticket with the IT cell; technician visiting Thursday."], "msg": "IT technician has been informed and will visit on Thursday."}),
    (0, 40, C.CLEANING, V.PUBLIC, "Washroom on 2nd floor not cleaned",
     "The boys' washroom on the second floor has not been cleaned for several days and there is no water in the taps.", S.RESOLVED,
     {"msg": "Housekeeping schedule updated; washroom now cleaned twice a day.", "review": "Still no water in the evening sessions."}),
    (0, 75, C.TIMETABLE, V.PUBLIC, "Two practicals scheduled at the same time",
     "Our DBMS and OS practicals are both scheduled on Wednesday 2–4 pm for batch A1.", S.CLOSED,
     {"msg": "Timetable revised — OS practical moved to Friday."}),
    (1, 1, C.FACILITIES, V.CONFIDENTIAL, "Broken ceiling fan above the last bench",
     "The fan above the last row in Room 105 wobbles badly and looks like it might fall. Students are avoiding those seats.", S.SUBMITTED, {}),
    (1, 18, C.LIFT, V.PUBLIC, "Lift stuck between floors twice this week",
     "The main building lift stopped between the 2nd and 3rd floor on Tuesday and again on Thursday with students inside.", S.ESCALATED,
     {"msg": "Escalated to the Principal for vendor action.", "overdue": True}),
    (1, 55, C.CLASSROOM, V.PUBLIC, "Whiteboard markers never available",
     "There are no working markers in Room 101 most mornings and lectures start late because of it.", S.RESOLVED,
     {"msg": "Marker stock is now kept in the staff room for each class."}),
    (2, 4, C.TEACHER_RELATED, V.ANONYMOUS, "Assignments marked without feedback",
     "Assignments in one subject are returned with only a mark and no comments, so we don't know what to improve.", S.ASSIGNED,
     {"teacher_idx": 2}),
    (2, 25, C.LAB, V.PUBLIC, "Oscilloscope probes missing in Electronics lab",
     "Half of the oscilloscope probes are missing in the Electronics lab, so only a few groups can finish the experiment.", S.UNDER_REVIEW,
     {"msg": "Replacement probes ordered; checking stock register."}),
    (3, 12, C.CLEANING, V.PUBLIC, "Canteen tables left dirty after lunch",
     "Tables in the canteen are not wiped after the lunch rush and attract flies.", S.IN_PROGRESS,
     {"msg": "Spoke to canteen staff about cleaning between sittings.", "overdue": True}),
    (3, 95, C.OTHER, V.PUBLIC, "Library closes earlier than posted timing",
     "The library has been closing at 5 pm though the notice says 7 pm.", S.CLOSED,
     {"msg": "Library timing restored to 7 pm."}),
    (4, 6, C.CLASSROOM, V.PUBLIC, "Room 301 windows don't close",
     "Two windows in Room 301 are jammed open and rain comes in onto the benches.", S.ASSIGNED, {}),
    (4, 33, C.FACILITIES, V.PUBLIC, "Drinking water cooler not cooling",
     "The water cooler near the 3rd floor staircase dispenses warm water.", S.RESOLVED,
     {"msg": "Compressor repaired by maintenance."}),
    (4, 120, C.LAB, V.PUBLIC, "Software licences expired in CAD lab",
     "AutoCAD shows a licence-expired message on every system in the CAD lab.", S.RESOLVED,
     {"msg": "Licences renewed for the academic year."}),
    (5, 3, C.TIMETABLE, V.PUBLIC, "Extra lecture clashes with exam form deadline",
     "An extra lecture was added at the same time as the exam form submission window.", S.SUBMITTED, {}),
    (5, 48, C.CLEANING, V.PUBLIC, "Dustbins overflowing in corridor",
     "Dustbins in the B-wing corridor are overflowing by afternoon.", S.RESOLVED,
     {"msg": "Additional bins placed; collection twice a day."}),
    (5, 140, C.CLASSROOM, V.PUBLIC, "Mic not working in seminar hall",
     "The seminar hall microphone crackles and cuts out during guest lectures.", S.CLOSED,
     {"msg": "New wireless mic installed."}),
    (6, 7, C.OTHER, V.CONFIDENTIAL, "Bus pass desk always closed",
     "The bus pass counter is closed whenever we go during break.", S.SUBMITTED, {"overdue": True}),
    (6, 65, C.FACILITIES, V.PUBLIC, "Parking area lights not working",
     "Lights in the two-wheeler parking area are off, making it unsafe after evening lectures.", S.RESOLVED,
     {"msg": "Lights replaced by the electrical team."}),
    (7, 10, C.TEACHER_RELATED, V.ANONYMOUS, "Lectures regularly start 20 minutes late",
     "Lectures for one subject regularly start 20 minutes late and end on time, so the syllabus is falling behind.", S.IN_PROGRESS,
     {"teacher_idx": 1, "msg": "Discussed with the faculty member; monitoring attendance."}),
    (7, 110, C.LIFT, V.PUBLIC, "Lift button panel unresponsive",
     "The ground-floor call button of the library lift doesn't respond.", S.RESOLVED,
     {"msg": "Panel replaced by the vendor."}),
    (2, 150, C.FACILITIES, V.PUBLIC, "No hand dryer in washroom",
     "The hand dryer in the A-wing washroom has been removed and not replaced.", S.CLOSED,
     {"msg": "Hand dryer reinstalled."}),
    (1, 85, C.LAB, V.PUBLIC, "Chemistry lab exhaust fan not working",
     "The exhaust fan in the chemistry lab is off and fumes linger during practicals.", S.RESOLVED,
     {"msg": "Exhaust fan motor replaced."}),
    (3, 160, C.CLASSROOM, V.PUBLIC, "Benches broken in Room 110",
     "Four benches in Room 110 have broken seats.", S.RESOLVED,
     {"msg": "Benches repaired by the carpentry team."}),
]

STATUS_PATH = {
    S.SUBMITTED: [],
    S.ASSIGNED: [S.ASSIGNED],
    S.IN_PROGRESS: [S.ASSIGNED, S.IN_PROGRESS],
    S.UNDER_REVIEW: [S.IN_PROGRESS, S.UNDER_REVIEW],
    S.RESOLVED: [S.IN_PROGRESS, S.RESOLVED],
    S.CLOSED: [S.IN_PROGRESS, S.RESOLVED, S.CLOSED],
    S.ESCALATED: [S.ASSIGNED, S.ESCALATED],
}


def main(force: bool = False) -> None:
    db = SessionLocal()
    try:
        if db.query(Complaint).count() and not force:
            print("Complaints already exist — skipping demo seed (use --force to add anyway).")
            return

        hod = db.query(User).filter(User.role == UserRole.HOD).first()
        principal = db.query(User).filter(User.role == UserRole.PRINCIPAL).first()
        teachers = db.query(User).filter(User.role == UserRole.CLASS_TEACHER).order_by(User.id).all()
        if not hod or not principal or len(teachers) < 4:
            sys.exit("Run init_db.py first.")

        students = []
        for email, name, year, div in STUDENTS:
            user = db.query(User).filter(User.email == email).first()
            if not user:
                user = User(
                    email=email, full_name=name, role=UserRole.STUDENT,
                    hashed_password=get_password_hash("student123"),
                    academic_year=AcademicYear(year), division=Division(div),
                    created_at=NOW - timedelta(days=170),
                )
                db.add(user)
                db.flush()
            students.append(user)

        routing = {r.category: r for r in db.query(CategoryRouting).all()}

        for n, (si, days_ago, cat, vis, title, desc, final, extra) in enumerate(COMPLAINTS):
            student = students[si]
            created = NOW - timedelta(days=days_ago, hours=random.randint(1, 8), minutes=random.randint(0, 59))
            accused_id = teachers[extra["teacher_idx"]].id if "teacher_idx" in extra else None
            is_against_teacher = accused_id is not None

            # Route the same way the API does.
            class _Req:  # minimal stand-in for ComplaintCreate
                category = cat
                is_against_teacher = False
                accused_teacher_id = None
                is_against_hod = False
            req = _Req()
            req.is_against_teacher = is_against_teacher
            req.accused_teacher_id = accused_id
            _, assigned_id = ComplaintService.determine_routing(db, req, student)

            days = routing[cat].escalation_days if cat in routing else 7
            deadline = created + timedelta(days=days)
            if extra.get("overdue") is None and final not in (S.RESOLVED, S.CLOSED) and deadline < NOW:
                # Keep most open complaints within their window so "overdue" stays meaningful.
                deadline = NOW + timedelta(days=random.randint(1, 4))

            complaint = Complaint(
                tracking_id=f"AR-{created.year}-{n + 1:04d}",
                title=title, description=desc, category=cat, visibility=vis, status=S.SUBMITTED,
                student_id=student.id, assigned_teacher_id=assigned_id, original_teacher_id=assigned_id,
                academic_year=student.academic_year, division=student.division,
                is_against_teacher=is_against_teacher, accused_teacher_id=accused_id,
                deadline=deadline, created_at=created, updated_at=created,
            )
            db.add(complaint)
            db.flush()
            db.add(StatusUpdate(complaint_id=complaint.id, author_id=student.id, new_status=S.SUBMITTED,
                                message="Complaint submitted", is_visible_to_student=True, created_at=created))

            staff = db.get(User, assigned_id) if assigned_id else hod
            t = created
            prev = S.SUBMITTED
            path = STATUS_PATH[final]
            for i, status in enumerate(path):
                t = t + timedelta(days=random.uniform(0.3, 2.5))
                if t > NOW:
                    t = NOW - timedelta(minutes=30 * (len(path) - i))
                author = hod if status == S.ESCALATED else staff
                message = extra.get("msg") if i == len(path) - 1 else None
                db.add(StatusUpdate(complaint_id=complaint.id, author_id=author.id, old_status=prev, new_status=status,
                                    message=message, is_visible_to_student=True, created_at=t))
                prev = status
                if status == S.RESOLVED:
                    complaint.resolved_at = t
                if status == S.CLOSED:
                    complaint.closed_at = t
            complaint.status = final
            complaint.updated_at = t

            for note in extra.get("notes", []):
                db.add(InternalNote(complaint_id=complaint.id, author_id=staff.id, content=note,
                                    created_at=created + timedelta(hours=5)))

            if "review" in extra:
                rt = min(t + timedelta(hours=6), NOW - timedelta(minutes=5))
                db.add(ReviewRequest(complaint_id=complaint.id, requested_by=student.id, reason=extra["review"],
                                     status="pending", created_at=rt))
                db.add(StatusUpdate(complaint_id=complaint.id, author_id=student.id, old_status=complaint.status,
                                    new_status=S.REVIEW_REQUESTED, message=f"Review requested: {extra['review']}",
                                    is_visible_to_student=True, created_at=rt))
                complaint.status = S.REVIEW_REQUESTED

        # One reassignment, so the timeline shows it.
        lab = db.query(Complaint).filter(Complaint.title.like("Oscilloscope%")).first()
        if lab and lab.assigned_teacher_id:
            new_teacher = teachers[3]
            db.add(Reassignment(complaint_id=lab.id, from_teacher_id=lab.assigned_teacher_id, to_teacher_id=new_teacher.id,
                                reassigned_by=hod.id, reason="Prof. Nair is the Electronics lab in-charge.",
                                created_at=lab.created_at + timedelta(hours=20)))
            db.add(InternalNote(complaint_id=lab.id, author_id=hod.id, content="Please check the stock register before ordering new probes.",
                                created_at=lab.created_at + timedelta(hours=21)))
            lab.assigned_teacher_id = new_teacher.id

        db.commit()
        print(f"Seeded {len(STUDENTS)} students and {len(COMPLAINTS)} complaints. Student login: student1@college.edu / student123")
    finally:
        db.close()


if __name__ == "__main__":
    main(force="--force" in sys.argv)
