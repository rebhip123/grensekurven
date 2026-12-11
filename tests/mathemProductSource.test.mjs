import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=name=>JSON.parse(readFileSync(new URL("../base44/entities/"+name+".jsonc",import.meta.url),"utf8"));
const baseline={
  "name": "Products",
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Produktnavn"
    },
    "brand": {
      "type": "string",
      "description": "Merke"
    },
    "category": {
      "type": "string",
      "description": "Kategori"
    },
    "barcode": {
      "type": "string",
      "description": "Strekkode / GTIN / EAN"
    },
    "quantity": {
      "type": "number",
      "description": "Totalt innhold i pakken, f.eks. 1000 (g/ml) eller 2 (l ved 4 × 0,5 l)"
    },
    "unit": {
      "type": "string",
      "description": "Enhet for quantity: kg, g, l, ml eller stk"
    },
    "package_label": {
      "type": "string",
      "description": "Pakningsstørrelse, f.eks. 1 kg eller 4 × 0,33 l"
    },
    "pack_count": {
      "type": "number",
      "description": "Antall enheter i pakken (1 = enkeltpakning, 4 = flerpakning)"
    },
    "package_uncertain": {
      "type": "boolean",
      "description": "Pakningsstørrelsen kunne ikke tolkes entydig – ekskluderes fra bekreftede besparelser"
    },
    "country": {
      "type": "string",
      "enum": [
        "NO",
        "SE"
      ],
      "description": "Land produktet selges i"
    },
    "source": {
      "type": "string",
      "enum": [
        "primat",
        "kassalapp",
        "meny",
        "oda",
        "openprices",
        "manual",
        "store_offers"
      ],
      "description": "Datakilde"
    },
    "source_product_id": {
      "type": "string",
      "description": "Leverandørens opprinnelige produkt-ID"
    },
    "source_url": {
      "type": "string",
      "description": "Lenke til produktet hos kilden"
    },
    "dedup_key": {
      "type": "string",
      "description": "Deduplisieringsnøkkel ved import"
    },
    "image_url": {
      "type": "string",
      "description": "Produktbilde"
    },
    "is_demo": {
      "type": "boolean",
      "description": "Eksempeldata – ikke ekte butikkpriser"
    },
    "variant_description": {
      "type": "string",
      "description": "Butikkens fulle variant- og pakningsbeskrivelse"
    },
    "is_variant_group": {
      "type": "boolean",
      "description": "Tilbudet dekker flere varianter eller størrelser, ikke en entydig SKU"
    },
    "sold_by_weight": {
      "type": "boolean",
      "description": "Pris per kg, veievare"
    },
    "image_source": {
      "type": "string",
      "enum": [
        "openfoodfacts",
        "openproductsfacts",
        "blocked"
      ],
      "description": "Hvor bildet kommer fra, eller «blocked» når oppslaget ikke ga et sikkert treff",
      "enumColors": [
        "green",
        "blue",
        "gray"
      ]
    },
    "image_source_url": {
      "type": "string",
      "description": "Produktsiden bildet er hentet fra (krediteringslenke)"
    },
    "image_license": {
      "type": "string",
      "description": "Lisens for bildet, f.eks. CC BY-SA 3.0"
    },
    "image_credit": {
      "type": "string",
      "description": "Kreditering som vises sammen med bildet"
    },
    "image_checked_at": {
      "type": "string",
      "description": "Når bildet eller det blokkerte oppslaget sist ble kontrollert"
    },
    "image_note": {
      "type": "string",
      "description": "Hvordan produktidentiteten ble bekreftet, eller hvorfor bildet ble blokkert"
    }
  },
  "required": [
    "name",
    "country",
    "source"
  ],
  "rls": {
    "read": {},
    "create": {
      "user_condition": {
        "role": "admin"
      }
    },
    "update": {
      "user_condition": {
        "role": "admin"
      }
    },
    "delete": {
      "user_condition": {
        "role": "admin"
      }
    }
  }
};
test("Mathem is the only additive Products schema change",()=>{
 const actual=read("Products");
 assert.equal(actual.properties.source.enum.filter(v=>v==="mathem").length,1);
 actual.properties.source.enum=actual.properties.source.enum.filter(v=>v!=="mathem");
 assert.deepEqual(actual,baseline);
});
test("existing sources and administrator access remain unchanged",()=>{
 const schema=read("Products");
 for(const v of [...baseline.properties.source.enum,"mathem"])assert.ok(schema.properties.source.enum.includes(v));
 assert.ok(!schema.properties.source.enum.includes("unknown-source"));
 assert.deepEqual(schema.required,baseline.required);
 assert.deepEqual(schema.rls,baseline.rls);
});
test("existing Stores and PriceObservations schemas remain untouched",()=>{
 assert.deepEqual(read("Stores"),{"name":"Stores","type":"object","properties":{"name":{"type":"string","description":"Butikknavn"},"country":{"type":"string","enum":["NO","SE"],"description":"Land"},"chain":{"type":"string","description":"Kjede, f.eks. meny, oda, willys, ica"},"external_store_id":{"type":"string","description":"Ekstern butikk-ID hos datakilden"},"channel":{"type":"string","enum":["store","online"],"description":"Om prisen gjelder fysisk butikk eller nettbutikk"},"source":{"type":"string","enum":["primat","kassalapp","meny","oda","openprices","mathem","manual","store_offers"],"description":"Datakilde"},"is_demo":{"type":"boolean","description":"Eksempeldata – ikke ekte butikker"},"location":{"type":"string"},"location_verified":{"type":"boolean"},"source_url":{"type":"string"}},"required":["name","country","source"],"rls":{"read":{},"create":{"user_condition":{"role":"admin"}},"update":{"user_condition":{"role":"admin"}},"delete":{"user_condition":{"role":"admin"}}}});
 assert.deepEqual(read("PriceObservations"),{"name":"PriceObservations","type":"object","properties":{"product_id":{"type":"string","description":"ID til Products"},"store_id":{"type":"string","description":"ID til Stores"},"store_name":{"type":"string","description":"Butikknavn (denormalisert)"},"store_chain":{"type":"string","description":"Kjede (denormalisert)"},"store_country":{"type":"string","enum":["NO","SE"],"description":"Butikkland (denormalisert)"},"source":{"type":"string","description":"Datakilde: primat, kassalapp eller manual"},"price_type":{"type":"string","enum":["regular","offer","member","multiprice","deposit"],"description":"Pristype: vanlig, kampanje, medlemspris, flerpakning, pant"},"price":{"type":"number","description":"Pris i egen valuta"},"currency":{"type":"string","description":"Valuta: NOK eller SEK"},"unit_price":{"type":"number","description":"Enhetspris, f.eks. kr/kg"},"unit_price_unit":{"type":"string","description":"Enhetsprisenhet: kg, l eller stk"},"min_packages":{"type":"number","description":"Antall pakker som må kjøpes for flerpakningstilbud"},"price_date":{"type":"string","description":"Prisens dato"},"confirmed_at":{"type":"string","description":"Når prisen sist ble kontrollert (Primat confirmed_at)"},"changed_at":{"type":"string","description":"Når prisen sist endret seg (Primat changed_at)"},"is_current":{"type":"boolean","description":"Gjeldende pris"},"is_demo":{"type":"boolean","description":"Eksempeldata – ikke ekte butikkpriser"},"raw":{"type":"string","description":"Full rå API-respons for prisen"},"price_basis":{"type":"string","enum":["package","bundle","unit"],"description":"Pris per pakke, samlet flerkjøpspris eller per vektenhet"},"source_url":{"type":"string"},"fetched_at":{"type":"string"},"valid_from":{"type":"string"},"valid_until":{"type":"string","description":"Siste gyldige dag, YYYY-MM-DD gjelder hele dagen i Europe/Stockholm"},"membership_required":{"type":"boolean"},"deposit_extra":{"type":"boolean"},"max_packages":{"type":"number"},"conditions":{"type":"string"},"dedup_key":{"type":"string"},"location_verified":{"type":"boolean"},"channel":{"type":"string","enum":["store","online"]}},"required":["product_id","store_id","price","currency","source"],"rls":{"read":{},"create":{"user_condition":{"role":"admin"}},"update":{"user_condition":{"role":"admin"}},"delete":{"user_condition":{"role":"admin"}}}});
 assert.ok(read("Stores").properties.source.enum.includes("mathem"));
 assert.equal(read("PriceObservations").properties.source.type,"string");
});
