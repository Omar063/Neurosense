"""
main.py
=======
NeuroSense Clinical AI — FastAPI Backend (AWS Production)

Serves multimodal inference, SHAP/Grad-CAM XAI, Llama 4 clinical insights,
authentication (Email OTP & Google OAuth 2.0), AWS S3 media storage,
SMTP report delivery, and PostgreSQL CRUD.

Key inference endpoints:
  POST /api/v1/inference/alzheimers   → Multimodal Alzheimer's classification
  POST /api/v1/inference/snp-predict  → Genotype (SNP zygosity) prediction

Run locally:
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000
"""

import os
from dotenv import load_dotenv

load_dotenv() # Load env variables first

import io
import shutil
import logging
import tempfile
from pathlib import Path
from contextlib import asynccontextmanager
from typing import Optional
import smtplib
import random
from email.message import EmailMessage
from datetime import datetime, timedelta

import joblib
import numpy as np
import pandas as pd
import cv2
import librosa
import opensmile
import tensorflow as tf
import urllib.request
import urllib.parse
import json
import base64
import boto3
from botocore.exceptions import ClientError
import shap
import matplotlib
matplotlib.use('Agg')  # Non-interactive — must come before pyplot import
import matplotlib.pyplot as plt
import matplotlib.cm as cm

from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, RedirectResponse
from pydantic import BaseModel

# DB layer
from database import (
    init_db, get_db,
    DoctorCreate, DoctorLogin, DoctorOut,
    PatientCreate, PatientOut,
    ResultCreate, ResultOut,
    create_doctor, authenticate_doctor, list_doctors,
    create_patient, get_patient, list_patients, delete_patient,
    save_result, get_result, list_results, delete_result, update_result_notes, _to_result_out,
    update_doctor_password, update_doctor_photo, update_doctor_profile, delete_doctor
)

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger("neurosense")

# ---------------------------------------------------------------------------
# MODEL PATH CONFIGURATION
# Update these paths to wherever your trained .pkl / .h5 / .npy files live.
# ---------------------------------------------------------------------------
BASE_MODEL_DIR = Path(os.getenv("MODEL_DIR", "./final_all_models"))

# Genotype model
GENOTYPE_MODEL_PATH    = BASE_MODEL_DIR / "random_forest.pkl"

# Alzheimer's base models
GEN_RF_MODEL_PATH      = BASE_MODEL_DIR / "genetic_rf_model.pkl"
GEN_FEATURES_PATH      = BASE_MODEL_DIR / "genetic_features.pkl"
AUDIO_RF_PATH          = BASE_MODEL_DIR / "random_forest_model_new.pkl"
AUDIO_SCALER_PATH      = BASE_MODEL_DIR / "scaler_rf_new.pkl"
AUDIO_SELECTED_IDX     = BASE_MODEL_DIR / "selected_feature_indices.npy"
MRI_MODEL_PATH         = BASE_MODEL_DIR / "alzheimer_model_withoutseg.h5"
META_MODEL_PATH        = BASE_MODEL_DIR / "meta_learner_model.pkl"

# XAI Baselines — pre-computed SHAP/GradCAM averages for typical AD patients
AUDIO_BASELINE_SHAP_PATH = BASE_MODEL_DIR / "baseline_audio_shap.npy"
GEN_BASELINE_SHAP_PATH   = BASE_MODEL_DIR / "genetics_ad_shap.npy"
MRI_BASELINE_AD_PATH     = BASE_MODEL_DIR / "baseline_ad_moderate.npy"
MRI_BASELINE_CN_PATH     = BASE_MODEL_DIR / "baseline_cn_healthy.npy"

MRI_IMG_SIZE = 128

# Genotype QUAL normalisation quantiles (from ADNI training data)
TRAIN_Q01_QUAL = 200.0
TRAIN_Q99_QUAL = 500_000.0

# ---------------------------------------------------------------------------
# AWS S3 Configuration (Using IAM Instance Role)
# ---------------------------------------------------------------------------
S3_BUCKET = os.getenv("S3_BUCKET_NAME", "")
S3_REGION = os.getenv("AWS_REGION", "us-east-1")
s3_client = boto3.client('s3', region_name=S3_REGION)

def get_s3_url(file_key: str):
    """Generate a pre-signed URL for temporary access to a private S3 object."""
    try:
        url = s3_client.generate_presigned_url(
            'get_object', Params={'Bucket': S3_BUCKET, 'Key': file_key}, ExpiresIn=3600
        )
        return url
    except ClientError as e:
        log.error(f"Error generating S3 URL: {e}")
        return None

def delete_s3_object(file_key: str):
    """Delete a specific object from S3."""
    try:
        s3_client.delete_object(Bucket=S3_BUCKET, Key=file_key)
        log.info(f"Deleted S3 object: {file_key}")
    except Exception as e:
        log.error(f"Failed to delete S3 object {file_key}: {e}")

def delete_s3_prefix(prefix: str):
    """Delete all objects in S3 bucket starting with prefix (e.g., a patient folder)."""
    try:
        paginator = s3_client.get_paginator('list_objects_v2')
        for page in paginator.paginate(Bucket=S3_BUCKET, Prefix=prefix):
            if 'Contents' in page:
                delete_keys = [{'Key': obj['Key']} for obj in page['Contents']]
                s3_client.delete_objects(Bucket=S3_BUCKET, Delete={'Objects': delete_keys})
                log.info(f"Deleted S3 objects with prefix: {prefix}")
    except Exception as e:
        log.error(f"Failed to delete S3 prefix {prefix}: {e}")

# ---------------------------------------------------------------------------
# Global model store — loaded once at startup
# ---------------------------------------------------------------------------
_models: dict = {}

# ---------------------------------------------------------------------------
# OpenSMILE singleton
# ---------------------------------------------------------------------------
_smile = opensmile.Smile(
    feature_set=opensmile.FeatureSet.eGeMAPSv02,
    feature_level=opensmile.FeatureLevel.Functionals,
)

# ===========================================================================
# LIFESPAN — load all models once when the server starts
# ===========================================================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load every model at startup; release at shutdown."""
    log.info("Loading models …")

    # --- Initialise database ---
    init_db()
    log.info("Database initialised successfully.")

    # --- Genotype model ---
    if GENOTYPE_MODEL_PATH.exists():
        _models["genotype_rf"] = joblib.load(GENOTYPE_MODEL_PATH)
        log.info(f"Loaded genotype model: {GENOTYPE_MODEL_PATH}")
    else:
        log.warning(f"Genotype model NOT found at {GENOTYPE_MODEL_PATH}. Endpoint will return 503.")

    # --- Alzheimer's base models ---
    for key, path, loader in [
        ("gen_rf",       GEN_RF_MODEL_PATH,   joblib.load),
        ("gen_features", GEN_FEATURES_PATH,   joblib.load),
        ("audio_rf",     AUDIO_RF_PATH,       joblib.load),
        ("audio_scaler", AUDIO_SCALER_PATH,   joblib.load),
        ("audio_idx",    AUDIO_SELECTED_IDX,  np.load),
        ("meta_model",   META_MODEL_PATH,     joblib.load),
    ]:
        if path.exists():
            _models[key] = loader(path)
            log.info(f"Loaded {key}: {path}")
        else:
            log.warning(f"{key} NOT found at {path}.")

    if MRI_MODEL_PATH.exists():
        _models["mri_model"] = tf.keras.models.load_model(str(MRI_MODEL_PATH), compile=False)
        log.info(f"Loaded MRI model: {MRI_MODEL_PATH}")
    else:
        log.warning(f"MRI model NOT found at {MRI_MODEL_PATH}.")

    # --- XAI Baselines ---
    for _key, _path in [
        ("audio_baseline_shap", AUDIO_BASELINE_SHAP_PATH),
        ("gen_baseline_shap",   GEN_BASELINE_SHAP_PATH),
        ("mri_baseline_ad",     MRI_BASELINE_AD_PATH),
        ("mri_baseline_cn",     MRI_BASELINE_CN_PATH),
    ]:
        if _path.exists():
            _models[_key] = np.load(str(_path))
            log.info(f"Loaded XAI baseline [{_key}]: {_path}")
        else:
            log.warning(f"XAI baseline [{_key}] NOT found at {_path} — XAI for this modality skipped.")

    log.info("All available models loaded.")
    yield
    log.info("Server shutting down.")

