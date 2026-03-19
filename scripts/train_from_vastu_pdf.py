#!/usr/bin/env python3
"""
Train the model using Vastu data derived from the Nilayasutram PDF.
Run: python scripts/train_from_vastu_pdf.py
"""
import subprocess
import sys
from pathlib import Path

def main():
    script_dir = Path(__file__).parent

    # Step 1: Extract Vastu rules and generate training_data.json
    print("Step 1: Generating training data from Vastu principles (Nilayasutram PDF)...")
    result = subprocess.run(
        [sys.executable, str(script_dir / "extract_vastu_training_data.py")],
        cwd=script_dir.parent,
    )
    if result.returncode != 0:
        print("Failed to generate training data")
        sys.exit(1)

    # Step 2: Train the model
    print("\nStep 2: Training orientation model...")
    result = subprocess.run(
        [sys.executable, str(script_dir / "train_model.py")],
        cwd=script_dir.parent,
    )
    if result.returncode != 0:
        print("Failed to train model")
        sys.exit(1)

    print("\nDone! Model trained with Vastu PDF-derived data.")

if __name__ == "__main__":
    main()
