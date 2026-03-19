#!/usr/bin/env python3
"""
Extract Vastu principles from the Nilayasutram research PDF and generate
training data for the plan orientation model.
Based on: "Nilayasutram: An Advanced Approach for Gruha Vastu" - IJIRT 2025
"""

import json
from pathlib import Path
# Vastu rules derived from the PDF and traditional principles:
# - 3x3 Vastu Mandala grid (8 cardinal directions + center)
# - Panchabhutaas (five elements) - directions correspond to elements
# - Entrance: East, North, North-East (positive energy flow)
# - Kitchen: South-East (Agni/Fire zone)
# - Master Bedroom: South-West (Nairutya - stability)
# - Pooja: North-East (Ishanya - divine energy)
# - Toilets: North-West, West (avoid North-East)
# - Stairs: South, South-West (avoid North-East)
# - Living Room: North, East, North-East
# - Bedrooms: North-West, West, South-West

# For each plot facing, valid zone combinations per room (N, NE, E, SE, S, SW, W, NW)
VASTU_RULES = {
    "entrance": {"East": ["NE", "E"], "West": ["NW", "W"], "North": ["NE", "N"], "South": ["SE", "S"]},
    "living": {"East": ["E", "NE"], "West": ["N", "NW"], "North": ["N", "E", "NE"], "South": ["E", "SE"]},
    "kitchen": {"East": ["SE"], "West": ["SE", "NW"], "North": ["SE"], "South": ["SE"]},  # SE is Agni zone
    "masterBed": {"East": ["SW"], "West": ["SW"], "North": ["SW"], "South": ["SW"]},  # SW always
    "bedroom2": {"East": ["NW", "W"], "West": ["W", "NW"], "North": ["W", "NW"], "South": ["NW", "W"]},
    "pooja": {"East": ["NE"], "West": ["NE"], "North": ["NE"], "South": ["NE"]},  # NE always
    "bathroom": {"East": ["W", "NW"], "West": ["W", "NW", "S"], "North": ["NW", "W"], "South": ["W", "NW"]},
    "stairs": {"East": ["S", "SW"], "West": ["S", "SW"], "North": ["S", "SW"], "South": ["S", "SW"]},
    "openSpace": {"East": ["E", "NE"], "West": ["N", "NW"], "North": ["N", "E"], "South": ["E", "SE"]},
}


def generate_training_samples():
    """Generate training data conforming to Vastu rules from the PDF."""
    samples = []
    plots = ["East", "West", "North", "South"]

    def pick(items, idx):
        return items[idx % len(items)]

    for plot in plots:
        e_opts = VASTU_RULES["entrance"][plot]
        l_opts = VASTU_RULES["living"][plot]
        k_opts = VASTU_RULES["kitchen"][plot]
        m_opts = VASTU_RULES["masterBed"][plot]
        b2_opts = VASTU_RULES["bedroom2"][plot]
        p_opts = VASTU_RULES["pooja"][plot]
        bath_opts = VASTU_RULES["bathroom"][plot]
        st_opts = VASTU_RULES["stairs"][plot]
        o_opts = VASTU_RULES["openSpace"][plot]

        for i in range(12):
            samples.append({
                "plot": plot,
                "entrance": pick(e_opts, i),
                "living": pick(l_opts, i),
                "kitchen": pick(k_opts, i),
                "masterBed": pick(m_opts, i),
                "bedroom2": pick(b2_opts, i),
                "pooja": pick(p_opts, i),
                "bathroom": pick(bath_opts, i + 3),
                "stairs": pick(st_opts, i + 1),
                "openSpace": pick(o_opts, i + 2),
            })

    return samples


def extract_from_pdf(pdf_path: str) -> dict:
    """Extract text from PDF and return parsed info (if available)."""
    try:
        from pypdf import PdfReader
        reader = PdfReader(pdf_path)
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        return {"text": text[:5000], "pages": len(reader.pages)}
    except ImportError:
        return {}
    except Exception as e:
        return {"error": str(e)}


def main():
    import argparse
    parser = argparse.ArgumentParser(description="Generate training data from Vastu PDF")
    parser.add_argument("--pdf", default=None, help="Path to Vastu PDF (default: ~/Downloads/Vastu file.pdf)")
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    pdf_path = Path(args.pdf) if args.pdf else Path.home() / "Downloads" / "Vastu file.pdf"
    out_path = script_dir / "training_data.json"

    # Try to extract from PDF for reference
    if pdf_path.exists():
        info = extract_from_pdf(str(pdf_path))
        if info and "error" not in info:
            print(f"PDF loaded: {info.get('pages', 0)} pages")
        elif info.get("error"):
            print(f"PDF read note: {info['error']}")
    else:
        print(f"PDF not found at {pdf_path}, using Vastu rules from paper principles.")

    # Generate training data from Vastu principles (Nilayasutram/standard Vastu)
    samples = generate_training_samples()
    print(f"Generated {len(samples)} training samples from Vastu principles")

    with open(out_path, "w") as f:
        json.dump(samples, f, indent=2)

    print(f"Saved to {out_path}")
    return samples


if __name__ == "__main__":
    main()
