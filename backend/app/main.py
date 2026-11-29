from fastapi import FastAPI, Depends, HTTPException, Body, APIRouter
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from contextlib import asynccontextmanager
from app.core.config import settings
from app.core.database import engine, Base, get_db
from app.api.routes import router as api_router
from app.services import AuthService
from app.schemas import UserResponse
import os


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    Base.metadata.create_all(bind=engine)
    
    # Initialize default category routing
    db = next(get_db())
    try:
        from app.models import CategoryRouting, ComplaintCategory, UserRole
        default_routings = [
            (ComplaintCategory.TEACHER_RELATED, UserRole.HOD, True, 3),
            (ComplaintCategory.CLASSROOM, UserRole.CLASS_TEACHER, False, 7),
            (ComplaintCategory.CLEANING, UserRole.CLASS_TEACHER, False, 7),
            (ComplaintCategory.LAB, UserRole.CLASS_TEACHER, False, 5),
            (ComplaintCategory.LIFT, UserRole.CLASS_TEACHER, False, 3),
            (ComplaintCategory.TIMETABLE, UserRole.HOD, True, 5),
            (ComplaintCategory.FACILITIES, UserRole.CLASS_TEACHER, False, 7),
            (ComplaintCategory.OTHER, UserRole.CLASS_TEACHER, False, 7),
        ]
        for category, role, hod_approval, days in default_routings:
            existing = db.query(CategoryRouting).filter(CategoryRouting.category == category).first()
            if not existing:
                routing = CategoryRouting(
                    category=category,
                    default_assignee_role=role,
                    requires_hod_approval=hod_approval,
                    escalation_days=days,
                    config={}
                )
                db.add(routing)
        db.commit()
    finally:
        db.close()
    
    yield
    # Shutdown
    pass


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan
)

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(api_router, prefix="/api")

# Public auth routes (no auth required)
public_router = APIRouter()

@public_router.post("/auth/register", response_model=UserResponse)
def public_register(
    email: str = Body(...),
    password: str = Body(...),
    full_name: str = Body(...),
    academic_year: str = Body(...),
    division: str = Body(...),
    db: Session = Depends(get_db)
):
    from app.schemas import UserCreate, UserRole, AcademicYear, Division
    user_data = UserCreate(
        email=email,
        password=password,
        full_name=full_name,
        role=UserRole.STUDENT,
        academic_year=AcademicYear(academic_year),
        division=Division(division)
    )
    if AuthService.get_user_by_email(db, user_data.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = AuthService.create_user(db, user_data)
    return user


class LoginJSON(BaseModel):
    username: str
    password: str


@public_router.post("/auth/login-json")
def public_login_json(data: LoginJSON, db: Session = Depends(get_db)):
    """Alternate login accepting {username, password}; used by the API tests."""
    user = AuthService.authenticate_user(db, data.username, data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = AuthService.create_token(user)
    return {"access_token": token, "token_type": "bearer", "user": user}


app.include_router(public_router, prefix="/api")


@app.get("/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "version": settings.APP_VERSION}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
