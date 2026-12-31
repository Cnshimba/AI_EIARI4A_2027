# `data/` — Data Centre 6-Modality Telemetry & Operational Dataset Suite

Place raw (immutable) and cleaned datasets here as you progress across Milestones 1–6:

1. **Electrical Power & Cooling (Core Tabular):** UPS voltage/current/battery temp, CRAC fan RPM, vibration RMS, cold-aisle temp, humidity & PUE (`sample_dc_power_cooling.csv`, `Week_2_Lab_Data.csv`)
2. **Networking & Cybersecurity Flows:** Rack switch packet rates, latency, failed auth & anomalous flows (`sample_dc_network_telemetry.csv`, `semester_project_data.csv` — Assignment 1)
3. **Time-Series:** 512 Hz CRAC blower-fan / chiller-pump vibration windows & rack thermal load curves (Milestones 4 & 5)
4. **Images:** Server-rack indicator LEDs, hot/cold-aisle visual inspection & thermal hotspot frames (Milestones 3 & 5)
5. **Text:** Data-centre NOC incident tickets & shift handover logs (`sample_dc_incident_logs.csv` — Milestone 4)
6. **Edge Telemetry & Robotics:** SQLite WAL BMS events (`dc_bms_telemetry.db` — Milestone 5) & ArduPilot `.tlog` / geo-tagged inspection snapshots (Milestone 6)
