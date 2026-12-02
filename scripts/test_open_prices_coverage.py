import importlib.util
from pathlib import Path
from datetime import date
import unittest
spec=importlib.util.spec_from_file_location("coverage",Path(__file__).with_name("open-prices-coverage.py"))
coverage=importlib.util.module_from_spec(spec)
spec.loader.exec_module(coverage)

def row(**patch):
    return {"type":"PRODUCT","product_code":"5449000273550","price":"25.00","currency":"NOK","date":"2026-12-01","location_osm_address_country_code":"NO","location_id":"1","proof_id":"2","proof_type":"PRICE_TAG","price_is_discounted":"false","price_per":"","duplicate_of":"",**patch}

class TestCoverage(unittest.TestCase):
    def test_overlap_and_no_personal_data(self):
        result=coverage.audit([row(owner="private"),row(location_osm_address_country_code="SE",currency="SEK",location_id="3")],date(2026,12,2))
        self.assertEqual(result["same_gtin_overlap"],1)
        self.assertEqual(result["countries"]["NO"]["candidate_observations"],1)
        self.assertNotIn("private",str(result))
        self.assertFalse(result["can_import"])
    def test_reject_uncertain(self):
        rows=[row(date="2026-10-01"),row(date="2026-12-03"),row(price="NaN"),row(currency="SEK"),row(price_is_discounted="true"),row(price_per="KILOGRAM"),row(proof_id=""),row(product_code="123"),row(duplicate_of="10")]
        result=coverage.audit(rows,date(2026,12,2))["countries"]["NO"]
        self.assertEqual(result["candidate_observations"],0)
        self.assertEqual(sum(result["excluded"].values()),len(rows))
    def test_duplicates_and_country(self):
        result=coverage.audit([row(),row(),row(location_osm_address_country_code="FR")],date(2026,12,2))
        self.assertEqual(result["countries"]["NO"]["candidate_observations"],1)
        self.assertEqual(result["countries"]["NO"]["excluded"]["duplicate_observation"],1)
    def test_boundary(self):
        result=coverage.audit([row(date="2026-11-25"),row(date="2026-11-24")],date(2026,12,2))
        self.assertEqual(result["countries"]["NO"]["candidate_observations"],1)

if __name__=="__main__":
    unittest.main()
