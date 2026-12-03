// Demo data: npm run seed
// Creates 55 products, 8 suppliers, 3 warehouses (18 bins), 15 purchase orders,
// plus the stock rows and movement history that go with them.
require('dotenv').config();
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const mongoose = require('mongoose');
const Product = require('./models/Product');
const Supplier = require('./models/Supplier');
const Warehouse = require('./models/Warehouse');
const PurchaseOrder = require('./models/PurchaseOrder');
const Stock = require('./models/Stock');
const StockMovement = require('./models/StockMovement');
const { changeStock } = require('./utils/helpers');

// small seeded random so every run gives the same demo data
let s = 42;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const daysAgo = (d) => new Date(Date.now() - d * 86400000);

// [name, sku, category, unit, minStock, approx unit price (INR)]
const P = [
  // Stationery
  ['A4 Copy Paper (500 sheets)', 'PAP-A4-500', 'Stationery', 'ream', 50, 260],
  ['A3 Copy Paper (500 sheets)', 'PAP-A3-500', 'Stationery', 'ream', 20, 520],
  ['Ballpoint Pen Blue', 'PEN-BLU-01', 'Stationery', 'box', 20, 120],
  ['Ballpoint Pen Black', 'PEN-BLK-01', 'Stationery', 'box', 20, 120],
  ['Gel Pen Pack of 10', 'PEN-GEL-10', 'Stationery', 'pack', 15, 180],
  ['Permanent Marker', 'MRK-PRM-12', 'Stationery', 'box', 10, 240],
  ['Whiteboard Marker', 'MRK-WBD-12', 'Stationery', 'box', 12, 260],
  ['Highlighter Yellow', 'HLT-YEL-10', 'Stationery', 'box', 10, 200],
  ['Stapler Heavy Duty', 'STP-HD-01', 'Stationery', 'pcs', 10, 350],
  ['Staple Pins 24/6', 'STP-PIN-24', 'Stationery', 'box', 40, 30],
  ['Spiral Notebook A5', 'NTB-A5-200', 'Stationery', 'pcs', 60, 85],
  ['Sticky Notes 3x3', 'STK-NOTE-33', 'Stationery', 'pack', 30, 70],
  // Packaging
  ['Corrugated Box 12x12', 'BOX-1212', 'Packaging', 'pcs', 200, 28],
  ['Corrugated Box 18x12', 'BOX-1812', 'Packaging', 'pcs', 150, 38],
  ['Corrugated Box 24x18', 'BOX-2418', 'Packaging', 'pcs', 100, 65],
  ['Packing Tape 48mm', 'TAPE-48', 'Packaging', 'roll', 100, 45],
  ['Bubble Wrap Roll 50m', 'BUB-WRP-50', 'Packaging', 'roll', 25, 650],
  ['Stretch Film 18 inch', 'STR-FLM-18', 'Packaging', 'roll', 30, 420],
  ['Poly Mailer Bag Large', 'PLY-MLR-L', 'Packaging', 'pcs', 500, 6],
  ['Zip Lock Bag Small', 'ZIP-BAG-S', 'Packaging', 'pack', 80, 55],
  ['Fragile Stickers (500)', 'STK-FRG-500', 'Packaging', 'roll', 20, 190],
  ['Pallet Strapping Band', 'STRP-BND-15', 'Packaging', 'roll', 15, 780],
  // Electronics
  ['USB-C Cable 1m', 'USB-C-1M', 'Electronics', 'pcs', 80, 160],
  ['HDMI Cable 2m', 'HDMI-2M', 'Electronics', 'pcs', 40, 240],
  ['Wireless Mouse', 'MSE-WL-01', 'Electronics', 'pcs', 30, 450],
  ['USB Keyboard', 'KBD-USB-01', 'Electronics', 'pcs', 25, 520],
  ['Power Bank 20000mAh', 'PWR-BNK-20K', 'Electronics', 'pcs', 20, 1450],
  ['LED Bulb 9W', 'LED-9W', 'Electronics', 'pcs', 150, 75],
  ['Extension Board 4 Socket', 'EXT-BRD-4', 'Electronics', 'pcs', 40, 380],
  ['AA Batteries (10 pack)', 'BAT-AA-10', 'Electronics', 'pack', 60, 210],
  ['USB Barcode Scanner', 'BCS-USB-01', 'Electronics', 'pcs', 5, 2400],
  // Cleaning
  ['Floor Cleaner 5L', 'CLN-FLR-5L', 'Cleaning', 'can', 20, 520],
  ['Hand Wash 500ml', 'CLN-HWS-500', 'Cleaning', 'bottle', 60, 95],
  ['Sanitizer 5L', 'CLN-SAN-5L', 'Cleaning', 'can', 15, 780],
  ['Garbage Bags 30L', 'GRB-BAG-30', 'Cleaning', 'pack', 50, 110],
  ['Microfiber Cloth', 'CLN-MFC-01', 'Cleaning', 'pcs', 100, 40],
  ['Mop Set', 'CLN-MOP-01', 'Cleaning', 'set', 10, 650],
  ['Toilet Cleaner 1L', 'CLN-TLT-1L', 'Cleaning', 'bottle', 30, 130],
  ['Paper Towel Roll', 'CLN-PTR-01', 'Cleaning', 'roll', 80, 60],
  // Pantry
  ['Tea Bags (100 count)', 'PAN-TEA-100', 'Pantry', 'box', 20, 280],
  ['Instant Coffee 200g', 'PAN-COF-200', 'Pantry', 'jar', 15, 450],
  ['Sugar 1kg', 'PAN-SUG-1K', 'Pantry', 'kg', 40, 48],
  ['Mineral Water 20L', 'PAN-WTR-20L', 'Pantry', 'can', 30, 90],
  ['Paper Cups 200ml', 'PAN-CUP-200', 'Pantry', 'pack', 60, 85],
  ['Disposable Plates (50)', 'PAN-PLT-50', 'Pantry', 'pack', 40, 110],
  ['Assorted Biscuits', 'PAN-BIS-24', 'Pantry', 'carton', 10, 420],
  ['Milk Powder 1kg', 'PAN-MLK-1K', 'Pantry', 'pack', 12, 520],
  // Safety
  ['Safety Helmet', 'SAF-HLM-01', 'Safety', 'pcs', 30, 280],
  ['Safety Gloves', 'SAF-GLV-01', 'Safety', 'pair', 80, 65],
  ['Safety Shoes Size 9', 'SAF-SHO-09', 'Safety', 'pair', 20, 1250],
  ['Hi-Vis Vest', 'SAF-VST-01', 'Safety', 'pcs', 40, 180],
  ['Ear Plugs (100)', 'SAF-EAR-100', 'Safety', 'box', 10, 650],
  ['N95 Masks (20)', 'SAF-N95-20', 'Safety', 'box', 25, 480],
  ['First Aid Kit', 'SAF-FAK-01', 'Safety', 'kit', 8, 950],
  ['Fire Extinguisher 4kg', 'SAF-FEX-4K', 'Safety', 'pcs', 6, 2800],
];

