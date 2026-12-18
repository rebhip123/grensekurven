import csv
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("image-coverage-pilot.py")
spec = importlib.util.spec_from_file_location("pilot", SCRIPT)
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


def product(**overrides):
    return {"id": "target", "country": "SE", "name": "Cola Zero", "brand": "Coca-Cola",
            "barcode": "5449000273550", "quantity": "330", "unit": "ml", "pack_count": "1",
            "package_label": "330 ml", "image_url": "", **{k: "false" for k in pilot.FLAGS},
            **overrides}


def donor(**overrides):
    return {**product(id="source", country="NO",
                   image_url="https://images.openfoodfacts.org/images/products/a.jpg",
                   image_source="openfoodfacts",
                   image_source_url="https://world.openfoodfacts.org/product/5449000273550",
                   image_license="CC BY-SA 3.0", image_credit="Example contributor",
                   image_checked_at="2026-12-15", image_note="Previously reviewed"),
            **overrides}


class ImageReview(unittest.TestCase):
    def test_valid_barcode(self):
        self.assertTrue(pilot.valid_gtin("5449000273550"))
        self.assertFalse(pilot.valid_gtin("5449000273551"))
        self.assertFalse(pilot.valid_gtin("2355022800007"))
        self.assertFalse(pilot.valid_gtin("0000000000000"))

    def test_reuse_exact_pack_with_attribution(self):
        r = pilot.report([product(), donor()])
        self.assertEqual(r["reuse_target_count"], 1)
        self.assertEqual(r["reuse_review"][0]["donors"][0]["basis"], "same_gtin_and_pack")
        self.assertEqual(r["reuse_review"][0]["donors"][0]["evidence"]["image_credit"], "Example contributor")
        self.assertEqual(r["production_writes"], 0)
        self.assertEqual(r["external_requests"], 0)

    def test_same_name_without_barcode(self):
        r = pilot.report([product(barcode=""), donor()])
        self.assertEqual(r["reuse_review"][0]["donors"][0]["basis"], "same_name_brand_and_pack")

    def test_different_barcode_brand_or_pack(self):
        variants = [product(barcode="3073780522441"), product(brand="Other"),
                    product(quantity="500"), product(pack_count="2")]
        for t in variants:
            with self.subTest(t=t):
                self.assertEqual(pilot.report([t, donor()])["reuse_target_count"], 0)

    def test_missing_count_requires_same_explicit_label(self):
        self.assertIsNone(pilot.package(product(pack_count="", package_label="")))
        self.assertIsNone(pilot.candidate_basis(product(pack_count=""), donor()))
        self.assertEqual(pilot.candidate_basis(product(pack_count="", barcode=""),
                         donor(pack_count="")), "same_name_brand_and_pack")

    def test_no_fuzzy_variant_without_gtin(self):
        self.assertEqual(pilot.report([product(barcode="", name="Cola Original"), donor()])["reuse_target_count"], 0)

    def test_avoid_existing_and_blocked(self):
        rows = [product(image_url="existing"), product(id="blocked", image_source="blocked"), donor()]
        r = pilot.report(rows)
        self.assertEqual(r["reuse_target_count"], 0)
        self.assertEqual(r["prior_blocked_without_image"], 1)
        self.assertEqual(r["countries"]["SE"]["stored_image"], 1)

    def test_flags_and_duplicate_ids(self):
        for flag in pilot.FLAGS:
            self.assertEqual(pilot.report([product(**{flag: "true"}), donor()])["reuse_target_count"], 0)
        self.assertEqual(pilot.report([product(), product(), donor()])["reuse_target_count"], 0)

    def test_conflicting_photo_urls(self):
        second = {**donor(), "id": "source2",
                  "image_url": "https://images.openfoodfacts.org/images/products/b.jpg"}
        r = pilot.report([product(), donor(), second])
        self.assertEqual(r["reuse_review"][0]["status"], "conflicting_images_review")
        self.assertEqual(r["reuse_unambiguous_url_count"], 0)

    def test_no_unattributed_or_untrusted_donor(self):
        for change in ({"image_credit": ""}, {"image_license": ""},
                       {"image_note": ""}, {"image_url": "https://other.example/image"},
                       {"image_source_url": "https://world.openfoodfacts.org@evil.example/product/test"},
                       {"image_source": "blocked"}):
            self.assertEqual(pilot.report([product(), {**donor(), **change}])["reuse_target_count"], 0)

    def test_manual_research_without_barcode(self):
        r = pilot.report([product(barcode=""), product(id="second", country="NO", barcode="")])
        self.assertEqual(r["manual_identity_review_count"], 2)
        self.assertEqual(r["manual_identity_review"][0]["country"], "SE")
        self.assertEqual(r["external_review_unique_gtins"], 0)

    def test_barcode_queue_deduplicated_and_limited(self):
        r = pilot.report([product(), product(id="second"), product(id="third", barcode="3073780522441")], limit=1)
        self.assertEqual(r["external_review_unique_gtins"], 2)
        self.assertEqual(len(r["external_review"]), 1)
        self.assertEqual(r["external_review"][0]["status"], "not_checked")

    def test_cli_no_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            inp, out = Path(d)/"products.csv", Path(d)/"output.json"
            row = product()
            with inp.open("w", newline="") as f:
                w = csv.DictWriter(f, fieldnames=row.keys())
                w.writeheader()
                w.writerow(row)
            previous = inp.read_bytes()
            cmd = [sys.executable, str(SCRIPT), str(inp), "--output"]
            self.assertNotEqual(subprocess.run(cmd+[str(inp)], capture_output=True).returncode, 0)
            self.assertEqual(inp.read_bytes(), previous)
            self.assertEqual(subprocess.run(cmd+[str(out)], capture_output=True).returncode, 0)
            self.assertEqual(json.loads(out.read_text())["external_requests"], 0)
            self.assertNotEqual(subprocess.run(cmd+[str(out)], capture_output=True).returncode, 0)


if __name__ == "__main__":
    unittest.main()
