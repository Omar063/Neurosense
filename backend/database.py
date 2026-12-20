"""
database.py
===========
PostgreSQL / SQLAlchemy persistence layer for NeuroSense Clinical AI.

Tables:
  - doctors          : clinician accounts (email/password + Google OAuth 2.0)
  - patients         : patient demographics linked to a clinician
  - analysis_results : Alzheimer's multimodal and SNP genotype prediction results

Reads DATABASE_URL from environment variables (.env).
"""

import os
import uuid
import hashlib
import secrets
import datetime
from typing import Optional, List, Dict, Any
from dotenv import load_dotenv

load_dotenv() # Load variables from .env file

from sqlalchemy import (
    create_engine, Column, String, Integer, DateTime, JSON, ForeignKey, event, text, Boolean
)
from sqlalchemy.orm import declarative_base, sessionmaker, relationship, Session
from pydantic import BaseModel

# ---------------------------------------------------------------------------
# Database Setup
# ---------------------------------------------------------------------------
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise ValueError("CRITICAL ERROR: DATABASE_URL not found in environment variables (.env)")

engine = create_engine(
    DATABASE_URL,
    echo=False,
)

# Enable WAL mode for better concurrent reads (SQLite ONLY)
@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_conn, connection_record):
    if DATABASE_URL.startswith("sqlite"):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """FastAPI dependency — yields a DB session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---------------------------------------------------------------------------
# Helper: generate readable IDs
# ---------------------------------------------------------------------------
def _new_id(prefix: str, hex_len: int = 6) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:hex_len].upper()}"


# ---------------------------------------------------------------------------
# ORM Models
# ---------------------------------------------------------------------------
class DoctorDB(Base):
    __tablename__ = "doctors"

    id             = Column(String(50), primary_key=True, default=lambda: _new_id("DR"))
    name           = Column(String(255), nullable=False)
    email          = Column(String(255), unique=True, nullable=False, index=True)
    password_hash  = Column(String(255), nullable=False)
    is_verified    = Column(Boolean, default=False)
    otp_code       = Column(String(6), nullable=True)
    otp_expires_at = Column(DateTime, nullable=True)
    specialization = Column(String(100), default="Neurology")
    role           = Column(String(50), default="doctor")
    created_at     = Column(DateTime, default=datetime.datetime.utcnow)
    profile_photo_path = Column(String(512), nullable=True)

    patients = relationship("PatientDB",       back_populates="doctor", cascade="all, delete-orphan")
    analyses = relationship("AnalysisResultDB", back_populates="doctor", cascade="all, delete-orphan")


class PatientDB(Base):
    __tablename__ = "patients"

    id           = Column(String(50), primary_key=True, default=lambda: _new_id("PT"))
    name         = Column(String(255), nullable=False)
    age          = Column(Integer, nullable=False)
    gender       = Column(String(20), nullable=False)
    dob          = Column(String(50),  default="")
    contact      = Column(String(50),  default="")
    email        = Column(String(255),  default="")
    registered_at = Column(DateTime, default=datetime.datetime.utcnow)
    doctor_id    = Column(String(50), ForeignKey("doctors.id"), nullable=True, index=True)

    doctor   = relationship("DoctorDB",        back_populates="patients")
    analyses = relationship("AnalysisResultDB", back_populates="patient", cascade="all, delete-orphan")


class AnalysisResultDB(Base):
    __tablename__ = "analysis_results"

    id          = Column(String(50), primary_key=True, default=lambda: _new_id("RES", 8))
    patient_id  = Column(String(50), ForeignKey("patients.id"),  nullable=True, index=True)
    doctor_id   = Column(String(50), ForeignKey("doctors.id"),   nullable=True, index=True)
    type        = Column(String(50), nullable=False) 
    timestamp   = Column(DateTime, default=datetime.datetime.utcnow)
    elapsed_ms  = Column(Integer, default=0)
    result_json = Column(JSON,   nullable=False)
    media_file_path = Column(String(512), nullable=True) # Increased for cloud URLs

    patient = relationship("PatientDB", back_populates="analyses")
    doctor  = relationship("DoctorDB",  back_populates="analyses")


def init_db():
    """Create all tables and run basic migrations."""
    Base.metadata.create_all(bind=engine)
    try:
        with engine.connect() as conn:
            # Postgres supports standard SQL for column creation
            conn.execute(text("ALTER TABLE analysis_results ADD COLUMN IF NOT EXISTS media_file_path VARCHAR(512);"))
            conn.execute(text("ALTER TABLE doctors ADD COLUMN IF NOT EXISTS profile_photo_path VARCHAR(512);"))
            conn.execute(text("ALTER TABLE doctors ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;"))
            conn.execute(text("ALTER TABLE doctors ADD COLUMN IF NOT EXISTS otp_code VARCHAR(6) NULL;"))
            conn.execute(text("ALTER TABLE doctors ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP NULL;"))
            conn.commit()
    except Exception:
        pass


# ---------------------------------------------------------------------------
# Password Utilities  (SHA-256 + random salt — good enough for intranet FYP)
# ---------------------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.sha256(f"{salt}{password}".encode()).hexdigest()
    return f"{salt}:{digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, digest = stored_hash.split(":", 1)
        return hashlib.sha256(f"{salt}{password}".encode()).hexdigest() == digest
    except Exception:
        return False


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

# ── Doctor ──────────────────────────────────────────────────────────────────
class DoctorCreate(BaseModel):
    name:           str
    email:          str
    password:       str
    specialization: Optional[str] = "Neurology"
    role:           Optional[str] = "doctor"


class DoctorLogin(BaseModel):
    email:    str
    password: str


class DoctorOut(BaseModel):
    id:             str
    name:           str
    email:          str
    specialization: str
    role:           str
    created_at:     datetime.datetime
    profile_photo_path: Optional[str] = None
    model_config = {"from_attributes": True}


# ── Patient ─────────────────────────────────────────────────────────────────
class PatientCreate(BaseModel):
    name:      str
    age:       int
    gender:    str
    dob:       Optional[str] = ""
    contact:   Optional[str] = ""
    email:     Optional[str] = ""
    doctor_id: Optional[str] = None


class PatientOut(BaseModel):
    id:            str
    name:          str
    age:           int
    gender:        str
    dob:           Optional[str]
    contact:       Optional[str]
    email:         Optional[str]
    registered_at: datetime.datetime
    doctor_id:     Optional[str]
    model_config = {"from_attributes": True}


# ── Analysis Result ──────────────────────────────────────────────────────────
class ResultCreate(BaseModel):
    patient_id:  Optional[str] = None
    doctor_id:   Optional[str] = None
    type:        str
    elapsed_ms:  Optional[int] = 0
    result_json: Dict[str, Any]
    media_file_path: Optional[str] = None


class ResultOut(BaseModel):
    id:           str
    patient_id:   Optional[str]
    doctor_id:    Optional[str]
    doctor_name:  Optional[str] = None   # joined from doctor
    patient_name: Optional[str] = None   # joined from patient
    type:         str
    timestamp:    datetime.datetime
    elapsed_ms:   Optional[int]
    result_json:  Dict[str, Any]
    media_file_path: Optional[str] = None
    model_config = {"from_attributes": True}


# ---------------------------------------------------------------------------
# CRUD helpers
# ---------------------------------------------------------------------------

# ── Doctor ──────────────────────────────────────────────────────────────────
def create_doctor(db: Session, data: DoctorCreate) -> DoctorDB:
    existing = db.query(DoctorDB).filter(DoctorDB.email == data.email.lower()).first()
    if existing:
        if existing.is_verified:
            raise ValueError("A doctor with that email already exists.")
        # If not verified, update existing details and return it to trigger a new OTP
        existing.name = data.name
        existing.password_hash = hash_password(data.password)
        existing.specialization = data.specialization
        existing.role = data.role or "doctor"
        db.commit()
        db.refresh(existing)
        return existing
    doc = DoctorDB(
        id=_new_id("DR"),
        name=data.name,
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        specialization=data.specialization or "Neurology",
        role=data.role or "doctor",
    )
    db.add(doc); db.commit(); db.refresh(doc)
    return doc


def authenticate_doctor(db: Session, email: str, password: str) -> Optional[DoctorDB]:
    doc = db.query(DoctorDB).filter(DoctorDB.email == email.lower()).first()
    if not doc or not verify_password(password, doc.password_hash):
        return None
    return doc

def update_doctor_password(db: Session, doctor_id: str, new_password: str) -> bool:
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        return False
    doc.password_hash = hash_password(new_password)
    db.commit()
    return True

def update_doctor_photo(db: Session, doctor_id: str, photo_path: str) -> Optional[DoctorDB]:
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        return None
    doc.profile_photo_path = photo_path
    db.commit()
    db.refresh(doc)
    return doc

def update_doctor_profile(db: Session, doctor_id: str, name: str, specialization: str) -> Optional[DoctorDB]:
    """Update a doctor's display name and specialization."""
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        return None
    doc.name = name
    doc.specialization = specialization
    db.commit()
    db.refresh(doc)
    return doc

