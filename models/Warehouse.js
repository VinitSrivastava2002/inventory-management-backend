const mongoose = require('mongoose');
const binSchema = new mongoose.Schema({ name: { type: String, required: true, trim: true } });
const rackSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  bins: [binSchema],
});
const schema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Warehouse name is required'], unique: true, trim: true },
    location: { type: String, trim: true },
    racks: [rackSchema],
  },
  { timestamps: true }
);
module.exports = mongoose.model('Warehouse', schema);
