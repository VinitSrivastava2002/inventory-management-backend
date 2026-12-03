const router = require('express').Router();
const Warehouse = require('../models/Warehouse');
const Stock = require('../models/Stock');
const { asyncHandler, httpError } = require('../utils/helpers');

const find = async (id) => {
  const w = await Warehouse.findById(id);
  if (!w) throw httpError(404, 'Warehouse not found');
  return w;
};

router.get('/', asyncHandler(async (req, res) => res.json(await Warehouse.find().sort({ name: 1 }))));
router.post('/', asyncHandler(async (req, res) => res.status(201).json(await Warehouse.create(req.body))));

router.put('/:id', asyncHandler(async (req, res) => {
  const w = await find(req.params.id);
  if (req.body.name !== undefined) w.name = req.body.name;
  if (req.body.location !== undefined) w.location = req.body.location;
  await w.save();
  res.json(w);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (await Stock.exists({ warehouse: req.params.id, quantity: { $gt: 0 } }))
    throw httpError(400, 'Warehouse still holds stock. Transfer it out first.');
  await Warehouse.findByIdAndDelete(req.params.id);
  await Stock.deleteMany({ warehouse: req.params.id });
  res.json({ message: 'Deleted' });
}));

// Racks
router.post('/:id/racks', asyncHandler(async (req, res) => {
  const w = await find(req.params.id);
  if (!req.body.name) throw httpError(400, 'Rack name is required');
  w.racks.push({ name: req.body.name, bins: [] });
  await w.save();
  res.status(201).json(w);
}));

router.delete('/:id/racks/:rackId', asyncHandler(async (req, res) => {
  const w = await find(req.params.id);
  const rack = w.racks.id(req.params.rackId);
  if (!rack) throw httpError(404, 'Rack not found');
  const binIds = rack.bins.map((b) => b._id);
  if (await Stock.exists({ bin: { $in: binIds }, quantity: { $gt: 0 } }))
    throw httpError(400, 'Rack has bins with stock. Transfer it out first.');
  rack.deleteOne();
  await w.save();
  res.json(w);
}));

// Bins
router.post('/:id/racks/:rackId/bins', asyncHandler(async (req, res) => {
  const w = await find(req.params.id);
  const rack = w.racks.id(req.params.rackId);
  if (!rack) throw httpError(404, 'Rack not found');
  // accepts a single name or a comma separated list: "A1, A2, A3"
  const names = String(req.body.name || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!names.length) throw httpError(400, 'Bin name is required');
  names.forEach((name) => rack.bins.push({ name }));
  await w.save();
  res.status(201).json(w);
}));

router.delete('/:id/racks/:rackId/bins/:binId', asyncHandler(async (req, res) => {
  const w = await find(req.params.id);
  const rack = w.racks.id(req.params.rackId);
  if (!rack) throw httpError(404, 'Rack not found');
  if (await Stock.exists({ bin: req.params.binId, quantity: { $gt: 0 } }))
    throw httpError(400, 'Bin still holds stock. Transfer it out first.');
  const bin = rack.bins.id(req.params.binId);
  if (!bin) throw httpError(404, 'Bin not found');
  bin.deleteOne();
  await w.save();
  res.json(w);
}));

module.exports = router;
