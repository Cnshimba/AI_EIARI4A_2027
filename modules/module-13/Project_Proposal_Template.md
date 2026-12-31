# EIARI4A (2027) — End-to-End AI Capstone Project Proposal

**Student Name(s):** [Full Name(s)]  
**Student Number(s):** [Student ID(s)]  
**Selected Track (Choose ONE):** [Track A: Cybersecurity (IDS) | Track B: Computer Vision | Track C1: NLP & LLM | Track C2: Recommender | Track D: Industrial & Forecasting | Track E: Embedded & Edge AI | Track F: Autonomous & Robotics]  
**Submission Target:** Week 10 (12–16 April 2027) — Save as **1–2 page PDF** and upload to Blackboard Ultra before full implementation.

---

### 1. Project Title & Engineering Context
*Provide a concise title (e.g., "Module 13 – Track E – ESP32-S3 & SQLite Gateway for Motor Vibration Anomaly Monitoring") and explain the real-world engineering scenario and stakeholders.*

### 2. Problem Statement & Quantitative Requirements
*What specific problem are you solving, and what measurable criteria define success?*
- **Functional Target(s):** (e.g., Macro F1 >= 0.88, RMSE <= 5%, Top-5 Precision >= 0.70, or tracking settling time <= 2.5 s)
- **Operational Constraint(s):** (e.g., P95 inference latency <= 35 ms, model size <= 150 KB INT8, offline SQLite resilience, or 500 ms lost-target watchdog)
- **Safety / POPIA Constraint(s):** (e.g., anonymized traffic/data, human-in-the-loop confirmation, autopilot safety override)

### 3. Data Acquisition, Sensors & Preprocessing Plan
*Identify dataset sources (Kaggle, UCI, NASA C-MAPSS, custom capture, or simulator streams), licensing/POPIA status, sample size, classes/features, and your leak-free train/val/test split strategy.*

### 4. Initial 6-Layer System Architecture Sketch
*Provide a clean block diagram or structured flow covering all six layers (indicate which layers are software/simulated vs. physical hardware):*
1. **Data Acquisition:** [Dataset / Sensor / Camera / Telemetry]
2. **Data Processing:** [Cleaning / Windowing / FFT / OpenCV / SQLite WAL]
3. **AI Inference:** [Baseline Model(s) vs. Candidate Deep / Edge Model]
4. **Decision Logic:** [Thresholding / Debouncing / PID / Ranking / Local LLM]
5. **Application / Actuation:** [Web App / FastAPI / Dashboard / ArduPilot SITL / Docker Pi 5 / Hardware]
6. **Monitoring & Safety:** [Latency Logs / Drift Indicators / Watchdog / Failsafe]

### 5. Baseline, Model Selection & Deployment Tier
- **Simple Baseline:** [e.g., Logistic Regression / Persistence / Popularity / Scratch CNN]
- **Target AI Architecture(s):** [e.g., Autoencoder, Transfer CNN/YOLOv8, BiLSTM, INT8 1D-CNN]
- **Deployment Target:** [ ] Mandatory Software / API / Simulation Prototype   [ ] Advanced Physical Hardware (specify board/rig)
- **Explainability (XAI) Method:** [e.g., SHAP, Grad-CAM, feature importance, visual HUD overlays]

### 6. 2027 Execution Milestones
- **Week 10 (12–16 Apr):** Proposal submission & dataset/environment verification.
- **Weeks 11–12 (19–30 Apr):** Leak-free EDA, preprocessing pipeline & baseline model benchmark.
- **Weeks 13–14 (03–14 May):** Tuned final model, XAI analysis, system integration & operational/safety testing.
- **Week 15 (17–21 May):** Codebase + `README.md`, 4–6 page Technical Report PDF, working Demo & 5–7 minute Panel Defence.

### 7. Tools, Risks & Responsible AI-Assistance Plan
- **Libraries / Platforms:** [Python, Scikit-Learn, TensorFlow/Keras, ONNX/TFLite, FastAPI/Streamlit, ArduPilot SITL / Docker Pi 5, etc.]
- **Top Technical Risks & Mitigations:** [e.g., class imbalance -> stratified split + F1/PR-AUC; hardware delay -> simulation fallback]
- **Planned AI-Assisted Coding Tools (Module 9 Policy):** [State whether you plan to use Ollama/Continue or another assistant; confirm all generated code will be disclosed, tested, and defended orally.]
