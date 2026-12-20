# NeuroSense — Multimodal Alzheimer's Clinical AI Platform

**NeuroSense** is a full-stack clinical decision support web application for early Alzheimer's disease classification and SNP genotype zygosity prediction. It combines neuroimaging (MRI), speech biometrics (OpenSMILE eGeMAPSv02), and genomic SNP profiles into a meta-learning ensemble, paired with visual Explainable AI (SHAP & Grad-CAM) and Llama 4-powered natural-language diagnostic narratives.

---

## Core Features

* **Multimodal Diagnostic Fusion** — Integrates T1-weighted MRI scans (CNN), acoustic speech biomarkers (OpenSMILE + Random Forest), and genomic SNP profiles (Random Forest) through a unified stacking meta-learner ensemble, supporting any single or combined subset of modalities.
* **Explainable AI (XAI)** — Generates patient-specific **SHAP** acoustic and genomic divergence profiles alongside **Grad-CAM** MRI pathology heatmaps comparing each patient against AD and healthy control baselines.
* **Generative AI Clinical Insights** — Integrates **Llama 4** (via Groq API) to synthesize ensemble predictions and multimodal XAI drivers into structured, clinician-ready medical summaries.
* **Automated Clinical Workflow** — Supports SNP zygosity prediction, clinician authentication (Email OTP verification & Google OAuth 2.0), persistent patient records, clinical notes, one-click PDF report generation, and SMTP email report delivery.

---

## Cloud & Application Architecture

```text
Client Browser (HTTPS / HTTP)
       │
       ▼
[ Nginx Reverse Proxy on AWS EC2 (Ubuntu) ]
   ├── /          ──► Serves built React + TypeScript SPA (frontend/dist)
   └── /api/v1/*  ──► Reverse proxy to FastAPI + Uvicorn (127.0.0.1:8000)
                             │
             ┌───────────────┼───────────────────┐
             ▼               ▼                   ▼
   [ Amazon RDS ]     [ Amazon S3 ]       [ Groq API ]
   (PostgreSQL)    (Private Bucket via   (Llama 4 Scout)
                   EC2 IAM Role + VPC
                    Gateway Endpoint)
```

### Tech Stack
* **Frontend:** React, TypeScript, Vite, React Router, Axios, Lucide Icons, Custom Utility-First CSS
* **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy, Pydantic, Boto3
* **ML & XAI:** TensorFlow/Keras, scikit-learn, OpenSMILE, Librosa, OpenCV, SHAP, Matplotlib, Groq SDK (Llama 4)
* **Cloud Infrastructure:** AWS EC2 (Ubuntu + Nginx), Amazon RDS (PostgreSQL), Amazon S3 (IAM Role + VPC Endpoint), Google OAuth 2.0, SMTP

---

## Repository Structure

```text
NeuroSense/
├── backend/
│   ├── main.py             # FastAPI application (inference, XAI, Llama 4, Auth, S3, SMTP, CRUD)
│   ├── database.py         # SQLAlchemy ORM models, schemas, and PostgreSQL CRUD helpers
│   ├── requirements.txt    # Python production dependencies
│   └── .env.example        # Environment variables template (copy to .env)
├── frontend/
│   ├── src/                # React + TypeScript application source
│   ├── public/             # Static assets & sample genetics CSV template
│   ├── .env.production     # Production Vite config (relative /api/v1 path for Nginx)
│   ├── .env.example        # Optional local override template
│   └── package.json        # Frontend dependencies & scripts
├── .gitignore
└── README.md
```

---

## Required Trained Model Files

Trained model weights and XAI baselines are excluded from Git due to file size. Place the following files inside `backend/final_all_models/` (or set `MODEL_DIR` in `backend/.env`):

| File | Purpose |
| :--- | :--- |
| `alzheimer_model_withoutseg.h5` | MRI CNN classifier |
| `random_forest_model_new.pkl`, `scaler_rf_new.pkl`, `selected_feature_indices.npy` | Speech acoustic classifier & feature selector |
| `genetic_rf_model.pkl`, `genetic_features.pkl` | Genomic SNP Alzheimer's classifier |
| `meta_learner_model.pkl` | Multimodal stacking meta-learner |
| `random_forest.pkl` | SNP zygosity / genotype classifier |
| `baseline_audio_shap.npy`, `genetics_ad_shap.npy` | Reference SHAP baselines for XAI charts |
| `baseline_ad_moderate.npy`, `baseline_cn_healthy.npy` | Reference Grad-CAM baselines for MRI XAI |

---

## Local Development Setup

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env with your DATABASE_URL, GROQ_API_KEY, AWS S3 bucket, Google OAuth, and SMTP values

# Start FastAPI server
uvicorn main:app --reload --port 8000
```
API interactive docs are available at `http://localhost:8000/docs` and health status at `http://localhost:8000/api/v1/health`.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. By default, local development points to `http://localhost:8000/api/v1`.

---

## Production Deployment (AWS EC2 + Nginx + RDS + S3)

### 1. Build the Frontend
`frontend/.env.production` sets `VITE_API_BASE_URL=/api/v1` so Nginx can serve the SPA and proxy API requests from the same origin without hardcoding a server IP:
```bash
cd frontend
npm install
npm run build
```
Upload the generated `frontend/dist/` contents to `/var/www/neurosense/` on your EC2 instance.

### 2. Configure Backend & IAM on EC2
* Attach an **IAM Instance Role** to your EC2 instance with `s3:PutObject`, `s3:GetObject`, `s3:ListBucket`, and `s3:DeleteObject` permissions scoped to your private S3 bucket (and optionally route S3 traffic privately through a **VPC Gateway Endpoint**).
* Place your trained models in `MODEL_DIR` and create `backend/.env` from `backend/.env.example` using your production RDS PostgreSQL URL, S3 bucket name, `CORS_ORIGINS`, `GOOGLE_REDIRECT_URI`, and `FRONTEND_URL`.
* Run FastAPI via `systemd` bound to `127.0.0.1:8000`:
  ```ini
  [Service]
  WorkingDirectory=/path/to/NeuroSense/backend
  EnvironmentFile=/path/to/NeuroSense/backend/.env
  ExecStart=/path/to/venv/bin/uvicorn main:app --host 127.0.0.1 --port 8000
  Restart=always
  ```

### 3. Configure Nginx Reverse Proxy
```nginx
server {
    listen 80;
    server_name <YOUR_DOMAIN_OR_EC2_IP>;

    root /var/www/neurosense;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/v1/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        client_max_body_size 50M;
        proxy_read_timeout 300s;
    }
}
```
> **Note:** For browser microphone audio recording and secure clinical traffic in production, enable HTTPS using **Certbot / Let's Encrypt** with a domain name.

---

## Disclaimer
NeuroSense is a research and clinical decision-support prototype developed for academic evaluation and is not intended to replace professional medical diagnosis or clinical judgment.
