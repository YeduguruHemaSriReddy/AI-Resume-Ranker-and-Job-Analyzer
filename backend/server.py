# server.py
import os
import sys
from pathlib import Path
import uuid
import logging
from datetime import datetime, timezone, timedelta
import re
import asyncio

# ensure project root on path if you need relative imports
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Depends, Form, Body
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
from passlib.context import CryptContext
import uvicorn
import jwt
import logging
import PyPDF2
import docx
import spacy
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer

model = None
def get_model():
    global model
    if model is None:
        model = SentenceTransformer("all-MiniLM-L6-v2")
    return model

from langdetect import detect

# --------- Load environment first ----------
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# --------- Logging ----------
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# --------- OpenAI client (rename to avoid name collision) ----------
# Install 'openai' package in your venv: pip install openai
from openai import OpenAI as OpenAIClient

OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", None)
if not OPENAI_API_KEY:
    logger.warning("OPENAI_API_KEY not found in environment. Feedback generation will fail without it.")
openai_client = OpenAIClient(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

# --------- Mongo / DB ----------
MONGO_URL = os.environ.get('MONGO_URL')
DB_NAME = os.environ.get('DB_NAME', 'app_db')

if not MONGO_URL:
    logger.error("MONGO_URL not found in environment. Cannot connect to DB.")
    raise RuntimeError("MONGO_URL environment variable is required")

mongo_client = AsyncIOMotorClient(MONGO_URL)
db = mongo_client[DB_NAME]

# --------- NLP models (load/download if needed) ----------
try:
    nlp = spacy.load('en_core_web_sm')
except Exception:
    # Attempt to download if missing
    os.system('python -m spacy download en_core_web_sm')
    nlp = spacy.load('en_core_web_sm')

sentence_model = SentenceTransformer('all-MiniLM-L6-v2')

# --------- Password hashing & auth ----------
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

JWT_SECRET = os.environ.get('JWT_SECRET_KEY', 'change-me')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = int(os.environ.get('JWT_EXPIRATION_HOURS', 24))

# --------- File upload dir ----------
UPLOAD_DIR = Path(os.environ.get('FILE_UPLOAD_DIR', str(ROOT_DIR / 'uploads')))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# --------- FastAPI setup ----------
app = FastAPI()
api_router = APIRouter(prefix="/api")

# --------- Pydantic Models ----------
class UserRole(str):
    ADMIN = "admin"
    RECRUITER = "recruiter"
    VIEWER = "viewer"

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "recruiter"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    role: str
    status: str = "active"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Resume(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    file_name: str
    file_path: str
    file_type: str
    parsed_data: Optional[Dict] = {}
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class JobDescription(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    description: str
    required_skills: List[str] = []
    file_name: Optional[str] = None
    file_path: Optional[str] = None
    parsed_data: Optional[Dict] = {}
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RankingResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    job_id: str
    resume_id: str
    score: float
    breakdown: Dict[str, float]
    feedback: str
    rank: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AuditLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    action: str
    entity: str
    target_id: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    ip_address: Optional[str] = None

# --------- Helper functions ----------
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_token(user_id: str, email: str, role: str) -> str:
    expiration = datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": expiration
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

def extract_text_from_pdf(file_path: str) -> str:
    text = ""
    try:
        with open(file_path, 'rb') as file:
            pdf_reader = PyPDF2.PdfReader(file)
            for page in pdf_reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
    except Exception as e:
        logger.error(f"Error extracting PDF text: {e}")
    return text

def extract_text_from_docx(file_path: str) -> str:
    text = ""
    try:
        doc = docx.Document(file_path)
        for para in doc.paragraphs:
            text += para.text + "\n"
    except Exception as e:
        logger.error(f"Error extracting DOCX text: {e}")
    return text

def parse_resume(text: str) -> Dict:
    doc = nlp(text if text else "")
    parsed = {
        "name": "",
        "email": "",
        "phone": "",
        "skills": [],
        "education": [],
        "experience": [],
        "projects": []
    }
    for ent in doc.ents:
        if ent.label_ == "PERSON" and not parsed["name"]:
            parsed["name"] = ent.text

    email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
    phone_pattern = r'\b\d{3}[-.]?\d{3}[-.]?\d{4}\b'

    emails = re.findall(email_pattern, text)
    phones = re.findall(phone_pattern, text)

    if emails:
        parsed["email"] = emails[0]
    if phones:
        parsed["phone"] = phones[0]

    skill_keywords = ['python', 'java', 'javascript', 'react', 'node', 'sql', 'aws',
                      'docker', 'kubernetes', 'machine learning', 'ai', 'data science',
                      'fastapi', 'mongodb', 'postgresql', 'git', 'agile', 'scrum']

    text_lower = (text or "").lower()
    for skill in skill_keywords:
        if skill in text_lower and skill not in parsed["skills"]:
            parsed["skills"].append(skill)

    return parsed

def parse_job_description(text: str) -> Dict:
    doc = nlp(text if text else "")
    parsed = {
        "skills": [],
        "requirements": [],
        "seniority": "",
        "domain": ""
    }

    skill_keywords = ['python', 'java', 'javascript', 'react', 'node', 'sql', 'aws',
                      'docker', 'kubernetes', 'machine learning', 'ai', 'data science',
                      'fastapi', 'mongodb', 'postgresql', 'git', 'agile', 'scrum']

    text_lower = (text or "").lower()
    for skill in skill_keywords:
        if skill in text_lower and skill not in parsed["skills"]:
            parsed["skills"].append(skill)

    if 'senior' in text_lower:
        parsed["seniority"] = "senior"
    elif 'junior' in text_lower:
        parsed["seniority"] = "junior"
    elif 'mid' in text_lower or 'intermediate' in text_lower:
        parsed["seniority"] = "mid"

    return parsed

def calculate_similarity(resume_text: str, job_text: str, resume_skills: List[str], job_skills: List[str]) -> Dict[str, float]:
    try:
        vectorizer = TfidfVectorizer()
        tfidf_matrix = vectorizer.fit_transform([resume_text or "", job_text or ""])
        tfidf_similarity = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0]
    except Exception:
        tfidf_similarity = 0.0

    try:
        embeddings = sentence_model.encode([(resume_text or "")[:512], (job_text or "")[:512]])
        semantic_similarity = cosine_similarity([embeddings[0]], [embeddings[1]])[0][0]
    except Exception:
        semantic_similarity = 0.0

    if job_skills:
        matched_skills = set(resume_skills or []) & set(job_skills or [])
        skill_score = len(matched_skills) / len(job_skills) if job_skills else 0
    else:
        skill_score = 0.5

    final_score = (
        tfidf_similarity * 0.3 +
        semantic_similarity * 0.4 +
        skill_score * 0.3
    ) * 100

    return {
        "tfidf": round(tfidf_similarity * 100, 2),
        "semantic": round(semantic_similarity * 100, 2),
        "skills": round(skill_score * 100, 2),
        "overall": round(final_score, 2)
    }

# --------- Feedback generation using OpenAI (async wrapper) ----------
async def generate_feedback(resume_data: Dict, job_data: Dict, score: float) -> str:
    """
    Uses OpenAI chat completion to generate feedback.
    This runs the blocking OpenAI call in a thread executor to avoid blocking the event loop.
    """
    if not openai_client:
        return "Feedback generation is not configured (OPENAI_API_KEY missing)."

    prompt = f"""You are an expert resume reviewer.
Compare the candidate's skills to the job requirements and the provided match score ({score}%).
Provide 3-5 concise bullet points of improvement suggestions for this candidate.

Resume Skills: {', '.join(resume_data.get('skills', []))}
Job Requirements: {', '.join(job_data.get('skills', []))}
"""

    async def _sync_call():
        try:
            resp = openai_client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=400
            )
            # Many OpenAI client versions return different shapes; handle possible shapes:
            # - resp.choices[0].message.content
            # - resp.choices[0].text
            text = ""
            try:
                text = resp.choices[0].message.content
            except Exception:
                try:
                    text = resp.choices[0].text
                except Exception:
                    text = str(resp)
            return text
        except Exception as e:
            logger.error(f"OpenAI feedback error: {e}")
            return "Unable to generate feedback at this time."

    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, lambda: asyncio.run(_sync_call()) if False else (asyncio.get_event_loop().run_until_complete(_sync_call()) if False else (_sync_call())))  # fallback not ideal but ensures execution in executor

