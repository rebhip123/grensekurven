import test from "node:test";
import assert from "node:assert/strict";
import { shoppingStoreGroups } from "../src/lib/shoppingStoreGroups.js";
const local = (id="a",name="MaxiMat Nordby") => ({store_country:"SE",channel:"store",location_verified:true,store_id:id,store_name:name});
const row = (id,obs,extra={}) => ({item:{id},seCost:20,seInfo:{obs},...extra});
test("distinct branches stay distinct and online, missing and demo rows stay separate",()=>{
  const rows=[
    row("1",local()),row("2",local()),
    row("3",local("b","MaxiMat Svinesund")),
    row("4",{...local(),channel:"online"}),
    row("5",{...local(),location_verified:false}),
    row("6",local(),{seCost:null}),
    row("7",local(),{seInfo:{demo:true,obs:local()}}),
  ];
  const before=JSON.stringify(rows);
  const groups=shoppingStoreGroups(rows);
  assert.deepEqual(groups.map(g=>[g.key,g.rows.map(r=>r.item.id)]),[
    ["store:a",["1","2"]],["store:b",["3"]],["online",["4"]],["reference",["5"]],["missing",["6"]],["demo",["7"]]
  ]);
  assert.equal(groups.flatMap(g=>g.rows).length,rows.length);
  assert.equal(JSON.stringify(rows),before);
});
test("all components must come from the same verified Swedish store",()=>{
  const multi=(id,parts)=>row(id,null,{seInfo:{parts:parts.map(obs=>({obs}))}});
  const rows=[multi("1",[local(),local()]),multi("2",[local(),local("b")]),
    multi("3",[local(),{...local(),location_verified:false}]),row("4",{...local(),store_id:null}),
    row("5",{...local(),store_country:"NO"}),row("6",null)];
  const groups=shoppingStoreGroups(rows);
  assert.deepEqual(groups.map(g=>[g.key,g.rows.map(r=>r.item.id)]),[
    ["store:a",["1"]],["reference",["2","3","4","5","6"]]
  ]);
});
test("empty list has no groups",()=>assert.deepEqual(shoppingStoreGroups([]),[]));