const SUPPLIERS = [
  ['Sharma Paper Traders', 'R. Sharma', 'sales@sharmapaper.example', '+91 98100 00001', 'Okhla Industrial Area, New Delhi'],
  ['PackWell Industries', 'A. Mehta', 'orders@packwell.example', '+91 98100 00002', 'Sector 63, Noida'],
  ['TechNova Distributors', 'S. Kapoor', 'b2b@technova.example', '+91 98100 00003', 'Nehru Place, New Delhi'],
  ['CleanCo Supplies', 'P. Verma', 'sales@cleanco.example', '+91 98100 00004', 'Bahadurgarh, Haryana'],
  ['Daily Pantry Wholesale', 'M. Khan', 'orders@dailypantry.example', '+91 98100 00005', 'Azadpur Mandi, New Delhi'],
  ['SafeGuard Industrial', 'N. Singh', 'info@safeguard.example', '+91 98100 00006', 'Sector 18, Gurugram'],
  ['OfficeMart India', 'K. Gupta', 'care@officemart.example', '+91 98100 00007', 'Karol Bagh, New Delhi'],
  ['Bharat Packaging Co.', 'V. Joshi', 'sales@bharatpack.example', '+91 98100 00008', 'Ghaziabad, Uttar Pradesh'],
];
// which supplier usually sells which category
const SUP_BY_CAT = { Stationery: [0, 6], Packaging: [1, 7], Electronics: [2], Cleaning: [3], Pantry: [4], Safety: [5] };