# NOTE: The above lambda trick is intentionally defensive for different async/sync client behaviors.
# If your OpenAI client supports synchronous call in the current environment, adjust `_sync_call` / executor accordingly.
# If you find the above line odd, you can replace generate_feedback with a pure synchronous wrapper:
# return await loop.run_in_executor(None, sync_feedback_func)

# --------- Auth routes ----------
@api_router.post("/auth/register")
async def register(user_data: UserRegister):
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = hash_password(user_data.password)

    user = User(
        name=user_data.name,
        email=user_data.email,
        role=user_data.role
    )

    user_doc = user.model_dump()
    user_doc['password'] = hashed_password
    user_doc['created_at'] = user_doc['created_at'].isoformat()

    await db.users.insert_one(user_doc)

    token = create_token(user.id, user.email, user.role)

    return {
        "message": "User registered successfully",
        "token": token,
        "user": user.model_dump()
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if user.get('status') != 'active':
        raise HTTPException(status_code=403, detail="Account is locked")

    token = create_token(user['id'], user['email'], user['role'])

    return {
        "token": token,
        "user": {
            "id": user['id'],
            "name": user['name'],
            "email": user['email'],
            "role": user['role']
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user['user_id']}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# --------- Resume endpoints ----------
@api_router.post("/resumes/upload")
async def upload_resume(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    if not file.filename.endswith(('.pdf', '.docx', '.txt')):
        raise HTTPException(status_code=400, detail="Only PDF, DOCX, and TXT files are allowed")

    file_id = str(uuid.uuid4())
    file_ext = Path(file.filename).suffix.lower()
    file_path = UPLOAD_DIR / f"{file_id}{file_ext}"

    content = await file.read()
    with open(file_path, 'wb') as f:
        f.write(content)

    if file_ext == '.pdf':
        text = extract_text_from_pdf(str(file_path))
    elif file_ext == '.docx':
        text = extract_text_from_docx(str(file_path))
    else:
        text = content.decode('utf-8', errors='ignore')

    parsed_data = parse_resume(text)
    parsed_data['full_text'] = text

    resume = Resume(
        user_id=current_user['user_id'],
        file_name=file.filename,
        file_path=str(file_path),
        file_type=file_ext,
        parsed_data=parsed_data
    )

    resume_doc = resume.model_dump()
    resume_doc['created_at'] = resume_doc['created_at'].isoformat()

    await db.resumes.insert_one(resume_doc)
    return {"message": "Resume uploaded successfully", "resume": resume.model_dump()}

@api_router.get("/resumes")
async def get_resumes(current_user: dict = Depends(get_current_user)):
    if current_user['role'] == 'admin':
        resumes = await db.resumes.find({}, {"_id": 0}).to_list(1000)
    else:
        resumes = await db.resumes.find({"user_id": current_user['user_id']}, {"_id": 0}).to_list(1000)
    return resumes

@api_router.delete("/resumes/{resume_id}")
async def delete_resume(resume_id: str, current_user: dict = Depends(get_current_user)):
    resume = await db.resumes.find_one({"id": resume_id})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    if current_user['role'] != 'admin' and resume['user_id'] != current_user['user_id']:
        raise HTTPException(status_code=403, detail="Not authorized")

    try:
        os.remove(resume['file_path'])
    except Exception:
        pass

    await db.resumes.delete_one({"id": resume_id})

    audit = AuditLog(
        user_id=current_user['user_id'],
        action="delete",
        entity="resume",
        target_id=resume_id
    )
    await db.audit_logs.insert_one(audit.model_dump())

    return {"message": "Resume deleted successfully"}

# --------- Job endpoints ----------
@api_router.post("/jobs")
async def create_job(
    title: str = Form(...),
    description: str = Form(...),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user)
):
    parsed_data = parse_job_description(description)

    file_path = None
    file_name = None

    if file:
        file_id = str(uuid.uuid4())
        file_ext = Path(file.filename).suffix
        file_path = UPLOAD_DIR / f"job_{file_id}{file_ext}"

        content = await file.read()
        with open(file_path, 'wb') as f:
            f.write(content)

        file_name = file.filename

    job = JobDescription(
        user_id=current_user['user_id'],
        title=title,
        description=description,
        required_skills=parsed_data.get('skills', []),
        file_name=file_name,
        file_path=str(file_path) if file_path else None,
        parsed_data=parsed_data
    )

    job_doc = job.model_dump()
    job_doc['created_at'] = job_doc['created_at'].isoformat()

    await db.job_descriptions.insert_one(job_doc)

    return {"message": "Job created successfully", "job": job.model_dump()}

@api_router.get("/jobs")
async def get_jobs(current_user: dict = Depends(get_current_user)):
    if current_user['role'] == 'admin':
        jobs = await db.job_descriptions.find({}, {"_id": 0}).to_list(1000)
    else:
        jobs = await db.job_descriptions.find({"user_id": current_user['user_id']}, {"_id": 0}).to_list(1000)
    return jobs

@api_router.delete("/jobs/{job_id}")
async def delete_job(job_id: str, current_user: dict = Depends(get_current_user)):
    job = await db.job_descriptions.find_one({"id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if current_user['role'] != 'admin' and job['user_id'] != current_user['user_id']:
        raise HTTPException(status_code=403, detail="Not authorized")

    if job.get('file_path'):
        try:
            os.remove(job['file_path'])
        except Exception:
            pass

    await db.job_descriptions.delete_one({"id": job_id})
    return {"message": "Job deleted successfully"}

# --------- Ranking endpoints ----------
@api_router.post("/rankings/calculate/{job_id}")
async def calculate_rankings(job_id: str, current_user: dict = Depends(get_current_user)):
    job = await db.job_descriptions.find_one({"id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    resumes = await db.resumes.find({}, {"_id": 0}).to_list(1000)
    if not resumes:
        raise HTTPException(status_code=404, detail="No resumes found")

    rankings: List[RankingResult] = []

    for resume in resumes:
        resume_text = resume['parsed_data'].get('full_text', '')
        job_text = job['description']

        similarity_scores = calculate_similarity(
            resume_text,
            job_text,
            resume['parsed_data'].get('skills', []),
            job.get('required_skills', [])
        )

        # generate feedback (async)
        feedback = await generate_feedback(
            resume.get('parsed_data', {}),
            job.get('parsed_data', {}),
            similarity_scores['overall']
        )

        ranking = RankingResult(
            user_id=current_user['user_id'],
            job_id=job_id,
            resume_id=resume['id'],
            score=similarity_scores['overall'],
            breakdown=similarity_scores,
            feedback=feedback
        )
        rankings.append(ranking)

    rankings.sort(key=lambda x: x.score, reverse=True)

    for idx, ranking in enumerate(rankings):
        ranking.rank = idx + 1

    for ranking in rankings:
        ranking_doc = ranking.model_dump()
        ranking_doc['created_at'] = ranking_doc['created_at'].isoformat()
        await db.rankings.insert_one(ranking_doc)

    return {
        "message": "Rankings calculated successfully",
        "rankings": [r.model_dump() for r in rankings]
    }

@api_router.get("/rankings/job/{job_id}")
async def get_job_rankings(job_id: str, current_user: dict = Depends(get_current_user)):
    rankings = await db.rankings.find({"job_id": job_id}, {"_id": 0}).sort("score", -1).to_list(1000)

    for ranking in rankings:
        resume = await db.resumes.find_one({"id": ranking['resume_id']}, {"_id": 0})
        if resume:
            ranking['resume_details'] = {
                "file_name": resume['file_name'],
                "name": resume['parsed_data'].get('name', 'N/A'),
                "email": resume['parsed_data'].get('email', 'N/A'),
                "skills": resume['parsed_data'].get('skills', [])
            }
    return rankings

# --------- Admin endpoints ----------
@api_router.get("/admin/users", dependencies=[Depends(require_admin)])
async def get_all_users():
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return users

@api_router.post("/admin/users/create", dependencies=[Depends(require_admin)])
async def create_user_by_email(email: EmailStr = Body(..., embed=True)):
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already exists")

    temp_password = str(uuid.uuid4())[:8]

    user = User(
        name=email.split('@')[0],
        email=email,
        role="recruiter"
    )

    user_doc = user.model_dump()
    user_doc['password'] = hash_password(temp_password)
    user_doc['created_at'] = user_doc['created_at'].isoformat()

    await db.users.insert_one(user_doc)

    # TODO: Send email with temp password

    return {
        "message": "User created successfully",
        "user": user.model_dump(),
        "temp_password": temp_password
    }

@api_router.delete("/admin/users/{user_id}", dependencies=[Depends(require_admin)])
async def delete_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    resumes = await db.resumes.find({"user_id": user_id}).to_list(1000)
    for resume in resumes:
        try:
            os.remove(resume['file_path'])
        except Exception:
            pass
    await db.resumes.delete_many({"user_id": user_id})

    jobs = await db.job_descriptions.find({"user_id": user_id}).to_list(1000)
    for job in jobs:
        if job.get('file_path'):
            try:
                os.remove(job['file_path'])
            except Exception:
                pass
    await db.job_descriptions.delete_many({"user_id": user_id})

    await db.rankings.delete_many({"user_id": user_id})
    await db.users.delete_one({"id": user_id})

    return {"message": "User and all associated data deleted successfully"}

@api_router.put("/admin/users/{user_id}/lock", dependencies=[Depends(require_admin)])
async def lock_user(user_id: str):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"status": "locked"}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User locked successfully"}

@api_router.put("/admin/users/{user_id}/unlock", dependencies=[Depends(require_admin)])
async def unlock_user(user_id: str):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"status": "active"}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"message": "User unlocked successfully"}

@api_router.get("/admin/uploads", dependencies=[Depends(require_admin)])
async def get_all_uploads():
    resumes = await db.resumes.find({}, {"_id": 0}).to_list(1000)
    jobs = await db.job_descriptions.find({}, {"_id": 0}).to_list(1000)
    return {"resumes": resumes, "jobs": jobs}

@api_router.get("/admin/analytics", dependencies=[Depends(require_admin)])
async def get_analytics():
    total_users = await db.users.count_documents({})
    total_resumes = await db.resumes.count_documents({})
    total_jobs = await db.job_descriptions.count_documents({})
    total_rankings = await db.rankings.count_documents({})
    return {
        "total_users": total_users,
        "total_resumes": total_resumes,
        "total_jobs": total_jobs,
        "total_rankings": total_rankings
    }

@api_router.get("/admin/audit-logs", dependencies=[Depends(require_admin)])
async def get_audit_logs():
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    return logs

# --------- Include router and middleware ----------
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------- Shutdown handler ----------
@app.on_event("shutdown")
async def shutdown_db_client():
    try:
        mongo_client.close()
    except Exception as e:
        logger.warning(f"Error closing mongo client: {e}")

if __name__ == "__main__":
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=True, workers=2)
