# `models/` — Explicit Cross-Milestone Model Reuse Registry

Track every trained and exported model artifact across the semester so downstream edge and robotics tiers reuse earlier models cleanly:

- **Milestone 02:** `classical_baseline.joblib` (Scikit-Learn Power/Cooling & Network IDS Pipeline)
- **Milestone 03:** `dc_health_classifier.keras`, `dc_health_classifier_fp32.tflite`, `yolov8n.pt`
- **Milestone 05 (M10):** `crac_fan_1dcnn_int8.tflite`, `crac_fan_model_data.h` + `golden_test_vectors.json`
- **Milestone 05 (M11):** `yolov8n.onnx`, `yolov8n_fp16.engine` (TensorRT)
