import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location("pilot",Path(__file__).with_name("image-coverage-pilot.py"))
pilot=importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)
class TestPilot(unittest.TestCase):
    def test_valid_checksum(self):
        self.assertTrue(pilot.valid_gtin("5449000273550"))
        self.assertTrue(pilot.valid_gtin("3073780522441"))
        self.assertFalse(pilot.valid_gtin("3073780522442"))
    def test_exclusion(self):
        row={"country":"SE","barcode":"5449000273550","image_url":""}
        self.assertTrue(pilot.eligible(row))
        for key in ("is_demo","is_sample","is_variant_group","package_uncertain","sold_by_weight"):
            self.assertFalse(pilot.eligible({**row,key:"true"}))
        self.assertFalse(pilot.eligible({**row,"image_url":"https://example.org/old.jpg"}))
        self.assertFalse(pilot.eligible({**row,"barcode":"2355022800007"}))
    def test_dedup(self):
        row={"country":"SE","barcode":"5449000273550","name":"Cola"}
        self.assertEqual(len(pilot.candidates([row,row])),1)
    def test_priority(self):
        cross={"country":"SE","barcode":"5449000273550","name":"Pasta"}
        priority={"country":"SE","barcode":"3073780522441","name":"Kaffe"}
        other={"country":"SE","barcode":"8004769254089","name":"Other"}
        norwegian={**cross,"country":"NO"}
        self.assertEqual(list(pilot.prioritize([other,priority,cross,norwegian])),
            [cross["barcode"],priority["barcode"],other["barcode"]])
        self.assertEqual(list(pilot.prioritize([other,priority,cross,{**norwegian,"is_demo":"true"}])),
            [priority["barcode"],cross["barcode"],other["barcode"]])
    def test_food_priorities(self):
        for name, brand in [("Melitta Kaffefilter","Melitta"),("Coca-Cola Zero","Fanta"),("NAN PRO 1","Nestlé"),("HiPP 1","HiPP"),("Pampers Blöjor","Pampers"),("Tvättmedel","Via")]:
            self.assertIsNone(pilot.food_group({"name":name,"brand":brand}),name)
        self.assertIsNone(pilot.food_group({"name":"Original 100","category":"Kaffefilter"}))
        for name, group in [("Pepsi Max","drinks"),("Nötfärs","meat"),("Kycklingfilé","meat"),("Hushållsost","dairy"),("Kaffe","coffee"),("Barnmat","baby_food")]:
            self.assertEqual(pilot.food_group({"name":name}),group,name)
    def test_diverse_pilot(self):
        def code(n):
            base=str(n).zfill(12)
            return base+str((-sum(int(d)*(3 if i%2==0 else 1) for i,d in enumerate(reversed(base))))%10)
        def row(n,name,brand=""):
            return {"country":"SE","barcode":code(730000000000+n),"name":name,"brand":brand}
        items=[row(i,"Kaffe") for i in range(1,8)]
        items += [row(8,"Bacon"),row(9,"Pepsi Max"),row(10,"Ost"),row(11,"Kaffefilter"),row(12,"Coca-Cola Zero","Fanta"),row(13,"NAN PRO")]
        ordered=list(pilot.prioritize(items))
        self.assertEqual(ordered[:4],[items[7]["barcode"],items[8]["barcode"],items[9]["barcode"],items[0]["barcode"]])
        self.assertEqual(len(ordered),10)
        self.assertNotIn(items[-1]["barcode"],ordered)
    def test_assess(self):
        code="5449000273550"
        data={"status":1,"product":{"code":code,"image_front_url":"https://images.openfoodfacts.org/images/products/test.jpg"}}
        self.assertEqual(pilot.assess(code,data)["status"],"manual_review")
        self.assertEqual(pilot.assess("123",data)["status"],"barcode_mismatch")
        data["product"]["image_front_url"]="https://example.org/image.jpg"
        self.assertEqual(pilot.assess(code,data)["status"],"no_valid_front_image")
if __name__=="__main__":
    unittest.main()
