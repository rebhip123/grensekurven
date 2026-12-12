#!/usr/bin/env python3
"""Read-only probe of the official tax-inclusive EU workbook.
Print relevant cells with coordinates, never infer columns or import a price.
Uses only Python standard library and an official Commission URL.
"""
import io
import json
import re
import urllib.request
import zipfile
import xml.etree.ElementTree as ET

URL = "https://energy.ec.europa.eu/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202024-02-19.xlsx"
MAX_BYTES = 2_000_000
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
req = urllib.request.Request(URL, headers={"User-Agent": "Grensekurven source verification/1.0"})
with urllib.request.urlopen(req, timeout=20) as response:
    from urllib.parse import urlparse
    host = urlparse(response.geturl()).hostname or ""
    if host != "ec.europa.eu" and not host.endswith(".ec.europa.eu"):
        raise ValueError("Unexpected download host")
    data = response.read(MAX_BYTES + 1)
if len(data) > MAX_BYTES:
    raise ValueError("Workbook exceeds expected size")
with zipfile.ZipFile(io.BytesIO(data)) as archive:
    if sum(i.file_size for i in archive.infolist()) > 10_000_000:
        raise ValueError("Unexpected expanded workbook size")
    strings = []
    if "xl/sharedStrings.xml" in archive.namelist():
        root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
        strings = ["".join(t.text or "" for t in s.findall(".//s:t", NS))
                   for s in root.findall("s:si", NS)]
    matches = 0
    for name in archive.namelist():
        if not re.fullmatch(r"xl/worksheets/sheet\d+\.xml", name):
            continue
        root = ET.fromstring(archive.read(name))
        rows = []
        for row in root.findall(".//s:row", NS):
            cells = {}
            for cell in row.findall("s:c", NS):
                value = cell.findtext("s:v", default="", namespaces=NS)
                if cell.get("t") == "s" and value:
                    value = strings[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in cell.findall(".//s:t", NS))
                if value:
                    cells[cell.get("r", "")] = value[:240]
            if cells:
                rows.append(cells)
        sweden = [r for r in rows if any(v.strip().casefold() in {"sweden", "sverige", "se", "sweden (se)"} for v in r.values())]
        if not sweden:
            continue
        matches += len(sweden)
        print(json.dumps({"sheet": name, "header_rows": rows[:12], "sweden_rows": sweden},
                         ensure_ascii=False))
    if not matches:
        raise ValueError("No unambiguous Sweden row; workbook requires inspection")
print("EU workbook retrieved; cells above are evidence only, not parsed prices.")
