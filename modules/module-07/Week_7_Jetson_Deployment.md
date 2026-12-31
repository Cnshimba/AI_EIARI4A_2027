# Week 7: Deploying LeNet-5 (TensorFlow Lite) to NVIDIA Jetson Orin Nano

> [!NOTE]
> This guide is a "Part 2" extension of Lab 1. It assumes you have a trained **TensorFlow / Keras** model and an NVIDIA Jetson device (Nano, Orin Nano, or AGX) with a USB webcam.

## Goal
Take the digit classification model you trained in TensorFlow / Keras in Jupyter Notebook on your PC, convert it to **TensorFlow Lite (`.tflite`)**, and deploy it to an edge device (Jetson Orin Nano) to classify handwritten digits in the real world using a webcam.

## Step 1: Convert & Save Your Trained Keras Model as TensorFlow Lite
In your Jupyter notebook on your PC, you trained a Keras CNN model called `model`. Convert it to a lightweight `.tflite` FlatBuffer so it runs fast on the edge without needing the full desktop training stack.

Add the following code to a new cell at the end of your notebook and run it:

```python
import tensorflow as tf

# Convert trained Keras model to TensorFlow Lite
converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
tflite_model = converter.convert()

PATH = './lenet_mnist.tflite'
with open(PATH, 'wb') as f:
    f.write(tflite_model)
print(f"TFLite model saved to {PATH} ({len(tflite_model) / 1024:.1f} KB)")
```

This creates a compact `lenet_mnist.tflite` file in your working directory.

## Step 2: Transfer Files to the Jetson
You need to move two files to your Jetson device:
1.  The TensorFlow Lite model file: `lenet_mnist.tflite`
2.  The inference script: `Week_7_Jetson_Inference.py` (provided in the course materials)

You can use a USB drive or `scp` (Secure Copy) over the network.

**Using SCP (Example):**
Open your terminal (PowerShell or Command Prompt) and run:
```powershell
# Syntax: scp <source_files> <username>@<jetson_ip_address>:<destination_folder>
scp lenet_mnist.tflite Week_7_Jetson_Inference.py jetson@192.168.1.50:/home/jetson/Desktop/
```
*(Replace `jetson`, `192.168.1.50`, and the paths with your actual details).*

## Step 3: Run Inference on Jetson
1.  Connect a USB Webcam to the Jetson.
2.  Open a terminal on the Jetson.
3.  Navigate to the folder where you copied the files.
    ```bash
    cd ~/Desktop
    ```
4.  Run the inference script using Python 3.
    ```bash
    python3 Week_7_Jetson_Inference.py
    ```

## How It Works
*   The script loads your trained `lenet_mnist.tflite` using `tflite_runtime` (or `tf.lite.Interpreter`).
*   It opens the webcam feed using OpenCV.
*   It grabs a frame, converts it to grayscale, and crops a **Region of Interest (ROI)** in the center (the green box).
*   It resizes that box to 28x28 pixels and normalizes it to `[0, 1]` (matching Keras training preprocessing).
*   It runs fast TensorFlow Lite inference and displays the predicted digit and confidence on the screen.

## Troubleshooting
*   **"No Camera Found"**: Ensure your camera is plugged in. Try changing `cap = cv2.VideoCapture(0)` to `cv2.VideoCapture(1)` in the Python script if you have multiple cameras.
*   **"No module named tflite_runtime / tensorflow"**: Install either the lightweight runtime (`pip3 install tflite-runtime`) or the NVIDIA JetPack TensorFlow wheel for your Jetson Linux release.