(async () => {
const DB_NAME = 'InventoryDB'; // must match db/index.js
await mongoose.connect(`${process.env.MONGODB_URL}/${DB_NAME}`);
  console.log('Connected. Clearing old data…');
  await Promise.all([Product, Supplier, Warehouse, PurchaseOrder, Stock, StockMovement].map((m) => m.deleteMany()));

  const products = await Product.insertMany(P.map(([name, sku, category, unit, minStock]) => ({ name, sku, category, unit, minStock })));
  const suppliers = await Supplier.insertMany(SUPPLIERS.map(([name, contactPerson, email, phone, address]) => ({ name, contactPerson, email, phone, address })));

  const warehouses = await Warehouse.create([
    { name: 'Warehouse A', location: 'Delhi', racks: [
      { name: 'Rack 1', bins: ['A1', 'A2', 'A3', 'A4'].map((name) => ({ name })) },
      { name: 'Rack 2', bins: ['B1', 'B2', 'B3', 'B4'].map((name) => ({ name })) } ] },
    { name: 'Warehouse B', location: 'Noida', racks: [
      { name: 'Rack 1', bins: ['C1', 'C2', 'C3', 'C4'].map((name) => ({ name })) },
      { name: 'Rack 2', bins: ['D1', 'D2', 'D3'].map((name) => ({ name })) } ] },
    { name: 'Warehouse C', location: 'Gurugram', racks: [
      { name: 'Rack 1', bins: ['E1', 'E2', 'E3'].map((name) => ({ name })) } ] },
  ]);

  // flat list of every bin
  const bins = [];
  warehouses.forEach((wh) => wh.racks.forEach((rack) => rack.bins.forEach((bin) => bins.push({
    warehouse: wh._id, bin: bin._id, label: `${rack.name} / ${bin.name}`, full: `${wh.name} / ${rack.name} / ${bin.name}`,
  }))));

  const supplierFor = (p, k) => { const list = SUP_BY_CAT[p.category]; return suppliers[list[k % list.length]]; };
  const priceOf = (i) => Math.round(P[i][5] * (0.85 + rnd() * 0.15) * 100) / 100;
  const isLow = (i) => i % 9 === 4; // these end up below minimum stock

  let poNo = 0;
  const makePO = async ({ lines, status, daysOld, received = 0, note }) => {
    // lines: [{ idx, qty }]
    poNo += 1;
    const createdAt = daysAgo(daysOld);
    const supplier = supplierFor(products[lines[0].idx], poNo);
    const items = lines.map((l) => ({
      product: products[l.idx]._id, quantity: l.qty, price: priceOf(l.idx),
      receivedQty: received === 0 ? 0 : received === 1 ? l.qty : Math.ceil(l.qty / 2),
    }));
    const history = [{ status: status === 'Draft' ? 'Draft' : 'Pending', at: createdAt, note: 'Created' }];
    const recvAt = new Date(createdAt.getTime() + 3 * 86400000);
    if (['Partially Received', 'Received'].includes(status)) history.push({ status, at: recvAt, note: 'Stock received' });
    if (status === 'Cancelled') history.push({ status, at: new Date(createdAt.getTime() + 86400000), note: 'Supplier could not deliver' });

    const po = {
      poNumber: `PO-${String(poNo).padStart(5, '0')}`, supplier: supplier._id, items, status,
      expectedDate: new Date(createdAt.getTime() + 7 * 86400000), notes: note, statusHistory: history, createdAt,
    };

    // apply stock for received lines
    if (received) {
      const receiptItems = [];
      for (let n = 0; n < items.length; n++) {
        const b = bins[(lines[n].idx * 7) % bins.length];
        await changeStock({ product: items[n].product, warehouse: b.warehouse, bin: b.bin, label: b.label }, items[n].receivedQty);
        await StockMovement.create({
          product: items[n].product, type: 'RECEIVE', quantity: items[n].receivedQty,
          to: { warehouse: b.warehouse, bin: b.bin, label: b.full }, reference: po.poNumber,
          reason: 'Goods received', createdAt: recvAt,
        });
        receiptItems.push({ product: items[n].product, quantity: items[n].receivedQty, location: b.full });
      }
      po.receipts = [{ items: receiptItems, note: `Challan ${1000 + poNo}`, createdAt: recvAt }];
    }
    await PurchaseOrder.create(po);
  };

  // 10 received / partially received orders that stock products 0..49
  for (let k = 0; k < 10; k++) {
    const lines = [];
    for (let j = 0; j < 5; j++) {
      const idx = k * 5 + j;
      const min = P[idx][4];
      lines.push({ idx, qty: isLow(idx) ? Math.max(1, Math.ceil(min * 0.6)) : Math.ceil(min * (1.5 + rnd() * 2.5)) });
    }
    await makePO({ lines, status: k < 7 ? 'Received' : 'Partially Received', received: k < 7 ? 1 : 0.5, daysOld: 70 - k * 6, note: 'Regular monthly order' });
  }

  const q = (idx, mult = 2) => ({ idx, qty: Math.ceil(P[idx][4] * mult) });
  await makePO({ lines: [q(50), q(51), q(2)], status: 'Pending', daysOld: 4, note: 'New safety items + restock' });
  await makePO({ lines: [q(52), q(12, 3)], status: 'Pending', daysOld: 2, note: 'Urgent' });
  await makePO({ lines: [q(53), q(54), q(22)], status: 'Draft', daysOld: 1, note: 'Waiting for budget approval' });
  await makePO({ lines: [q(30), q(31)], status: 'Cancelled', daysOld: 9, note: 'Cancelled, supplier out of stock' });
  await makePO({ lines: [4, 13, 22, 31, 40].map((i) => q(i, 3)), status: 'Pending', daysOld: 1, note: 'Restock low items' });

  // a few transfers between bins / warehouses
  const moveAt = (d) => daysAgo(d);
  const transferIdx = [0, 3, 12, 20, 27, 35];
  for (let n = 0; n < transferIdx.length; n++) {
    const idx = transferIdx[n];
    const src = await Stock.findOne({ product: products[idx]._id });
    if (!src) continue;
    const qty = Math.max(1, Math.floor(src.quantity / 3));
    let dest = bins[(n * 5 + 3) % bins.length];
    if (String(dest.bin) === String(src.bin)) dest = bins[(n * 5 + 4) % bins.length];
    const from = bins.find((b) => String(b.bin) === String(src.bin));
    await changeStock({ product: src.product, warehouse: src.warehouse, bin: src.bin, label: from.label }, -qty);
    await changeStock({ product: src.product, warehouse: dest.warehouse, bin: dest.bin, label: dest.label }, qty);
    await StockMovement.create({
      product: src.product, type: 'TRANSFER', quantity: qty,
      from: { warehouse: from.warehouse, bin: from.bin, label: from.full },
      to: { warehouse: dest.warehouse, bin: dest.bin, label: dest.full },
      reason: 'Rebalancing between warehouses', createdAt: moveAt(12 - n),
    });
  }

  // adjustments: found stock, damaged stock, and a few that push items below minimum
  const adjust = async (idx, type, qty, reason, d) => {
    const src = await Stock.findOne({ product: products[idx]._id, quantity: { $gt: 0 } });
    if (!src) return;
    const b = bins.find((x) => String(x.bin) === String(src.bin));
    qty = type === 'ADJUST_OUT' ? Math.min(qty, src.quantity) : qty;
    if (qty < 1) return;
    await changeStock({ product: src.product, warehouse: src.warehouse, bin: src.bin, label: b.label }, type === 'ADJUST_IN' ? qty : -qty);
    await StockMovement.create({
      product: src.product, type, quantity: qty, reason, createdAt: moveAt(d),
      [type === 'ADJUST_IN' ? 'to' : 'from']: { warehouse: b.warehouse, bin: b.bin, label: b.full },
    });
  };
  await adjust(9, 'ADJUST_IN', 10, 'Found during physical stock count', 6);
  await adjust(18, 'ADJUST_IN', 25, 'Found during physical stock count', 5);
  await adjust(6, 'ADJUST_OUT', 5, 'Damaged in handling', 8);
  await adjust(15, 'ADJUST_OUT', 6, 'Damaged in handling', 4);
  for (const idx of [8, 17, 26]) {
    const row = await Stock.findOne({ product: products[idx]._id });
    if (row) await adjust(idx, 'ADJUST_OUT', row.quantity - Math.floor(P[idx][4] / 2), 'Issued to departments / stock count correction', 3);
  }

  const [pc, sc, wc, poc, stc, mvc] = await Promise.all([Product, Supplier, Warehouse, PurchaseOrder, Stock, StockMovement].map((m) => m.countDocuments()));
  console.log(`Seed complete: ${pc} products, ${sc} suppliers, ${wc} warehouses (${bins.length} bins), ${poc} purchase orders, ${stc} stock rows, ${mvc} movements`);
  process.exit(0);
})().catch((e) => { console.error('Seed failed:', e); process.exit(1); });
