// Ảnh chụp số liệu để đối soát trước / sau chuyển đổi (D-07) – đếm tài liệu, tổng số lượng / giá trị, băm từng tài liệu không đổi.
import { createHash } from 'node:crypto';
const num = v => typeof v === 'number' ? v : +String(v ?? '').replace(/\./g, '').replace(',', '.') || 0;
const H = o => createHash('sha256').update(JSON.stringify(o, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k,v[k]])) : v)).digest('hex');
export async function snapshot(db) {
  const C = ['users', 'projects', 'tasks', 'items', 'item_costs', 'stock_moves', 'stock_move_costs', 'receipts', 'fin_tx', 'po_track', 'perm_audit', 'templates'];
  const out = { at: new Date().toISOString(), version: 2, inventory:{}, costs:{}, priceFields:0, counts: {}, sums: {}, hash: {} };
  for (const c of C) { const sn = await db.collection(c).get(); out.counts[c] = sn.size; out.hash[c] = {}; sn.docs.forEach(d => out.hash[c][d.id] = H(d.data()));
    if (c === 'items') for(const d of sn.docs){
      const v=d.data(), priced=Object.hasOwn(v,'price');
      if(priced) out.priceFields++;
      out.inventory[d.id]={qty:num(v.qty), value:priced?Math.round(num(v.qty)*num(v.price)):null};
    }
    if(c === 'item_costs') for(const d of sn.docs) out.costs[d.id]={qty:num(d.data().qty),value:num(d.data().value)};
    if(c === 'stock_moves') for(const d of sn.docs) {
      const v=d.data();
      if(Object.hasOwn(v,'total') || (v.items||[]).some(x=>Object.hasOwn(x,'price'))) out.priceFields++;
    }
    if (c === 'items') out.sums.item_qty = sn.docs.reduce((s, d) => s + num(d.data().qty), 0);
    if (c === 'item_costs') out.sums.item_value = sn.docs.reduce((s, d) => s + num(d.data().value), 0);
    if (c === 'stock_moves') { out.sums.move_qty_in = 0; out.sums.move_qty_out = 0; out.sums.move_value_legacy = 0; sn.docs.forEach(d => { const m = d.data(); (m.items || []).forEach(x => { if (m.type === 'in') out.sums.move_qty_in += num(x.qty); if (m.type === 'out') out.sums.move_qty_out += num(x.qty); out.sums.move_value_legacy += num(x.qty) * num(x.price); }); }); }
    if (c === 'stock_move_costs') out.sums.ledger_value = sn.docs.reduce((s, d) => s + (d.data().lines || []).reduce((a, l) => a + num(l.vIn) + num(l.vOut), 0), 0);
    if (c === 'fin_tx') out.sums.fin_tx = sn.docs.reduce((s, d) => s + num(d.data().amount), 0);
    if (c === 'tasks') out.sums.forms_total = sn.docs.filter(d => d.data().kind === 'form').reduce((s, d) => s + num((d.data().form || {}).total), 0); }
  const pr = await db.collection('projects').get(); out.counts.entries = 0; out.sums.entries = 0;
  for (const p of pr.docs) { const e = await db.collection('project_costs/' + p.id + '/entries').get(); out.counts.entries += e.size; out.sums.entries += e.docs.reduce((s, d) => s + num(d.data().amount), 0); }
  return out;
}
