# EIARI4A 2027 — Individual Data Centre AI Engineering Project Log

**Student Name:** ___________________________   **Student Number:** _______________
**Project Repository:** `datacentre-ai-system/`
**Target Capstone Layer (Module 13 Track A–F):** ___________________________

Complete one entry per milestone. This log evidences individual engineering ownership, cross-milestone artifact reuse, cybersecurity checks, and debugging rigor for formal CASS assessments.

---

## Milestone 01 — Data Centre Telemetry & Data Foundation (Modules 1–2)
- **Subsystem focus (Power / Cooling / Network):**
- **Data-quality defects resolved:**
- **POPIA privacy & sensor-integrity risks identified:**
- **Environment reproducibility verification (local / Colab):**
- **What changed in `datacentre-ai-system/`:**

---

## Milestone 02 — Classical ML, Power/Cooling Baselines & Network IDS (Modules 3–5)
- **Data artifacts reused from Milestone 01:**
- **Model benchmark & 5-fold CV results (Assignment 1 Network IDS + power/cooling exercises):**
- **Zero-leakage & scaling checks performed:**
- **Abnormal operating regimes / clusters discovered (K-Means / PCA):**
- **Baseline saved to `models/`:**

---

## Milestone 03 — Deep Learning & Server-Room Visual Intelligence (Modules 6–7)
- **Tuned Keras model vs. Milestone 02 classical baseline:**
- **Reusable artifacts exported (`models/*.keras`, `drone_vision_utils.py`, `yolo_detector_utils.py`):**
- **Server-room visual inspection tests (rack LEDs, obstructions, lighting/glare failures):**
- **What changed in `datacentre-ai-system/`:**

---

## Milestone 04 — Temporal Forecasting & Offline AIOps Assistant (Modules 8–9)
- **Chronological split & Naive Persistence benchmark (power/rack-temperature forecasting):**
- **Incident/maintenance log NLP classification performance:**
- **Offline Ollama AIOps report workflow (tok/s, POPIA air-gap check, human-verification guardrails):**
- **What changed in `datacentre-ai-system/`:**

---

## Milestone 05 — Embedded CRAC/UPS Sensing & Distributed Edge BMS (Modules 10–11)
- **Models & modules reused from Milestones 03–04:**
- **ESP32-S3 CRAC fan/UPS benchmarks (SRAM Tensor Arena, Flash, Golden Test Vectors, power budget):**
- **RPi 5 SQLite WAL outage-recovery & Jetson FP32 vs. FP16 P95 latency results:**
- **Cybersecurity & physical safety checks (VLAN/firewall on port 11434, opto-isolated BMS relay fail-safe):**
- **What changed in `datacentre-ai-system/`:**

---

## Milestone 06 — Event-Triggered Autonomous Facility & Security Inspection (Module 12)
- **Milestone 05 trigger & offboard Pi 5 / Jetson YOLOv8 video-relay integration:**
- **Indoor caged micro-UAV (GPS-denied Optical Flow/VIO) vs. outdoor perimeter UAV (GPS) vs. indoor rover trade-off:**
- **SITL & fault-injection proof (video-stream loss failsafe, 500 ms app watchdog, RC `LOITER` override, 110 m RTL geofence, `AUTO <-> GUIDED`):**
- **Pre-flight safety interlocks & physical hardware transfer checklist (prop cages, clear-zone gate, UART/baud, SysIDs, 5 V BEC):**
- **What changed in `datacentre-ai-system/`:**