# ===========================================================================
# APP
# ===========================================================================
app = FastAPI(
    title="NeuroSense Clinical AI API",
    version="1.0.0",
    description="Alzheimer's multimodal classification + SNP genotype prediction.",
    lifespan=lifespan,
)

# Allow requests from the NeuroSense React dev server (localhost:5173) or from env
cors_origins_str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000")
cors_origins = [origin.strip() for origin in cors_origins_str.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===========================================================================
# PYDANTIC SCHEMAS
# ===========================================================================
class GenotypeRequest(BaseModel):
    """
    Exactly the 7 fields the original CLI inference script asked for.
    """
    chromosome: str         # e.g. "19"
    position: int           # genomic position
    ref: str                # Reference Allele (REF), e.g. "G"
    alt: str                # Alternative Allele (ALT), e.g. "A"
    total_reads: int        # Total Reads (DP)
    alt_reads: int          # Alternative Allele Reads (AD[1])
    qual: float             # Quality Score (QUAL)


class GenotypePredictionResponse(BaseModel):
    chromosome: str
    position: int
    ref: str
    alt: str
    total_reads: int
    alt_reads: int
    qual: float
    pct_variant_reads: float
    predicted_genotype: str      # e.g. "G/A"
    zygosity_label: str          # "Heterozygous" | "Homozygous Ref" | "Homozygous Alt"
    zygosity_class: int          # 0 | 1 | 2
    class_probabilities: dict    # {"G/A": 0.942, "G/G": 0.041, "A/A": 0.017}
    confidence_pct: float


class AlzheimersResponse(BaseModel):
    final_label: int                          # 0 = Control, 1 = Alzheimer's
    final_label_text: str
    final_aggregated_probability: float
    confidence_pct: float
    per_modality_base_probs: dict
    per_modality_meta_prob: dict
    saved_files: dict = {}
    xai: dict = {}                            # Per-modality XAI charts (base64 PNG) + metadata
    ai_narrative: Optional[str] = None


# ===========================================================================
# HELPER FUNCTIONS — GENOTYPE
# ===========================================================================

def _preprocess_genotype_features(pct_var: float, reads: int, qual: float) -> np.ndarray:
    """Feature engineering matching training pipeline."""
    log_reads  = np.log1p(reads)
    log_qual   = np.log10(qual + 1)
    qual_norm  = float(np.clip((qual - TRAIN_Q01_QUAL) / (TRAIN_Q99_QUAL - TRAIN_Q01_QUAL), 0, 1))
    dist_50    = abs(pct_var - 50)
    return np.array([[pct_var, reads, qual, log_reads, log_qual, qual_norm, dist_50]])


def _map_zygosity_to_genotype(pred_class: int, ref: str, alt: str) -> tuple[str, str]:
    """Returns (genotype_string, zygosity_label)."""
    mapping = {
        0: (f"{ref}/{ref}", "Homozygous Ref"),
        1: (f"{ref}/{alt}", "Heterozygous"),
        2: (f"{alt}/{alt}", "Homozygous Alt"),
    }
    return mapping.get(pred_class, ("Unknown", "Unknown"))


# ===========================================================================
# HELPER FUNCTIONS — FILE SAVING
# ===========================================================================

async def save_clinical_file(uploaded_file: UploadFile, patient_id: str) -> str:
    """Upload an uploaded file to S3 and return the S3 Object Key."""
    safe_pid = patient_id if patient_id else "UNREGISTERED"
    file_key = f"patients/{safe_pid}/{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}_{uploaded_file.filename}"
    
    try:
        content = await uploaded_file.read()
        s3_client.put_object(
            Bucket=S3_BUCKET,
            Key=file_key,
            Body=content,
            ContentType=uploaded_file.content_type
        )
        log.info(f"File uploaded to S3: {file_key}")
        await uploaded_file.seek(0) 
        return file_key
    except Exception as e:
        log.error(f"S3 Upload failed: {e}")
        raise HTTPException(500, f"Failed to upload file to S3: {str(e)}")


# ===========================================================================
# HELPER FUNCTIONS — AUDIO
# ===========================================================================

def _extract_audio_features(audio_bytes: bytes, filename: str) -> pd.DataFrame:
    """Write audio to temp file, extract OpenSMILE features, return DataFrame."""
    suffix = Path(filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        y, sr = librosa.load(tmp_path, sr=None)
    except Exception as e:
        raise RuntimeError(f"Audio load failed: {e}")
    finally:
        os.unlink(tmp_path)

    segment_length = 5    # seconds
    overlap        = 0.5
    frame_size     = int(segment_length * sr)
    hop            = int(frame_size * (1 - overlap))

    if len(y) < frame_size:
        y = np.pad(y, (0, max(0, frame_size - len(y))), mode="constant")

    starts   = range(0, max(1, len(y) - frame_size + 1), hop)
    segments = [y[i:i + frame_size] for i in starts]

    rows = []
    for seg in segments:
        feat = _smile.process_signal(seg.reshape(1, -1), sampling_rate=sr)
        rows.append(feat.values.flatten())

    return pd.DataFrame(rows, columns=_smile.feature_names)


def _predict_audio_prob(audio_bytes: bytes, filename: str) -> dict:
    rf         = _models["audio_rf"]
    scaler     = _models["audio_scaler"]
    sel_idx    = _models["audio_idx"]

    feat_df    = _extract_audio_features(audio_bytes, filename)
    X          = feat_df.iloc[:, sel_idx]
    X_scaled   = scaler.transform(X)
    probs      = rf.predict_proba(X_scaled).mean(axis=0)
    return {"Prob_Control": float(probs[0]), "Prob_Alzheimers": float(probs[1])}


# ===========================================================================
# HELPER FUNCTIONS — GENETICS (CSV)
# ===========================================================================

def _predict_genetics_prob(csv_bytes: bytes) -> dict:
    gen_model    = _models["gen_rf"]
    gen_features = _models["gen_features"]

    try:
        df = pd.read_csv(io.BytesIO(csv_bytes), encoding="utf-8")
    except UnicodeDecodeError:
        df = pd.read_csv(io.BytesIO(csv_bytes), encoding="latin-1")

    if df.shape[0] == 0:
        raise ValueError("Genetics CSV is empty.")

    missing = [c for c in gen_features if c not in df.columns]
    if missing:
        raise ValueError(f"Genetics CSV missing columns: {missing}")

    X     = df[gen_features]
    proba = gen_model.predict_proba(X)
    return {"Prob_Control": float(proba[0, 0]), "Prob_Alzheimers": float(proba[0, 1])}


# ===========================================================================
# HELPER FUNCTIONS — MRI
# ===========================================================================

def _preprocess_mri(img_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(img_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode MRI image. Ensure it is a valid image file (PNG/JPG).")
    img_rgb  = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    resized  = cv2.resize(img_rgb, (MRI_IMG_SIZE, MRI_IMG_SIZE))
    return np.expand_dims(resized.astype("float32") / 255.0, axis=0)


def _predict_mri_prob(img_bytes: bytes) -> dict:
    mri_model = _models["mri_model"]
    x         = _preprocess_mri(img_bytes)
    preds     = mri_model.predict(x)

    if preds.shape[-1] == 1:                       # sigmoid single output
        p_alz = float(preds.squeeze())
        return {
            "Prob_Non": 1.0 - p_alz, "Prob_Mild": 0.0,
            "Prob_Moderate": 0.0, "Prob_VeryMild": 0.0,
            "Prob_Control": 1.0 - p_alz, "Prob_Alzheimers": p_alz,
        }
    else:                                          # 4-class softmax [Mild, Mod, Non, VeryMild]
        p_mild, p_mod, p_non, p_vm = (float(preds[0, i]) for i in range(4))
        return {
            "Prob_Non": p_non, "Prob_Mild": p_mild,
            "Prob_Moderate": p_mod, "Prob_VeryMild": p_vm,
            "Prob_Control": p_non, "Prob_Alzheimers": p_mild + p_mod + p_vm,
        }


# ===========================================================================
# HELPER FUNCTIONS — META-LEARNER
# ===========================================================================

def _build_meta_vector(r: dict, modality: str) -> np.ndarray:
    """Builds the 8-feature vector expected by the meta-learner."""
    pc   = r.get("Prob_Control", 0.0)
    pa   = r.get("Prob_Alzheimers", 0.0)
    pm   = r.get("Prob_Mild", 0.0)
    pmod = r.get("Prob_Moderate", 0.0)
    pvm  = r.get("Prob_VeryMild", 0.0)
    mod_audio = 1 if modality == "Audio"    else 0
    mod_gen   = 1 if modality == "Genetics" else 0
    mod_mri   = 1 if modality == "MRI"      else 0
    return np.array([[pc, pa, pm, pmod, pvm, mod_audio, mod_gen, mod_mri]], dtype=float)


def _meta_predict(fv: np.ndarray) -> float:
    meta = _models["meta_model"]
    if hasattr(meta, "predict_proba"):
        return float(meta.predict_proba(fv)[0, 1])
    raise RuntimeError("Meta-model does not support predict_proba().")


# ===========================================================================
# ENDPOINT 1 — SNP / GENOTYPE PREDICTION
# ===========================================================================

@app.post(
    "/api/v1/inference/snp-predict",
    response_model=GenotypePredictionResponse,
    summary="Predict SNP Zygosity & Genotype",
    tags=["Genotype Prediction"],
)
async def snp_predict(request: GenotypeRequest):
    """
    Accepts the same 7 fields as the original CLI inference script.
    Returns predicted genotype (e.g. G/A), zygosity class, and class probabilities.
    """
    if "genotype_rf" not in _models:
        raise HTTPException(503, "Genotype model is not loaded. Check model path configuration.")

    rf = _models["genotype_rf"]

    # --- Input validation (mirrors original script checks) ---
    if request.total_reads <= 0:
        raise HTTPException(422, "total_reads (DP) must be > 0.")
    if request.alt_reads < 0 or request.alt_reads > request.total_reads:
        raise HTTPException(422, "alt_reads (AD[1]) must be between 0 and total_reads.")
    if request.qual < 0:
        raise HTTPException(422, "qual (QUAL) must be >= 0.")

    ref = request.ref.strip().upper()
    alt = request.alt.strip().upper()

    # Derived feature — same formula as original script
    pct_var = (request.alt_reads / request.total_reads) * 100.0

    X          = _preprocess_genotype_features(pct_var, request.total_reads, request.qual)
    pred_class = int(rf.predict(X)[0])
    probs      = rf.predict_proba(X)[0]    # shape: (n_classes,)
    n_classes  = len(probs)

    # Build genotype label map matching original script
    class_labels = {
        0: f"{ref}/{ref}",   # Hom-Ref
        1: f"{ref}/{alt}",   # Hetero
        2: f"{alt}/{alt}",   # Hom-Alt
    }
    class_proba_dict = {
        class_labels.get(i, f"class_{i}"): round(float(probs[i]), 4)
        for i in range(n_classes)
    }

    genotype, zygosity_label = _map_zygosity_to_genotype(pred_class, ref, alt)

    return GenotypePredictionResponse(
        chromosome           = request.chromosome,
        position             = request.position,
        ref                  = ref,
        alt                  = alt,
        total_reads          = request.total_reads,
        alt_reads            = request.alt_reads,
        qual                 = request.qual,
        pct_variant_reads    = round(pct_var, 4),
        predicted_genotype   = genotype,
        zygosity_label       = zygosity_label,
        zygosity_class       = pred_class,
        class_probabilities  = class_proba_dict,
        confidence_pct       = round(float(probs[pred_class]) * 100, 2),
    )


# ===========================================================================
# ENDPOINT 2 — ALZHEIMER'S MULTIMODAL CLASSIFICATION
# ===========================================================================

def _generate_ai_insight(final_label_text: str, confidence_pct: float, xai_results: dict) -> str:
    groq_api_key = os.getenv("GROQ_API_KEY")
    if not groq_api_key or groq_api_key.startswith("gsk_xxx"):
        return "*AI Diagnostic Insight is unavailable: Groq API key is not configured.*"
    
    try:
        from groq import Groq
        client = Groq(api_key=groq_api_key)
        
        is_positive = "Detected" in final_label_text
        display_confidence = confidence_pct if is_positive else (100 - confidence_pct)
        
        prompt = f"### CLINICAL DATA INPUT\n"
        prompt += f"Ensemble Classification: {final_label_text}\n"
        prompt += f"Certainty Metric: {display_confidence:.1f}%\n\n"
        
        prompt += "### MULTIMODAL XAI METRICS\n"
        if "audio" in xai_results:
            a = xai_results["audio"]
            prompt += f"- ACOUSTIC ANALYSIS: Feature driver '{a.get('primary_driver')}'. AD Similarity: {a.get('similarity_pct', 0):.1f}%\n"
        if "genetics" in xai_results:
            g = xai_results["genetics"]
            prompt += f"- GENOMIC ANALYSIS: SNP driver '{g.get('primary_driver')}'. AD Similarity: {g.get('similarity_pct', 0):.1f}%\n"
        if "mri" in xai_results:
            m = xai_results["mri"]
            prompt += f"- NEUROIMAGING ANALYSIS: '{m.get('diff_label')}'. AD Probability: {m.get('sim_ad_pct', 0):.1f}%, Healthy Probability: {m.get('sim_cn_pct', 0):.1f}%\n"
            
        prompt += "\n### SYSTEM INSTRUCTIONS\n"
        prompt += "Act as a Senior Neuro-Diagnostic Consultant. Synthesis the data into a high-fidelity clinical insight.\n"
        prompt += "1. Structure the response with clear headers: '### Clinical Impression' and '### Modality Synthesis'.\n"
        prompt += "2. In 'Clinical Impression', explain the global significance of the classification ({final_label_text}) and the reliability indicated by the {display_confidence:.1f}% confidence.\n"
        prompt += "3. In 'Modality Synthesis', deeply integrate the XAI drivers. Don't just list them; explain how the specific feature (e.g., '{a.get('primary_driver') if 'audio' in xai_results else ''}') specifically pushed the model towards this diagnosis.\n"
        prompt += "4. Use professional, analytical language (e.g., 'pathological divergence', 'phenotypic manifestation', 'biomarker alignment').\n"
        prompt += "5. DO NOT provide medical advice. Format using clean Markdown with bolding for key metrics."
        
        response = client.chat.completions.create(
            model="meta-llama/llama-4-scout-17b-16e-instruct",
            messages=[
                {"role": "system", "content": "You are a senior-level clinical diagnostic synthesizer."},
                {"role": "user", "content": prompt}
            ],
            temperature=0.25,
            max_tokens=500
        )
        return response.choices[0].message.content
    except Exception as e:
        logging.getLogger(__name__).error(f"Groq API error: {e}")
        return f"*Error generating AI insight: {e}*"

# ===========================================================================

@app.post(
    "/api/v1/inference/alzheimers",
    response_model=AlzheimersResponse,
    summary="Multimodal Alzheimer's Classification",
    tags=["Alzheimer's Classification"],
)
async def alzheimers_classify(
    mri_image:    Optional[UploadFile] = File(None,  description="MRI scan (PNG/JPG/TIFF)"),
    audio_file:   Optional[UploadFile] = File(None,  description="Speech audio (.wav)"),
    genetics_csv: Optional[UploadFile] = File(None,  description="Genetic SNP data (.csv)"),
    patient_id:   Optional[str] = Form(None, description="Patient ID to link files to"),
):
    """
    Accepts any combination of MRI image, speech audio, and genetics CSV.
    At least one modality must be provided.
    Returns a binary Alzheimer's vs. Control prediction with per-modality probabilities.
    """
    if not any([mri_image, audio_file, genetics_csv]):
        raise HTTPException(422, "Provide at least one modality: mri_image, audio_file, or genetics_csv.")

    base_probs:  dict = {}
    meta_probs:  dict = {}
    errors:      dict = {}
    saved_files: dict = {}
    xai_results: dict = {}

    # ---- GENETICS ----
    if genetics_csv is not None:
        if "gen_rf" not in _models or "gen_features" not in _models:
            errors["genetics"] = "Genetics model not loaded."
        else:
            try:
                saved_path = await save_clinical_file(genetics_csv, patient_id)
                saved_files["genetics"] = saved_path
                
                csv_bytes = await genetics_csv.read()
                g = _predict_genetics_prob(csv_bytes)
                base_probs["genetics"] = g
                fv = _build_meta_vector(g, "Genetics")
                meta_probs["genetics"] = round(_meta_predict(fv), 4)
                xai_results["genetics"] = _xai_genetics(csv_bytes)
            except Exception as e:
                log.error(f"Genetics inference error: {e}")
                errors["genetics"] = str(e)

    # ---- AUDIO ----
    if audio_file is not None:
        required = ["audio_rf", "audio_scaler", "audio_idx"]
        if any(k not in _models for k in required):
            errors["audio"] = "Audio model(s) not loaded."
        else:
            try:
                saved_path = await save_clinical_file(audio_file, patient_id)
                saved_files["audio"] = saved_path
                
                audio_bytes = await audio_file.read()
                a = _predict_audio_prob(audio_bytes, audio_file.filename or "audio.wav")
                base_probs["audio"] = a
                fv = _build_meta_vector(a, "Audio")
                meta_probs["audio"] = round(_meta_predict(fv), 4)
                xai_results["audio"] = _xai_audio(audio_bytes, audio_file.filename or "audio.wav")
            except Exception as e:
                log.error(f"Audio inference error: {e}")
                errors["audio"] = str(e)

    # ---- MRI ----
    if mri_image is not None:
        if "mri_model" not in _models:
            errors["mri"] = "MRI model not loaded."
        else:
            try:
                saved_path = await save_clinical_file(mri_image, patient_id)
                saved_files["mri"] = saved_path
                
                img_bytes = await mri_image.read()
                m = _predict_mri_prob(img_bytes)
                base_probs["mri"] = m
                fv = _build_meta_vector(m, "MRI")
                meta_probs["mri"] = round(_meta_predict(fv), 4)
                xai_results["mri"] = _xai_mri(img_bytes)
            except Exception as e:
                log.error(f"MRI inference error: {e}")
                errors["mri"] = str(e)

    # ---- Check at least one modality succeeded ----
    if "meta_model" not in _models:
        raise HTTPException(503, "Meta-learner model is not loaded.")

    valid_meta = [v for k, v in meta_probs.items()]
    if not valid_meta:
        detail = "All modality inferences failed. Errors: " + str(errors)
        raise HTTPException(422, detail)

    # ---- Aggregate (simple mean across available modalities) ----
    final_prob  = float(np.mean(valid_meta))
    final_label = 1 if final_prob >= 0.5 else 0
    label_text  = "Alzheimer's Detected" if final_label == 1 else "Control (No Alzheimer's)"

    if errors:
        log.warning(f"Some modalities failed: {errors}")

    ai_narrative = _generate_ai_insight(label_text, round(final_prob * 100, 2), xai_results)

    return AlzheimersResponse(
        final_label                    = final_label,
        final_label_text               = label_text,
        final_aggregated_probability   = round(final_prob, 4),
        confidence_pct                 = round(final_prob * 100, 2),
        per_modality_base_probs        = base_probs,
        per_modality_meta_prob         = meta_probs,
        saved_files                    = saved_files,
        xai                            = xai_results,
        ai_narrative                   = ai_narrative,
    )


# ===========================================================================
# GENETICS FEATURES ENDPOINT — used by frontend for CSV validation
# ===========================================================================

@app.get("/api/v1/genetics/features", tags=["Utility"])
async def genetics_features():
    """Returns the exact column names (in order) that the genetics CSV must contain."""
    if "gen_features" not in _models:
        raise HTTPException(503, "Genetics model not loaded.")
    return {
        "features": list(_models["gen_features"]),
        "snp_columns": [f for f in _models["gen_features"] if str(f).startswith("rs")],
        "other_columns": [f for f in _models["gen_features"] if not str(f).startswith("rs")],
        "total_columns": len(_models["gen_features"]),
        "note": "SNP columns must be encoded as 0 (Hom-Ref), 1 (Heterozygous), or 2 (Hom-Alt). AGE is a numeric value. APOE4 is 0 or 1."
    }


# ===========================================================================
# HEALTH CHECK
# ===========================================================================

@app.get("/api/v1/health", tags=["Utility"])
async def health_check():
    """Returns which models are loaded and ready."""
    model_status = {
        "genotype_rf":   "genotype_rf"   in _models,
        "gen_rf":        "gen_rf"         in _models,
        "gen_features":  "gen_features"   in _models,
        "audio_rf":      "audio_rf"       in _models,
        "audio_scaler":  "audio_scaler"   in _models,
        "audio_idx":     "audio_idx"      in _models,
        "mri_model":     "mri_model"      in _models,
        "meta_model":    "meta_model"     in _models,
    }
    all_ok = all(model_status.values())
    return {
        "status": "healthy" if all_ok else "degraded",
        "models": model_status,
    }


# ===========================================================================
# XAI HELPER FUNCTIONS
# ===========================================================================

def _fig_to_b64(fig: plt.Figure) -> str:
    """Serialize a Matplotlib figure to a base64-encoded PNG string and close it."""
    buf = io.BytesIO()
    fig.savefig(buf, format='png', dpi=100, bbox_inches='tight', facecolor=fig.get_facecolor())
    buf.seek(0)
    encoded = base64.b64encode(buf.read()).decode('utf-8')
    plt.close(fig)
    return encoded


def _to_native(obj):
    """Recursively convert numpy scalars/arrays to native Python types for JSON serialization."""
    import numpy as _np
    if isinstance(obj, dict):
        return {k: _to_native(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return type(obj)(_to_native(v) for v in obj)
    if isinstance(obj, _np.integer):
        return int(obj)
    if isinstance(obj, _np.floating):
        return float(obj)
    if isinstance(obj, _np.bool_):
        return bool(obj)
    if isinstance(obj, _np.ndarray):
        return obj.tolist()
    return obj


def _get_plot_style(theme: str) -> dict:
    if theme == "light":
        return {
            "bg": "#ffffff",
            "text": "#111827",
            "text_muted": "#4b5563",
            "border": "#e5e7eb",
            "legend_bg": "#f3f4f6",
            "bar_baseline": "#cbd5e1"
        }
    return {
        "bg": "#0f172a",
        "text": "white",
        "text_muted": "#94a3b8",
        "border": "#1e293b",
        "legend_bg": "#1e293b",
        "bar_baseline": "#475569"
    }


OPENSMILE_CLINICAL_MAP = {
    "F0semitoneFrom27.5Hz_sma3nz_amean": "Mean Pitch",
    "F0semitoneFrom27.5Hz_sma3nz_percentile20.0": "Lower Pitch Range",
    "F0semitoneFrom27.5Hz_sma3nz_percentile50.0": "Median Pitch",
    "F0semitoneFrom27.5Hz_sma3nz_percentile80.0": "Upper Pitch Range",
    "HNRdBACF_sma3nz_amean": "Vocal Clarity (HNR)",
    "jitterLocal_sma3nz_amean": "Vocal Micro-Tremor (Jitter)",
    "jitterLocal_sma3nz_stddevNorm": "Irregular Tremor (Jitter Var)",
    "shimmerLocaldB_sma3nz_amean": "Loudness Instability (Shimmer)",
    "shimmerLocaldB_sma3nz_stddevNorm": "Irregular Loudness (Shimmer Var)",
    "logRelF0-H1-A3_sma3nz_amean": "Vocal Breathiness",
    "F1bandwidth_sma3nz_amean": "Vowel Openness (F1 Bandwidth)",
    "F2bandwidth_sma3nz_amean": "Tongue Position (F2 Bandwidth)",
    "F3bandwidth_sma3nz_amean": "High-Freq Articulation (F3 Bandwidth)",
    "F3bandwidth_sma3nz_stddevNorm": "Articulation Var (F3 Bandwidth Var)",
    "F3frequency_sma3nz_stddevNorm": "Vocal Tract Instability (F3 Freq Var)",
    "mfcc1_sma3_amean": "Overall Vocal Timbre (MFCC 1)",
    "mfcc1V_sma3nz_amean": "Voiced Vocal Timbre (MFCC 1V)",
    "mfcc4V_sma3nz_amean": "Vocal Tract Shape (MFCC 4V)",
    "equivalentSoundLevel_dBp": "Overall Speaking Loudness",
    "loudness_sma3_percentile20.0": "Softest Speech Segments",
    "loudness_sma3_percentile80.0": "Loudest Speech Segments",
    "loudness_sma3_meanFallingSlope": "Trailing Off Rate",
    "loudness_sma3_stddevFallingSlope": "Inconsistent Trailing Off",
    "StddevUnvoicedSegmentLength": "Pause/Silence Variability",
    "slopeUV0-500_sma3nz_amean": "Low-Freq Breathiness",
    "slopeV500-1500_sma3nz_amean": "Vocal Harshness",
    "spectralFluxV_sma3nz_stddevNorm": "Acoustic Abruptness",
    "hammarbergIndexUV_sma3nz_amean": "High-Frequency Noise"
}


def _xai_audio(audio_bytes: bytes, filename: str) -> dict:
    """SHAP Acoustic Divergence Profile. Returns base64 chart + metadata."""
    try:
        required = ["audio_rf", "audio_scaler", "audio_idx", "audio_baseline_shap"]
        if any(k not in _models for k in required):
            log.warning("Audio XAI skipped — missing model or baseline.")
            return {}

        rf = _models["audio_rf"]
        scaler = _models["audio_scaler"]
        sel_idx = _models["audio_idx"]
        baseline = _models["audio_baseline_shap"]

        feat_df = _extract_audio_features(audio_bytes, filename)
        if feat_df is None or feat_df.shape[0] == 0:
            return {}

        all_names = np.array(_smile.feature_names)
        selected_names = all_names[sel_idx]
        X = feat_df.iloc[:, sel_idx]
        X_scaled = scaler.transform(X)
        num_features = len(sel_idx)

        explainer = shap.TreeExplainer(rf)
        raw = explainer.shap_values(X_scaled)

        # Clamp to AD class, average segments → 1D
        if isinstance(raw, list):
            ad_segs = raw[1]
        elif len(raw.shape) == 3:
            ad_segs = raw[:, :, 1]
        else:
            ad_segs = raw
        p_shap = np.mean(ad_segs, axis=0).flatten()

        # Clamp baseline → 1D
        if len(baseline.shape) == 2:
            b_shap = baseline[:, 1] if baseline.shape[1] == 2 else (baseline[1, :] if baseline.shape[0] == 2 else baseline.flatten()[:num_features])
        else:
            b_shap = baseline.flatten()[:num_features]

        if len(p_shap) != num_features or len(b_shap) != num_features:
            log.error(f"Audio XAI dimension mismatch: expected {num_features}, got patient={len(p_shap)}, baseline={len(b_shap)}")
            return {}

        similarity = float(np.corrcoef(p_shap + 1e-7, b_shap + 1e-7)[0, 1])
        top_idx = np.argsort(np.abs(p_shap))[-5:]
        top_p = p_shap[top_idx]; top_b = b_shap[top_idx]
        raw_names = selected_names[top_idx].tolist()
        top_names = [OPENSMILE_CLINICAL_MAP.get(name, name) for name in raw_names]

        probs = rf.predict_proba(X_scaled).mean(axis=0)
        alz = float(probs[1]); ctrl = float(probs[0])
        diagnosis = "Alzheimer's Detected" if alz > 0.5 else "Healthy Control"

        def _render(t_theme: str):
            style = _get_plot_style(t_theme)
            fig, ax = plt.subplots(figsize=(10, 5))
            fig.patch.set_facecolor(style['bg']); ax.set_facecolor(style['bg'])
            ax.barh(top_names, top_b, color=style['bar_baseline'], label='Avg AD Patient (Baseline)', alpha=0.7)
            ax.barh(top_names, top_p, color=['#ef4444' if v > 0 else '#3b82f6' for v in top_p],
                    label='Patient-Specific Risk', alpha=0.85, height=0.5)
            ax.set_title(f"Acoustic Divergence Profile\n{diagnosis} ({max(ctrl, alz)*100:.1f}%) | AD Match: {similarity*100:.1f}%",
                         color=style['text'], fontsize=11)
            ax.set_xlabel("SHAP Value (Impact on Disease Probability)", color=style['text_muted'])
            ax.tick_params(colors=style['text_muted'])
            for sp in ax.spines.values(): sp.set_edgecolor(style['border'])
            ax.legend(facecolor=style['legend_bg'], labelcolor=style['text'], fontsize=9)
            plt.tight_layout()
            return _fig_to_b64(fig)

        return _to_native({
            "chart_b64_light": _render("light"),
            "chart_b64_dark": _render("dark"),
            "similarity_pct": round(similarity * 100, 1),
            "primary_driver": str(top_names[-1]),
            "primary_driver_shap": round(float(top_p[-1]), 4),
        })
    except Exception as e:
        log.error(f"Audio XAI failed: {e}")
        return {}


def _xai_genetics(csv_bytes: bytes) -> dict:
    """SHAP Genomic Divergence Profile. Returns base64 chart + metadata."""
    try:
        required = ["gen_rf", "gen_features", "gen_baseline_shap"]
        if any(k not in _models for k in required):
            log.warning("Genetics XAI skipped — missing model or baseline.")
            return {}

        rf = _models["gen_rf"]
        features = list(_models["gen_features"])
        baseline = _models["gen_baseline_shap"]
        num_features = len(features)

        try:
            df = pd.read_csv(io.BytesIO(csv_bytes), encoding="utf-8")
        except UnicodeDecodeError:
            df = pd.read_csv(io.BytesIO(csv_bytes), encoding="latin-1")

        if df.shape[0] == 0 or any(c not in df.columns for c in features):
            return {}

        X = df[features]
        prob = float(rf.predict_proba(X)[:, 1][0])
        diagnosis = "Alzheimer's Detected" if prob >= 0.5 else "Healthy Control"

        explainer = shap.TreeExplainer(rf)
        raw = explainer.shap_values(X.iloc[[0]])

        if isinstance(raw, list):
            p_shap = np.array(raw[1][0]).flatten()
        elif len(raw.shape) == 3:
            p_shap = raw[0, :, 1].flatten()
        else:
            p_shap = raw[0].flatten()

        if len(baseline.shape) == 2:
            b_shap = baseline[:, 1] if baseline.shape[1] == 2 else (baseline[1, :] if baseline.shape[0] == 2 else baseline.flatten()[:num_features])
        else:
            b_shap = baseline.flatten()[:num_features]

        if len(p_shap) != num_features or len(b_shap) != num_features:
            log.error(f"Genetics XAI dimension mismatch: expected {num_features}, got patient={len(p_shap)}, baseline={len(b_shap)}")
            return {}

        similarity = float(np.corrcoef(p_shap + 1e-7, b_shap + 1e-7)[0, 1])
        top_idx = np.argsort(np.abs(p_shap))[-5:]
        top_p = p_shap[top_idx]; top_b = b_shap[top_idx]
        top_names = np.array(features)[top_idx].tolist()

        def _render(t_theme: str):
            style = _get_plot_style(t_theme)
            fig, ax = plt.subplots(figsize=(10, 5))
            fig.patch.set_facecolor(style['bg']); ax.set_facecolor(style['bg'])
            ax.barh(top_names, top_b, color=style['bar_baseline'], label='Avg AD Patient (Baseline)', alpha=0.7)
            ax.barh(top_names, top_p, color=['#ef4444' if v > 0 else '#3b82f6' for v in top_p],
                    label='Patient-Specific Risk', alpha=0.85, height=0.5)
            ax.set_title(f"Genomic Divergence Profile\n{diagnosis} ({prob*100:.1f}%) | AD Match: {similarity*100:.1f}%",
                         color=style['text'], fontsize=11)
            ax.set_xlabel("SHAP Value (Impact on Disease Probability)", color=style['text_muted'])
            ax.tick_params(colors=style['text_muted'])
            for sp in ax.spines.values(): sp.set_edgecolor(style['border'])
            ax.legend(facecolor=style['legend_bg'], labelcolor=style['text'], fontsize=9)
            plt.tight_layout()
            return _fig_to_b64(fig)

        return _to_native({
            "chart_b64_light": _render("light"),
            "chart_b64_dark": _render("dark"),
            "similarity_pct": round(similarity * 100, 1),
            "primary_driver": str(top_names[-1]),
            "primary_driver_shap": round(float(top_p[-1]), 4),
        })
    except Exception as e:
        log.error(f"Genetics XAI failed: {e}")
        return {}


def _xai_mri(img_bytes: bytes) -> dict:
    """GradCAM Differential XAI for MRI. Returns base64 comparison chart + similarity scores."""
    try:
        required = ["mri_model", "mri_baseline_ad", "mri_baseline_cn"]
        if any(k not in _models for k in required):
            log.warning("MRI XAI skipped — missing model or baselines.")
            return {}

        mri_model = _models["mri_model"]
        baseline_ad = _models["mri_baseline_ad"]
        baseline_cn = _models["mri_baseline_cn"]
        TARGET_LAYER = 7

        arr = np.frombuffer(img_bytes, np.uint8)
        raw = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if raw is None:
            return {}
        img_rgb = cv2.cvtColor(raw, cv2.COLOR_BGR2RGB)
        user_img = cv2.resize(img_rgb, (MRI_IMG_SIZE, MRI_IMG_SIZE)).astype("float32") / 255.0
        user_input = np.expand_dims(user_img, axis=0)

        # Strip softmax, predict, restore
        orig_act = mri_model.layers[-1].activation
        mri_model.layers[-1].activation = None
        try:
            raw_pred = mri_model.predict(user_input, verbose=0)
        finally:
            mri_model.layers[-1].activation = orig_act

        prediction = tf.nn.softmax(raw_pred).numpy()[0]
        p_mild, p_mod, p_non, p_vm = prediction[0], prediction[1], prediction[2], prediction[3]
        prob_ad = p_mild + p_mod + p_vm
        is_alz = prob_ad > p_non
        diagnosis = "Alzheimer's Detected" if is_alz else "Healthy Control"
        confidence = max(prob_ad, p_non) * 100

        # GradCAM
        def _gradcam(img_array):
            with tf.GradientTape() as tape:
                x = img_array
                for layer in mri_model.layers[:TARGET_LAYER + 1]:
                    x = layer(x, training=False)
                conv_out = x
                tape.watch(conv_out)
                for layer in mri_model.layers[TARGET_LAYER + 1:]:
                    x = layer(x, training=False)
                pred_idx = tf.argmax(x[0])
                cls = x[:, pred_idx]
            grads = tape.gradient(cls, conv_out)
            axes = list(range(len(grads.shape) - 1))
            pooled = tf.reduce_mean(grads, axis=axes)
            heatmap = conv_out[0] @ pooled[..., tf.newaxis]
            heatmap = tf.squeeze(tf.maximum(heatmap, 0))
            mx = tf.math.reduce_max(heatmap)
            return np.zeros(heatmap.shape) if mx == 0 else (heatmap / mx).numpy()

        user_heatmap = _gradcam(user_input)

        sim_ad = float(np.corrcoef(user_heatmap.flatten() + 1e-7, baseline_ad.flatten() + 1e-7)[0, 1])
        sim_cn = float(np.corrcoef(user_heatmap.flatten() + 1e-7, baseline_cn.flatten() + 1e-7)[0, 1])
        if np.isnan(sim_ad): sim_ad = 0.0
        if np.isnan(sim_cn): sim_cn = 0.0

        diff_heatmap = np.abs(user_heatmap - (baseline_cn if is_alz else baseline_ad))
        diff_label = "Pathology Map (Deviation from Healthy)" if is_alz else "Health Map (Deviation from AD)"

        def _overlay(img, heatmap, alpha=0.5, threshold=0.5):
            focused = np.where(heatmap >= threshold, heatmap, 0)
            uint8_h = np.uint8(255 * focused)
            jet = cm.get_cmap("jet")
            jet_rgb = jet(np.arange(256))[:, :3]
            colored = jet_rgb[uint8_h]
            pil_heat = tf.keras.preprocessing.image.array_to_img(colored)
            pil_heat = pil_heat.resize((img.shape[1], img.shape[0]))
            heat_arr = tf.keras.preprocessing.image.img_to_array(pil_heat)
            mask = cv2.resize((focused > 0).astype(np.float32), (img.shape[1], img.shape[0]))[..., np.newaxis]
            out = (heat_arr * alpha * mask) + (img * 255 * (1 - alpha * mask))
            return tf.keras.preprocessing.image.array_to_img(out)

        overlay_diff = _overlay(user_img, diff_heatmap)

        def _render(t_theme: str):
            style = _get_plot_style(t_theme)
            fig, axes = plt.subplots(1, 2, figsize=(12, 5))
            fig.patch.set_facecolor(style['bg'])
            axes[0].imshow(user_img); axes[0].axis('off')
            axes[0].set_title(f"Original Scan\n{diagnosis} ({confidence:.1f}%)", color=style['text'], fontsize=11)
            axes[1].imshow(overlay_diff); axes[1].axis('off')
            axes[1].set_title(diff_label, color=style['text'], fontsize=11)
            sm = cm.ScalarMappable(cmap='jet', norm=plt.Normalize(0, 1))
            sm.set_array([])
            cbar = fig.colorbar(sm, ax=axes[1], fraction=0.046, pad=0.04)
            cbar.set_label('Pathology Intensity', rotation=270, labelpad=15, color=style['text_muted'])
            plt.setp(cbar.ax.yaxis.get_ticklabels(), color=style['text_muted'])
            plt.tight_layout()
            return _fig_to_b64(fig)

        return _to_native({
            "chart_b64_light": _render("light"),
            "chart_b64_dark": _render("dark"),
            "sim_ad_pct": round(sim_ad * 100, 1),
            "sim_cn_pct": round(sim_cn * 100, 1),
            "diff_label": diff_label,
            "diagnosis": diagnosis,
            "confidence_pct": round(float(confidence), 1),
        })
    except Exception as e:
        log.error(f"MRI XAI failed: {e}")
        return {}


# ===========================================================================
# DATABASE API ROUTES
# ===========================================================================

from sqlalchemy.orm import Session   # already imported transitively but be explicit

# ── Auth ─────────────────────────────────────────────────────────────────────

EMAIL_USER = os.getenv("EMAIL_USER")
EMAIL_PASS = os.getenv("EMAIL_PASS")

def send_otp_email(to_email: str, otp: str):
    if not EMAIL_USER or not EMAIL_PASS:
        log.warning("Email credentials not configured. OTP not sent.")
        return
    msg = EmailMessage()
    msg.set_content(f"Your NeuroSense verification code is: {otp}\n\nThis code will expire in 2 minutes.")
    msg['Subject'] = 'NeuroSense Account Verification'
    msg['From'] = EMAIL_USER
    msg['To'] = to_email

    try:
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(EMAIL_USER, EMAIL_PASS)
        server.send_message(msg)
        server.quit()
        log.info(f"OTP email sent to {to_email}")
    except Exception as e:
        log.error(f"Failed to send OTP email: {e}")

def generate_and_send_otp(doc, db: Session):
    otp = str(random.randint(100000, 999999))
    doc.otp_code = otp
    doc.otp_expires_at = datetime.utcnow() + timedelta(minutes=2)
    db.commit()
    send_otp_email(doc.email, otp)


@app.post("/api/v1/auth/register", tags=["Auth"], response_model=DoctorOut, status_code=201)
async def register_doctor(data: DoctorCreate, db: Session = Depends(get_db)):
    """Register a new doctor / clinician account."""
    try:
        doc = create_doctor(db, data)
        generate_and_send_otp(doc, db)
        return doc
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))


@app.post("/api/v1/auth/login", tags=["Auth"])
async def login_doctor(data: DoctorLogin, db: Session = Depends(get_db)):
    """Authenticate a doctor. Returns doctor profile on success."""
    doc = authenticate_doctor(db, data.email, data.password)
    if not doc:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
        
    if hasattr(doc, 'is_verified') and not doc.is_verified:
        # If not verified, send a new OTP automatically just in case
        generate_and_send_otp(doc, db)
        raise HTTPException(status_code=403, detail={"msg": "Account not verified.", "unverified": True})
        
    return {
        "id":             doc.id,
        "name":           doc.name,
        "email":          doc.email,
        "specialization": doc.specialization,
        "role":           doc.role,
        "created_at":     doc.created_at.isoformat() + "Z",
        "profile_photo_path": getattr(doc, "profile_photo_path", None),
    }

class VerifyOTP(BaseModel):
    email: str
    otp: str

@app.post("/api/v1/auth/verify-otp", tags=["Auth"])
async def verify_otp(data: VerifyOTP, db: Session = Depends(get_db)):
    from database import DoctorDB
    doc = db.query(DoctorDB).filter(DoctorDB.email == data.email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    if doc.is_verified:
        return {"msg": "Already verified"}
        
    if doc.otp_code != data.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if doc.otp_expires_at and datetime.utcnow() > doc.otp_expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")
        
    doc.is_verified = True
    doc.otp_code = None
    doc.otp_expires_at = None
    db.commit()
    
    return {
        "id":             doc.id,
        "name":           doc.name,
        "email":          doc.email,
        "specialization": doc.specialization,
        "role":           doc.role,
        "created_at":     doc.created_at.isoformat() + "Z",
        "profile_photo_path": getattr(doc, "profile_photo_path", None),
    }

class ResendOTP(BaseModel):
    email: str

@app.post("/api/v1/auth/resend-otp", tags=["Auth"])
async def resend_otp(data: ResendOTP, db: Session = Depends(get_db)):
    from database import DoctorDB
    doc = db.query(DoctorDB).filter(DoctorDB.email == data.email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    if doc.is_verified:
        raise HTTPException(status_code=400, detail="Already verified")
        
    generate_and_send_otp(doc, db)
    return {"msg": "OTP sent successfully"}

class PasswordUpdate(BaseModel):
    new_password: str

@app.post("/api/v1/auth/forgot-password", tags=["Auth"])
async def forgot_password(email: str, db: Session = Depends(get_db)):
    from database import DoctorDB
    doc = db.query(DoctorDB).filter(DoctorDB.email == email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    generate_and_send_otp(doc, db)
    return {"msg": "Password reset OTP sent to your email."}

class ResetPassword(BaseModel):
    email: str
    otp: str
    new_password: str

@app.post("/api/v1/auth/reset-password", tags=["Auth"])
async def reset_password(data: ResetPassword, db: Session = Depends(get_db)):
    from database import DoctorDB, hash_password
    doc = db.query(DoctorDB).filter(DoctorDB.email == data.email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    if not doc.otp_code or doc.otp_code != data.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if doc.otp_expires_at and datetime.utcnow() > doc.otp_expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")
        
    doc.password_hash = hash_password(data.new_password)
    doc.otp_code = None
    doc.otp_expires_at = None
    db.commit()
    
    return {"msg": "Password reset successfully."}

@app.patch("/api/v1/auth/doctors/{doctor_id}/password", tags=["Auth"])
async def update_password(doctor_id: str, data: PasswordUpdate, db: Session = Depends(get_db)):
    """Update a doctor's password."""
    success = update_doctor_password(db, doctor_id, data.new_password)
    if not success:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return {"status": "success", "message": "Password updated successfully"}

class ProfileUpdate(BaseModel):
    name: str
    specialization: str

@app.patch("/api/v1/auth/doctors/{doctor_id}/profile", tags=["Auth"])
async def update_profile(doctor_id: str, data: ProfileUpdate, db: Session = Depends(get_db)):
    """Update a doctor's name and specialization."""
    doc = update_doctor_profile(db, doctor_id, data.name, data.specialization)
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return DoctorOut.model_validate(doc)

@app.post("/api/v1/auth/request-delete", tags=["Auth"])
async def request_account_deletion(email: str, db: Session = Depends(get_db)):
    from database import DoctorDB
    doc = db.query(DoctorDB).filter(DoctorDB.email == email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    generate_and_send_otp(doc, db)
    return {"msg": "Deletion OTP sent to your email."}

@app.delete("/api/v1/auth/confirm-delete", tags=["Auth"])
async def confirm_account_deletion(data: VerifyOTP, db: Session = Depends(get_db)):
    from database import DoctorDB
    doc = db.query(DoctorDB).filter(DoctorDB.email == data.email.lower()).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    
    if not doc.otp_code or doc.otp_code != data.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")
        
    if doc.otp_expires_at and datetime.utcnow() > doc.otp_expires_at:
        raise HTTPException(status_code=400, detail="OTP expired")
        
    # --- S3 File Cleanup ---
    if getattr(doc, 'profile_photo_path', None):
        delete_s3_object(doc.profile_photo_path)

    success = delete_doctor(db, doc.id)
    if not success:
         raise HTTPException(status_code=500, detail="Failed to delete account.")
         
    return {"msg": "Account deleted successfully."}

@app.post("/api/v1/auth/doctors/{doctor_id}/photo", tags=["Auth"])
async def upload_doctor_photo(
    doctor_id: str, 
    file: UploadFile = File(...), 
    db: Session = Depends(get_db)
):
    # Generate unique S3 key
    ext = os.path.splitext(file.filename)[1] or ".png"
    import uuid
    file_key = f"avatars/doc_{doctor_id}_{uuid.uuid4().hex[:8]}{ext}"
    
    try:
        content = await file.read()
        s3_client.put_object(
            Bucket=S3_BUCKET,
            Key=file_key,
            Body=content,
            ContentType=file.content_type
        )
        
        doc = update_doctor_photo(db, doctor_id, file_key)
        if not doc:
            raise HTTPException(404, "Doctor not found")
            
        return DoctorOut.model_validate(doc)
    except Exception as e:
        log.error(f"Error saving doctor photo to S3: {e}")
        raise HTTPException(500, "Failed to save profile photo to S3")


# ---------------------------------------------------------------------------
# Google OAuth 2.0 Integration
# ---------------------------------------------------------------------------
GOOGLE_CLIENT_ID     = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")

# These two are now read from .env — change them there to switch environments:
#   Local dev  → GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
#   Production → GOOGLE_REDIRECT_URI=https://<your-domain-or-ec2-host>/api/v1/auth/google/callback
GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "http://localhost:8000/api/v1/auth/google/callback"   # safe local fallback
)

# Where the backend redirects the browser after OAuth completes.
#   Local dev  → FRONTEND_URL=http://localhost:5173
#   Production → FRONTEND_URL=https://<your-domain-or-ec2-host>
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")   # safe local fallback

@app.get("/api/v1/auth/google/login", tags=["Auth"])
async def google_login():
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(500, "Google OAuth is not configured")
        
    auth_url = (
        "https://accounts.google.com/o/oauth2/v2/auth?"
        f"client_id={GOOGLE_CLIENT_ID}&"
        f"redirect_uri={urllib.parse.quote(GOOGLE_REDIRECT_URI)}&"
        "response_type=code&"
        "scope=openid%20email%20profile"
    )
    return RedirectResponse(auth_url)

@app.get("/api/v1/auth/google/callback", tags=["Auth"])
async def google_callback(code: str = None, db: Session = Depends(get_db)):
    if not code:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=no_code")
        
    token_url = "https://oauth2.googleapis.com/token"
    data = urllib.parse.urlencode({
        "code": code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "grant_type": "authorization_code",
    }).encode("utf-8")
    
    req = urllib.request.Request(token_url, data=data, method="POST")
    try:
        with urllib.request.urlopen(req) as resp:
            token_info = json.loads(resp.read().decode())
    except Exception as e:
        log.error(f"Error fetching Google token: {e}")
        return RedirectResponse(f"{FRONTEND_URL}/login?error=oauth_failed")
        
    access_token = token_info.get("access_token")
    if not access_token:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=oauth_failed")
    
    userinfo_url = "https://www.googleapis.com/oauth2/v1/userinfo"
    req_info = urllib.request.Request(userinfo_url)
    req_info.add_header("Authorization", f"Bearer {access_token}")
    try:
        with urllib.request.urlopen(req_info) as resp_info:
            user_info = json.loads(resp_info.read().decode())
    except Exception as e:
        log.error(f"Error fetching Google userinfo: {e}")
        return RedirectResponse(f"{FRONTEND_URL}/login?error=oauth_failed")
        
    email = user_info.get("email")
    name = user_info.get("name")
    
    if not email:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=no_email")
    
    # Check if doctor exists in DB
    from database import DoctorDB, _new_id, hash_password
    doc = db.query(DoctorDB).filter(DoctorDB.email == email).first()
    
    if not doc:
        # Create a new doctor with a random secure password
        import secrets
        doc = DoctorDB(
            id=_new_id("DR"),
            name=name or email.split('@')[0],
            email=email,
            password_hash=hash_password(secrets.token_urlsafe(16)),
            specialization="Neurology",
            role="doctor"
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        
    # We need to send this data back to the frontend
    doc_out = {
        "id": doc.id,
        "name": doc.name,
        "email": doc.email,
        "specialization": doc.specialization,
        "role": doc.role,
        "created_at": doc.created_at.isoformat() + "Z",
        "profile_photo_path": getattr(doc, "profile_photo_path", None),
    }
    
    # Convert to JSON and URL-encode
    json_str = json.dumps(doc_out)
    encoded_data = urllib.parse.quote(json_str)
    
    log.info(f"Google OAuth Success - Redirecting for: {email}")
    
    return RedirectResponse(
        url=f"{FRONTEND_URL}/oauth-callback?data={encoded_data}",
        status_code=302
    )


@app.get("/api/v1/auth/doctors", tags=["Auth"])
async def get_all_doctors(db: Session = Depends(get_db)):
    """List all registered doctors (admin view)."""
    docs = list_doctors(db)
    return [
        {"id": d.id, "name": d.name, "email": d.email,
         "specialization": d.specialization, "role": d.role,
         "created_at": d.created_at.isoformat() + "Z"}
        for d in docs
    ]


# ── Patients ─────────────────────────────────────────────────────────────────

@app.post("/api/v1/db/patients", tags=["Patients"], status_code=201)
async def add_patient(data: PatientCreate, db: Session = Depends(get_db)):
    """Create a new patient record."""
    p = create_patient(db, data)
    return {
        "id":            p.id,
        "name":          p.name,
        "age":           p.age,
        "gender":        p.gender,
        "dob":           p.dob,
        "contact":       p.contact,
        "email":         p.email,
        "registered_at": p.registered_at.isoformat() + "Z",
        "doctor_id":     p.doctor_id,
    }


@app.get("/api/v1/db/patients", tags=["Patients"])
async def get_patients(doctor_id: Optional[str] = None, db: Session = Depends(get_db)):
    """List patients, optionally filtered by doctor_id."""
    patients = list_patients(db, doctor_id=doctor_id)
    return [
        {
            "id":            p.id,
            "name":          p.name,
            "age":           p.age,
            "gender":        p.gender,
            "dob":           p.dob,
            "contact":       p.contact,
            "email":         p.email,
            "registered_at": p.registered_at.isoformat() + "Z",
            "doctor_id":     p.doctor_id,
        }
        for p in patients
    ]


@app.get("/api/v1/db/patients/{patient_id}", tags=["Patients"])
async def get_patient_by_id(patient_id: str, db: Session = Depends(get_db)):
    p = get_patient(db, patient_id)
    if not p:
        raise HTTPException(404, "Patient not found.")
    return {
        "id":            p.id,
        "name":          p.name,
        "age":           p.age,
        "gender":        p.gender,
        "dob":           p.dob,
        "contact":       p.contact,
        "email":         p.email,
        "registered_at": p.registered_at.isoformat() + "Z",
        "doctor_id":     p.doctor_id,
    }


@app.delete("/api/v1/db/patients/{patient_id}", tags=["Patients"])
async def remove_patient(patient_id: str, db: Session = Depends(get_db)):
    # --- S3 File Cleanup ---
    delete_s3_prefix(f"patients/{patient_id}/")

    success = delete_patient(db, patient_id)
    if not success:
        raise HTTPException(404, "Patient not found.")
    return {"detail": f"Patient {patient_id} deleted."}


# ── Results ───────────────────────────────────────────────────────────────────

@app.post("/api/v1/db/results", tags=["Results"], status_code=201)
async def create_result(data: ResultCreate, db: Session = Depends(get_db)):
    """Persist a completed inference result."""
    r = save_result(db, data)
    return _to_result_out(r)


@app.get("/api/v1/db/results", tags=["Results"])
async def fetch_results(
    patient_id: Optional[str] = None,
    doctor_id:  Optional[str] = None,
    limit:      int            = 100,
    db: Session = Depends(get_db),
):
    """List all analysis results, optionally filtered."""
    results = list_results(db, patient_id=patient_id, doctor_id=doctor_id, limit=limit)
    return [_to_result_out(r) for r in results]


@app.get("/api/v1/db/results/{result_id}", tags=["Results"])
async def fetch_result(result_id: str, db: Session = Depends(get_db)):
    r = get_result(db, result_id)
    if not r:
        raise HTTPException(404, "Result not found.")
    return _to_result_out(r)


@app.delete("/api/v1/db/results/{result_id}", tags=["Results"])
async def remove_result(result_id: str, db: Session = Depends(get_db)):
    """Delete an analysis result and its associated S3 media files."""
    r = get_result(db, result_id)
    if not r:
        raise HTTPException(404, "Result not found.")

    # --- S3 File Cleanup ---
    if r.media_file_path:
        # media_file_path stores the S3 key
        delete_s3_object(r.media_file_path)

    success = delete_result(db, result_id)
    if not success:
        raise HTTPException(404, "Failed to delete result record.")
    return {"detail": f"Result {result_id} deleted."}


class NotesUpdate(BaseModel):
    notes: str

@app.patch("/api/v1/db/results/{result_id}/notes", tags=["Results"])
async def update_notes(result_id: str, data: NotesUpdate, db: Session = Depends(get_db)):
    r = update_result_notes(db, result_id, data.notes)
    if not r:
        raise HTTPException(404, "Result not found.")
    return _to_result_out(r)


@app.get("/api/v1/download/media", tags=["Utility"])
async def download_media(path: str):
    """Redirect to a pre-signed S3 URL for a clinical file."""
    # Note: 'path' here is actually the S3 Object Key stored in DB
    url = get_s3_url(path)
    if not url:
        raise HTTPException(404, "Could not retrieve file from S3.")
    return RedirectResponse(url)


class EmailReportRequest(BaseModel):
    email: str
    patient_name: str
    result_type: str
    pdf_base64: str  # Base64 encoded PDF content

@app.post("/api/v1/email/report", tags=["Utility"])
async def email_report(data: EmailReportRequest):
    """Send the analysis report PDF to the patient via email."""
    if not EMAIL_USER or not EMAIL_PASS:
        raise HTTPException(500, "Email service not configured on server.")

    try:
        # Decode PDF content
        pdf_data = base64.b64decode(data.pdf_base64)
        
        msg = EmailMessage()
        msg['Subject'] = f"NeuroSense Analysis Report - {data.patient_name}"
        msg['From'] = EMAIL_USER
        msg['To'] = data.email
        
        body = f"Dear {data.patient_name},\n\nPlease find attached your {data.result_type} analysis report from NeuroSense Clinical AI.\n\nBest regards,\nNeuroSense Clinical Team"
        msg.set_content(body)
        
        # Add attachment
        msg.add_attachment(
            pdf_data,
            maintype='application',
            subtype='pdf',
            filename=f"NeuroSense_Report_{data.patient_name.replace(' ', '_')}.pdf"
        )

        # Send email
        with smtplib.SMTP('smtp.gmail.com', 587) as server:
            server.starttls()
            server.login(EMAIL_USER, EMAIL_PASS)
            server.send_message(msg)
            
        log.info(f"Report emailed successfully to {data.email}")
        return {"status": "success", "message": "Report sent successfully"}
        
    except Exception as e:
        log.error(f"Failed to email report: {e}")
        raise HTTPException(500, f"Failed to send email: {str(e)}")


# ===========================================================================
# RUN (optional — use uvicorn CLI in production)
# ===========================================================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
