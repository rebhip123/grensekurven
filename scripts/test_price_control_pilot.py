import unittest
from datetime import date
from price_control_pilot import audit, group

TODAY=date(2026,12,14)

def product(i="p",country="NO",name="Kjøttdeig"):
    return dict(id=i,country=country,name=name,brand="Test",quantity="400",unit="g",barcode="1234567890123",package_label="400 g",
        is_demo="false",is_sample="false",package_uncertain="false",is_variant_group="false",sold_by_weight="false")

def observation(i="o",pid="p",country="NO",**patch):
    return dict(dict(id=i,product_id=pid,source="meny" if country=="NO" else "mathem",store_country=country,currency="NOK" if country=="NO" else "SEK",channel="online",store_id="store",price_type="regular",price_basis="package",min_packages="",max_packages="",conditions="",membership_required="",deposit_extra="",valid_from="",valid_until="",is_current="true",is_demo="false",is_sample="false",price="20.50",confirmed_at="2026-12-10",source_url="https://meny.no/varer/test-1234567890123" if country=="NO" else "https://www.mathem.se/se/products/123-test/"),**patch)

class AuditTest(unittest.TestCase):
    def test_read_only_and_permission_gate(self):
        r=audit([product()],[observation()],[],TODAY)
        self.assertEqual(r["counts"]["selected"],1)
        self.assertEqual(r["production_writes"],0)
        self.assertEqual(r["network_requests"],0)
        self.assertFalse(r["pilot"][0]["automatic_fetch"])
        self.assertEqual(r["pilot"][0]["status"],"permission_unverified")

    def test_reject_conditions_bad_identity_currency_urls_and_future_dates(self):
        for patch in [dict(price_type="offer",valid_until="2026-12-13"),dict(conditions="Maks 2"),dict(deposit_extra="true"),dict(currency="SEK"),dict(source_url="https://evil.example/varer/test-1234567890123"),dict(source_url="https://meny.no/varer/test-1234567890123?secret=x"),dict(price="NaN"),dict(confirmed_at="2026-12-15"),dict(source="primat")]:
            with self.subTest(patch=patch):
                self.assertEqual(audit([product()],[observation(**patch)],[],TODAY)["counts"]["selected"],0)
        p=product()
        p["package_uncertain"]="true"
        self.assertEqual(audit([p],[observation()],[],TODAY)["counts"]["selected"],0)

    def test_expired_offer_counted_not_selected(self):
        r=audit([product()],[observation(price_type="offer",valid_until="2026-12-13")],[],TODAY)
        self.assertEqual(r["counts"]["expired_current"],1)
        self.assertEqual(r["counts"]["selected"],0)

    def test_deduplicate_and_cap_single_group(self):
        ps=[product(str(i)) for i in range(20)]
        obs=[observation(str(i),str(i)) for i in range(20)]
        obs.append(observation("extra","0"))
        r=audit(ps,obs,[],TODAY)
        self.assertEqual(r["counts"]["eligible_observations"],21)
        self.assertEqual(r["counts"]["selected"],4)
        self.assertEqual(len({x["product_id"] for x in r["pilot"]}),4)

    def test_discovery_group_not_identity(self):
        self.assertEqual(group(product(name="Bryggkaffe Mellanrost")),"coffee")
        self.assertEqual(group(product(name="Pizzarull med mozzarella")),"other")

    def test_refresh_intervals_and_due_dates(self):
        ps=[product("se_meat",country="SE"),product("se_fresh",country="SE"),
            product("se_other",country="SE",name="Pasta"),product("no_meat"),
            product("no_fresh"),product("no_other",name="Mel"),product("no_paired",name="Pasta")]
        obs=[observation("a","se_meat",country="SE",confirmed_at="2026-12-07"),
             observation("b","se_fresh",country="SE",confirmed_at="2026-12-08"),
             observation("c","se_other",country="SE",confirmed_at="2026-11-30"),
             observation("d","no_meat",confirmed_at="2026-11-30"),
             observation("e","no_fresh",confirmed_at="2026-12-01"),
             observation("f","no_other",confirmed_at="2026-11-14"),
             observation("g","no_paired",confirmed_at="2026-11-30")]
        matches=[dict(id="m",status="approved",is_sample="false",no_product_id="no_paired",se_product_id="se_other")]
        q=audit(ps,obs,matches,TODAY)["refresh_queue"]
        self.assertEqual(q["not_due"],3)
        self.assertEqual(q["selected"],4)
        self.assertEqual({x["product_id"]:x["interval_days"] for x in q["entries"]},
                         {"se_meat":7,"se_other":14,"no_meat":14,"no_other":30})
        self.assertTrue(all(x["due_date"]=="2026-12-14" for x in q["entries"]))
        self.assertEqual(q["automatic_fetch_count"],0)
        self.assertTrue(all(not x["automatic_fetch"] and not x["automatic_write"] for x in q["entries"]))

    def test_refresh_ambiguous_scope_never_falls_back(self):
        obs=[observation("old",confirmed_at="2026-11-01"),
             observation("new",confirmed_at="2026-12-12",price_type="offer")]
        q=audit([product()],obs,[],TODAY)["refresh_queue"]
        self.assertEqual(q["selected"],0)
        self.assertEqual(q["ambiguous_current_scope"],1)

    def test_refresh_bounded_country_budget_and_one_product_per_batch(self):
        ps=[product(c+str(i),country=c) for c in ("NO","SE") for i in range(25)]
        obs=[observation(p["id"],p["id"],country=p["country"],confirmed_at="2026-11-01") for p in ps]
        obs.append(observation("extra","NO0",confirmed_at="2026-10-01",store_id="another"))
        q=audit(ps,obs,[],TODAY)["refresh_queue"]
        self.assertEqual(q["selected"],30)
        self.assertEqual(q["due_by_country"],{"NO":26,"SE":25})
        self.assertEqual(q["budget_per_country"],{"SE":22,"NO":8})
        self.assertEqual(q["selected_by_country"],{"SE":22,"NO":8})
        self.assertEqual(len({x["product_id"] for x in q["entries"]}),30)
        self.assertTrue(all(x["country"]=="SE" for x in q["entries"][:22]))
        self.assertEqual(q["entries"][22]["observation_id"],"extra")
        self.assertEqual(sum(x["country"]=="SE" for x in q["entries"]),22)

    def test_refresh_is_deterministic(self):
        ps=[product("a"),product("b")]
        obs=[observation("a","a",confirmed_at="2026-11-01"),observation("b","b",confirmed_at="2026-10-01")]
        one=audit(ps,obs,[],TODAY)["refresh_queue"]
        two=audit(list(reversed(ps)),list(reversed(obs)),[],TODAY)["refresh_queue"]
        self.assertEqual(one,two)
        self.assertEqual(one["entries"][0]["product_id"],"b")

    def test_duplicate_id_fails_closed(self):
        with self.assertRaises(ValueError):
            audit([product(),product()],[observation()],[],TODAY)

if __name__=="__main__":
    unittest.main()
