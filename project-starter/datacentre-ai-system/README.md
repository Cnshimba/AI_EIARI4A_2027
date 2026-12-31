# `datacentre-ai-system` — EIARI4A 2027 Flagship Practical Repository

**Flagship Engineering Scenario:** *AI-Driven Data Centre Infrastructure Monitoring & Autonomous Operations*
**Qualification:** Advanced Diploma in Computer Systems Engineering (AD0822) — Vaal University of Technology

This single shared repository grows progressively across **Modules 1–12** through **six integrated engineering milestones**, anchored in a realistic **Data Centre cyber-physical infrastructure** (Core: Electrical Power & Cooling; Extended: Networking/Cybersecurity, Server-Room Vision & AIOps; Advanced: Embedded TinyML, Edge BMS Gateways & Autonomous Facility Inspection):

| Milestone | Modules | Folder(s) | Data Centre Subsystem Deliverable |
| :--- | :--- | :--- | :--- |
| **01 — Data Foundation** | M1–M2 | `data/`, `notebooks/01_data_exploration/`, `documentation/` | Clean power/cooling/network telemetry, EDA plots, POPIA & sensor-integrity audit |
| **02 — Classical ML & Security** | M3–M5 | `notebooks/02_classical_ml/`, `models/` | Leak-free power/cooling baselines, K-Means/PCA anomalies & Assignment 1 Network IDS (20%) |
| **03 — Deep Learning & Rack Vision** | M6–M7 | `notebooks/03_deep_learning/`, `notebooks/04_computer_vision/`, `models/` | Tuned Keras health classifier + reusable OpenCV & YOLOv8 server-room vision utilities |
| **04 — Temporal & AIOps GenAI** | M8–M9 | `notebooks/05_nlp_and_llm/`, `integration/` | Chronological thermal/UPS forecaster, incident-log NLP & offline Ollama AIOps reports |
| **05 — Embedded & Edge BMS** | M10–M11 | `embedded/`, `edge_gateway/`, `models/` | ESP32-S3 CRAC fan/UPS TinyML → RPi 5 SQLite WAL BMS Gateway → Jetson TRT/GPIO → LAN VLM |
| **06 — Autonomous Inspection** | M12 | `robotics/`, `integration/` | Event-triggered indoor/outdoor drone dispatch (ArduPilot SITL & BlueOS) + live video relay to Pi 5 / Jetson YOLOv8 |

> **Module 13 Capstone Alignment:** Modules 1–12 teach the complete 6-layer data-centre AI lifecycle through this shared guided repository. In **Module 13 (Unit 4 Capstone)**, you select one Capstone Track (**A–F**) and independently engineer a complete AI system focused on any data-centre layer (cybersecurity, visual inspection, AIOps/runbooks, power/cooling forecasting, edge BMS, or autonomous inspection) — or an equivalent approved engineering domain.

## Quick Start
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install numpy pandas matplotlib seaborn scikit-learn jupyter
```
Record every milestone experiment, security check, and integration proof in `documentation/ENGINEERING_PROJECT_LOG.md`.
