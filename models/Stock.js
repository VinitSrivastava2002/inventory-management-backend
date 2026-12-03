const mongoose = require('mongoose');
// One row per product per bin
const schema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    bin: { type: mongoose.Schema.Types.ObjectId, required: true },
    binLabel: { type: String },
    quantity: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);
schema.index({ product: 1, warehouse: 1, bin: 1 }, { unique: true });
module.exports = mongoose.model('Stock', schema);
