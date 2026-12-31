import argparse
import json
import subprocess
import numpy as np
import pandas as pd
import tensorflow as tf
from scapy.all import sniff, IP, TCP, UDP

# ---------------------------------------------------------
# 1. Configuration & Feature Config
# ---------------------------------------------------------
MODEL_PATH = "ids_model.keras"
THRESHOLD_PATH = "ids_threshold.json"
DATA_FILE = "normal_traffic.csv"
FEATURE_COLS = ['len', 'ttl', 'sport', 'dport', 'tcp_flags', 'proto_tcp', 'proto_udp']


# ---------------------------------------------------------
# 2. Neural Network Architecture (TensorFlow / Keras Autoencoder)
# ---------------------------------------------------------
def build_autoencoder(input_dim):
    model = tf.keras.Sequential([
        tf.keras.layers.Input(shape=(input_dim,)),
        # Encoder: Compress
        tf.keras.layers.Dense(16, activation='relu'),
        tf.keras.layers.Dense(8, activation='relu'),
        tf.keras.layers.Dense(3, activation='linear', name='latent_space'),
        # Decoder: Reconstruct
        tf.keras.layers.Dense(8, activation='relu'),
        tf.keras.layers.Dense(16, activation='relu'),
        tf.keras.layers.Dense(input_dim, activation='linear'),
    ])
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=0.01),
        loss='mse',
    )
    return model


# ---------------------------------------------------------
# 3. Packet Feature Extractor
# ---------------------------------------------------------
def extract_features(packet):
    """Turn a Scapy packet into a list of normalized numeric features."""
    if not packet.haslayer(IP):
        return None

    length = len(packet)
    ttl = packet[IP].ttl
    sport = 0
    dport = 0
    tcp_flags = 0
    proto_tcp = 0
    proto_udp = 0

    if packet.haslayer(TCP):
        sport = packet[TCP].sport
        dport = packet[TCP].dport
        tcp_flags = int(packet[TCP].flags)
        proto_tcp = 1
    elif packet.haslayer(UDP):
        sport = packet[UDP].sport
        dport = packet[UDP].dport
        proto_udp = 1

    # Simple range normalization for demo purposes
    # (in a production IDS, save and reload a fitted StandardScaler/MinMaxScaler).
    return [
        length / 1500.0,       # Max MTU
        ttl / 255.0,           # Max TTL
        sport / 65535.0,       # Max Port
        dport / 65535.0,
        tcp_flags / 255.0,
        proto_tcp,
        proto_udp,
    ]


# ---------------------------------------------------------
# 4. Mode: Capture (Data Collection)
# ---------------------------------------------------------
def run_capture(count):
    print(f"[*] Capturing {count} packets for training...")
    data = []

    def pkt_callback(pkt):
        feats = extract_features(pkt)
        if feats:
            data.append(feats)
            if len(data) % 100 == 0:
                print(f"Captured {len(data)}/{count}...")

    sniff(prn=pkt_callback, count=count, store=0)

    df = pd.DataFrame(data, columns=FEATURE_COLS)
    df.to_csv(DATA_FILE, index=False)
    print(f"[+] Saved baseline data to {DATA_FILE}")


# ---------------------------------------------------------
# 5. Mode: Train (TensorFlow / Keras Autoencoder)
# ---------------------------------------------------------
def run_train():
    print("[*] Loading data...")
    try:
        df = pd.read_csv(DATA_FILE)
    except FileNotFoundError:
        print("Error: No data found. Run --mode capture first.")
        return

    x_train = df.values.astype(np.float32)

    model = build_autoencoder(input_dim=len(FEATURE_COLS))
    print("[*] Training Keras Autoencoder...")
    model.fit(x_train, x_train, epochs=50, batch_size=32, verbose=1)

    # Calculate Threshold (Mean Loss + 2 std devs) on benign baseline data
    reconstructions = model.predict(x_train, verbose=0)
    loss_vec = np.mean((x_train - reconstructions) ** 2, axis=1)
    threshold = float(np.mean(loss_vec) + 2.0 * np.std(loss_vec))

    print(f"[+] Training Complete. Anomaly Threshold: {threshold:.6f}")

    # Save Keras model AND threshold metadata
    model.save(MODEL_PATH)
    with open(THRESHOLD_PATH, "w", encoding="utf-8") as f:
        json.dump({"threshold": threshold, "features": FEATURE_COLS}, f, indent=2)
    print(f"[+] Model saved to {MODEL_PATH} and threshold saved to {THRESHOLD_PATH}")


# ---------------------------------------------------------
# 5.5 IPS Functionality (Active Blocking)
# ---------------------------------------------------------
blocked_ips = set()


def block_ip(ip_address):
    """Execute an iptables command to DROP packets from this IP."""
    if ip_address in blocked_ips:
        return

    print(f"\033[93m[IPS ACTION] Blocking IP: {ip_address}...\033[0m")
    try:
        subprocess.run(["iptables", "-A", "INPUT", "-s", ip_address, "-j", "DROP"], check=True)
        blocked_ips.add(ip_address)
        print(f"\033[92m[SUCCESS] {ip_address} has been firewalled.\033[0m")
    except Exception as e:
        print(f"\033[91m[ERROR] Failed to block IP: {e}\033[0m")


# ---------------------------------------------------------
# 6. Mode: Monitor (Real-Time Inference)
# ---------------------------------------------------------
def run_monitor():
    print("[*] Loading Keras Model...")
    try:
        model = tf.keras.models.load_model(MODEL_PATH)
        with open(THRESHOLD_PATH, "r", encoding="utf-8") as f:
            threshold = float(json.load(f)["threshold"])
    except (OSError, FileNotFoundError):
        print("Error: No model or threshold found. Run --mode train first.")
        return

    print(f"[*] Starting Monitor. Threshold: {threshold:.6f}")
    print("[!] Active IPS Mode: Anomalous IPs will be blocked.")
    print("Press Ctrl+C to stop.")

    def monitor_callback(pkt):
        feats = extract_features(pkt)
        if not feats:
            return

        x_in = np.array([feats], dtype=np.float32)
        reconstruction = model(x_in, training=False).numpy()
        loss = float(np.mean((x_in - reconstruction) ** 2))

        if loss > threshold:
            src_ip = pkt[IP].src
            print(f"\033[91m[ANOMALY DETECTED] Loss: {loss:.5f} | Src: {src_ip} -> Dst: {pkt[IP].dst}\033[0m")
            block_ip(src_ip)
        else:
            print(".", end="", flush=True)

    try:
        sniff(prn=monitor_callback, store=0)
    except KeyboardInterrupt:
        print("\nStopping.")
        print("[-] Note: Blocked IPs remain in iptables. Run 'sudo iptables -F' to clear them.")


# ---------------------------------------------------------
# Main Entry Point
# ---------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=['capture', 'train', 'monitor'], required=True, help="Operating mode")
    parser.add_argument("--count", type=int, default=1000, help="Number of packets to capture (default: 1000)")

    args = parser.parse_args()

    if args.mode == 'capture':
        run_capture(args.count)
    elif args.mode == 'train':
        run_train()
    elif args.mode == 'monitor':
        run_monitor()