def delete_doctor(db: Session, doctor_id: str) -> bool:
    doc = db.query(DoctorDB).filter(DoctorDB.id == doctor_id).first()
    if not doc:
        return False
    db.delete(doc)
    db.commit()
    return True


def list_doctors(db: Session) -> List[DoctorDB]:
    return db.query(DoctorDB).order_by(DoctorDB.created_at.desc()).all()


# ── Patient ─────────────────────────────────────────────────────────────────
def create_patient(db: Session, data: PatientCreate) -> PatientDB:
    p = PatientDB(
        id=_new_id("PT"),
        name=data.name,
        age=data.age,
        gender=data.gender,
        dob=data.dob or "",
        contact=data.contact or "",
        email=data.email or "",
        doctor_id=data.doctor_id,
    )
    db.add(p); db.commit(); db.refresh(p)
    return p


def get_patient(db: Session, patient_id: str) -> Optional[PatientDB]:
    return db.query(PatientDB).filter(PatientDB.id == patient_id).first()


def list_patients(db: Session, doctor_id: Optional[str] = None) -> List[PatientDB]:
    q = db.query(PatientDB)
    if doctor_id:
        q = q.filter(PatientDB.doctor_id == doctor_id)
    return q.order_by(PatientDB.registered_at.desc()).all()


