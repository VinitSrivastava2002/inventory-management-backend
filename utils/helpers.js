const Warehouse = require('../models/Warehouse');
const Stock = require('../models/Stock');

exports.asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

exports.httpError = (status, message) => {
  const e = new Error(message);
  e.status = status;
  return e;
};

// Confirms the bin belongs to the warehouse and returns a readable label ("Rack 1 / A1")
exports.resolveLocation = async (warehouseId, binId) => {
  const wh = await Warehouse.findById(warehouseId);
  if (!wh) throw exports.httpError(400, 'Warehouse not found');
  for (const rack of wh.racks) {
    const bin = rack.bins.id(binId);
    if (bin) return { warehouse: wh._id, bin: bin._id, label: `${rack.name} / ${bin.name}`, warehouseName: wh.name };
  }
  throw exports.httpError(400, 'Bin does not belong to the selected warehouse');
};

// Atomic stock change. Negative deltas fail if the bin does not hold enough.
exports.changeStock = async ({ product, warehouse, bin, label }, delta) => {
  if (delta < 0) {
    const doc = await Stock.findOneAndUpdate(
      { product, warehouse, bin, quantity: { $gte: -delta } },
      { $inc: { quantity: delta } },
      { new: true }
    );
    if (!doc) throw exports.httpError(400, `Insufficient stock in ${label}`);
    return doc;
  }
  return Stock.findOneAndUpdate(
    { product, warehouse, bin },
    { $inc: { quantity: delta }, $set: { binLabel: label } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};
