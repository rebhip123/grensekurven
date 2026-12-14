import unittest
from datetime import date
from weekly_offer_validation import validate
TODAY=date(2026,12,14)
def card(**patch):
    return dict(dict(source="maximat_nordby",source_url="https://www.maximatnordby.se/ukens-tilbud?page=1",title="Testprodukt",brand="Test",description="500 g",price_major="39",price_minor="95",currency="SEK",basis="package",quantity="500",unit="g",bundle_count=None,min_packages=1,max_packages=None,app_required=False,deposit_extra=False,variant_group=False,conditions=[],valid_until="2026-12-20",observed_on="2026-12-14",complete_review=True),**patch)
class OffersTest(unittest.TestCase):
    def test_package_never_auto_write(self):
        result=validate(card(),TODAY)
        self.assertEqual(result["status"],"review_only")
        self.assertEqual(result["candidate"]["price_sek"],"39.95")
        self.assertFalse(result["automatic_write"])
    def test_per_hg_is_not_per_kg(self):
        result=validate(card(basis="hg",description="PR HG",price_major="16",price_minor="95",quantity=None,unit=None),TODAY)
        self.assertEqual(result["candidate"]["price_per_kg_sek"],"169.50")
        self.assertEqual(result["candidate"]["price_sek"],"16.95")
    def test_bundle_preserves_total_and_minimum(self):
        result=validate(card(basis="bundle",bundle_count=2,min_packages=2,description="2 for",quantity="7.92",unit="l",price_major="199"),TODAY)
        self.assertEqual(result["candidate"]["price_sek"],"199.95")
        self.assertTrue(result["candidate"]["conditional"])
        self.assertEqual(result["candidate"]["min_packages"],2)
    def test_app_and_pant_stay_conditional(self):
        result=validate(card(app_required=True,deposit_extra=True,max_packages=2,description="app-bruker, maks 2, + pant"),TODAY)
        self.assertEqual(result["status"],"review_only")
        self.assertTrue(result["candidate"]["conditional"])
    def test_fail_closed(self):
        for patch in [dict(description="2 for"),dict(description="PR KG"),dict(description="PR HG"),dict(description="appdeal"),dict(description="maks 2"),dict(description="+ pant"),dict(description="ulike smaker"),dict(valid_until="2026-12-13"),dict(observed_on="2026-12-15"),dict(complete_review=False),dict(basis="bundle"),dict(price_minor="9"),dict(currency="NOK"),dict(source_url="https://evil.example/ukens-tilbud"),dict(app_required=None),dict(quantity=None),dict(min_packages=3,max_packages=2)]:
            with self.subTest(patch=patch):
                result=validate(card(**patch),TODAY)
                self.assertEqual(result["status"],"blocked")
                self.assertFalse(result["automatic_write"])
                self.assertNotIn("candidate",result)
    def test_expiry_inclusive(self):
        self.assertEqual(validate(card(valid_until="2026-12-14"),TODAY)["status"],"review_only")
if __name__=="__main__":
    unittest.main()
