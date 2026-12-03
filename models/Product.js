const mongoose = require('mongoose');
const schema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true },
    sku: { type: String, required: [true, 'SKU is required'], unique: true, trim: true, uppercase: true },
    category: { type: String, required: [true, 'Category is required'], trim: true },
    unit: { type: String, required: [true, 'Unit is required'], trim: true },
    minStock: { type: Number, default: 0, min: [0, 'Minimum stock cannot be negative'] },
  },
  { timestamps: true }
);
module.exports = mongoose.model('Product', schema);