def delete_patient(db: Session, patient_id: str) -> bool:
    p = get_patient(db, patient_id)
    if not p:
        return False
    db.delete(p); db.commit()
    return True


# ── Results ─────────────────────────────────────────────────────────────────
def save_result(db: Session, data: ResultCreate) -> AnalysisResultDB:
    r = AnalysisResultDB(
        id=_new_id("RES", 8),
        patient_id=data.patient_id,
        doctor_id=data.doctor_id,
        type=data.type,
        elapsed_ms=data.elapsed_ms or 0,
        result_json=data.result_json,
        media_file_path=data.media_file_path,
    )
    db.add(r); db.commit(); db.refresh(r)
    return r


def get_result(db: Session, result_id: str) -> Optional[AnalysisResultDB]:
    return db.query(AnalysisResultDB).filter(AnalysisResultDB.id == result_id).first()


def update_result_notes(db: Session, result_id: str, notes: str) -> Optional[AnalysisResultDB]:
    r = get_result(db, result_id)
    if not r: return None
    
    import copy
    from sqlalchemy.orm.attributes import flag_modified
    
    # Safely duplicate and reassign to trigger SQLAlchemy's change detection
    current_json = r.result_json if r.result_json else {}
    if isinstance(current_json, str):
        import json
        current_json = json.loads(current_json)
        
    new_json = copy.deepcopy(current_json)
    new_json["clinical_notes"] = notes
    
    r.result_json = new_json
    flag_modified(r, "result_json")
    db.commit()
    db.refresh(r)
    return r


def list_results(
    db: Session,
    patient_id: Optional[str] = None,
    doctor_id:  Optional[str] = None,
    limit:      int            = 100,
) -> List[AnalysisResultDB]:
    q = db.query(AnalysisResultDB)
    if patient_id:
        q = q.filter(AnalysisResultDB.patient_id == patient_id)
    if doctor_id:
        q = q.filter(AnalysisResultDB.doctor_id == doctor_id)
    return q.order_by(AnalysisResultDB.timestamp.desc()).limit(limit).all()


def delete_result(db: Session, result_id: str) -> bool:
    r = get_result(db, result_id)
    if not r:
        return False
    db.delete(r)
    db.commit()
    return True


def _to_result_out(r: AnalysisResultDB) -> dict:
    """Convert ORM row → dict matching ResultOut schema."""
    return {
        "id":           r.id,
        "patient_id":   r.patient_id,
        "doctor_id":    r.doctor_id,
        "doctor_name":  r.doctor.name if r.doctor else None,
        "patient_name": r.patient.name if r.patient else None,
        "type":         r.type,
        "timestamp":    r.timestamp.isoformat() + "Z",
        "elapsed_ms":   r.elapsed_ms,
        "result_json":  r.result_json,
        "media_file_path": getattr(r, "media_file_path", None),
    }
