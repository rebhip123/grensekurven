#!/usr/bin/env python3
"""Read-only direct EU/ECB adapter. Only the official tax-inclusive URL is
eligible. Local files are diagnostic only; the workbook does not encode tax
status. Writes JSON to stdout, never to Base44 or a repository."""
import io
import json
import math
import re
import urllib.request
from urllib.parse import urlparse
import zipfile
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP

URL = "https://energy.ec.europa.eu/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en?filename=Weekly+Oil+Bulletin+Weekly+prices+with+Taxes+-+2026-09-21.xlsx"
ECB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml"
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
MAX_BYTES = 2_000_000

def require(ok, message):
    if not ok:
        raise ValueError(message)

def download(url, host):
    req = urllib.request.Request(url, headers={"User-Agent": "Grensekurven source verification/1.0"})
    with urllib.request.urlopen(req, timeout=20) as response:
        target = urlparse(response.geturl())
        require(target.scheme == "https" and target.hostname == host, "Unexpected download origin")
        data = response.read(MAX_BYTES + 1)
    require(len(data) <= MAX_BYTES, "Unexpected file size")
    return data

def workbook_values(data, today):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        require(sum(i.file_size for i in archive.infolist()) <= 10_000_000, "Unexpected expanded workbook size")
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        pr = workbook.find("s:workbookPr", NS)
        require(pr is None or pr.get("date1904", "0") in ("0", "false"), "Unexpected Excel date system")
        sheets = [n for n in archive.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml", n)]
        require(sheets == ["xl/worksheets/sheet1.xml"], "Unexpected workbook layout")
        strings = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            strings = ["".join(t.text or "" for t in s.findall(".//s:t", NS)) for s in root.findall("s:si", NS)]
        cells = {}
        for c in ET.fromstring(archive.read(sheets[0])).findall(".//s:c", NS):
            key = c.get("r")
            require(key and key not in cells, "Duplicate or missing cell address")
            val = c.findtext("s:v", default="", namespaces=NS)
            if c.get("t") == "s" and val:
                val = strings[int(val)]
            elif c.get("t") == "inlineStr":
                val = "".join(t.text or "" for t in c.findall(".//s:t", NS))
            cells[key] = val
    require(cells.get("A1", "").strip() == "in EUR", "Unexpected currency")
    require(cells.get("B1", "").strip().startswith("Euro-super 95") and "Automotive gas oil" in cells.get("C1", ""), "Unexpected fuel columns")
    require(cells.get("B2") == "1000 l" and cells.get("C2") == "1000 l", "Unexpected unit")
    serial = Decimal(cells["A2"])
    require(serial.is_finite() and serial == int(serial) and 40000 <= serial <= 60000, "Invalid Excel date")
    week = date(1899, 12, 30) + timedelta(days=int(serial))
    require(week.weekday() == 0 and 0 <= (today-week).days <= 21, "Future, stale or non-Monday observation")
    sweden = [key[1:] for key, val in cells.items() if re.fullmatch(r"A\d+", key) and val.strip() == "Sweden"]
    require(len(sweden) == 1, "Sweden missing or duplicated")
    b = Decimal(cells["B"+sweden[0]])
    d = Decimal(cells["C"+sweden[0]])
    require(all(x.is_finite() and Decimal(300) <= x <= Decimal(5000) for x in (b,d)), "Invalid EUR per 1000 litres")
    return week, b, d

def ecb_rate(data, week):
    root = ET.fromstring(data)
    matches = [Decimal(c.attrib["rate"]) for day in root.iter()
               if day.attrib.get("time") == week.isoformat()
               for c in day if c.attrib.get("currency") == "SEK" and "rate" in c.attrib]
    require(len(matches) == 1 and matches[0].is_finite() and Decimal(5) <= matches[0] <= Decimal(20),
            "No unambiguous same-day ECB SEK/EUR fixing; manual review")
    return matches[0]

def convert(b, d, rate):
    prices = [(x*rate/1000).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) for x in (b,d)]
    require(all(Decimal(5) <= x <= Decimal(60) for x in prices), "Unexpected SEK/l")
    return prices

def main():
    today = datetime.now(timezone.utc).date()
    week,b,d = workbook_values(download(URL,"energy.ec.europa.eu"), today)
    rate = ecb_rate(download(ECB,"www.ecb.europa.eu"), week)
    petrol,diesel = convert(b,d,rate)
    print(json.dumps({"source":"eu_weekly_oil_bulletin","source_url":URL,
      "currency":"SEK","unit":"liter","taxes_included":True,
      "price_date":week.isoformat(),"bensin95":float(petrol),"diesel":float(diesel),
      "conversion":{"source":"ECB","source_url":ECB,"date":week.isoformat(),
        "sek_per_eur":str(rate),"bensin95_eur_per_1000l":str(b),"diesel_eur_per_1000l":str(d),
        "method":"independent same-day ECB reference rate; not a verified original national currency quote"},
      "mode":"preview_only"},indent=2))

if __name__ == "__main__":
    main()
