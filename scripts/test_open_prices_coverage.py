import unittest
from datetime import date
from open_prices_coverage import coverage, gtin
TODAY=date(2026,12,14)
def row(**changes):
    return dict(dict(id=1,type="PRODUCT",product_code="7038010001237",price="19.90",price_is_discounted=False,price_per="UNIT",currency="NOK",date="2026-12-12",proof_id=1,location_id=1,location_osm_address_country_code="no",location_osm_address_city="Halden"),**changes)
class CoverageTest(unittest.TestCase):
    def test_valid_and_leading_zeros(self):
        self.assertEqual(gtin("00012345600012"),"00012345600012")
        self.assertIsNone(gtin("0000000000000"))
        self.assertIsNone(gtin("12345678"))
    def test_candidate_and_match(self):
        code="4006381333931"
        r=coverage([row(product_code=code)],TODAY,{"NO":{code}})
        self.assertEqual(r["countries"]["NO"]["fresh_regular_unit_candidates"],1)
        self.assertEqual(r["countries"]["NO"]["exact_catalogue_gtins"],1)
        self.assertEqual(r["countries"]["NO"]["border_name_candidates"],1)
        self.assertEqual(r["production_writes"],0)
    def test_reject(self):
        code="4006381333931"
        for patch in (dict(currency="SEK"),dict(date="2026-12-15"),dict(date="2026-12-05"),dict(price_is_discounted=True),dict(proof_id=None),dict(price="NaN"),dict(price_per="KILOGRAM"),dict(location_id=None),dict(product_code="invalid")):
            r=coverage([dict(row(product_code=code),**patch)],TODAY)
            self.assertEqual(r["countries"]["NO"]["fresh_regular_unit_candidates"],0)
    def test_unknown_price_basis_is_review_only(self):
        r=coverage([row(product_code="4006381333931",price_per=None)],TODAY)
        no=r["countries"]["NO"]
        self.assertEqual(no["fresh_unknown_basis_review_only"],1)
        self.assertEqual(no["fresh_regular_unit_candidates"],0)
    def test_exclusion_reasons(self):
        r=coverage([row(product_code="invalid",currency="SEK",price_is_discounted=True)],TODAY)
        reasons=r["countries"]["NO"]["exclusion_reasons_nonexclusive"]
        self.assertEqual(reasons,{"invalid_gtin":1,"wrong_currency":1,"discount_or_unknown":1})
    def test_duplicate_and_country(self):
        a=row(product_code="4006381333931")
        b=dict(a,id=2,location_osm_address_country_code="se",currency="SEK")
        r=coverage([a,a,b],TODAY)
        self.assertEqual(r["countries"]["NO"]["all_observations"],1)
        self.assertEqual(r["countries"]["SE"]["all_observations"],1)
if __name__=="__main__":
    unittest.main()
