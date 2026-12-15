"""One-off discovery of grocery coverage in the documented public search API.
Only aggregate counts, no app data, no retailer contact, no price persistence.
Not a recurring sync. No assertion of rights to republish data.
"""
import json
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen, HTTPRedirectHandler, build_opener
from urllib.error import HTTPError

QUERIES = ("Jarlsberg", "bacon tärnad", "kycklingfilé", "Pepsi Max", "Löfbergs kaffe")
BASE = "https://www.prisdatabasen.se/api/products/search.json"
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def summarize(payload):
    if isinstance(payload, list):
        rows = payload
    elif isinstance(payload, dict):
        rows = next((payload[k] for k in ("products","results","items","data") if isinstance(payload.get(k), list)), None)
    else:
        rows = None
    if rows is None:
        return {"status":"unknown_schema","top_level_keys":sorted(payload)[:20] if isinstance(payload,dict) else []}
    return {"status":"ok","returned":len(rows),"fields":sorted({k for row in rows if isinstance(row,dict) for k in row})[:40],
            "products_with_id":sum(isinstance(row,dict) and bool(row.get("id")) for row in rows)}

def run():
    opener = build_opener(NoRedirect())
    report = []
    for i, query in enumerate(QUERIES):
        try:
            req = Request(BASE+"?"+urlencode({"q":query,"limit":5}),headers={"Accept":"application/json","User-Agent":"Grensekurven coverage test (one-off)"})
            with opener.open(req,timeout=12) as response:
                raw = response.read(250001)
                if len(raw)>250000:
                    raise ValueError("response too large")
                result = summarize(json.loads(raw))
            report.append({"query":query,**result})
        except HTTPError as exc:
            report.append({"query":query,"status":"http_error","code":exc.code})
            # Never retry or work around a throttle, access block, redirect
            # or other HTTP failure during this one-off evaluation.
            break
        except (OSError, ValueError) as exc:
            report.append({"query":query,"status":"error","error_type":type(exc).__name__})
            break
        if i < len(QUERIES)-1:
            time.sleep(2)
    print(json.dumps({"source":BASE,"mode":"coverage_only","max_searches":5,"queries":report,"production_writes":0,"recurring_sync":False},ensure_ascii=False,indent=2))

if __name__=="__main__":
    run()
