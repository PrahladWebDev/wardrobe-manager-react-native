const mongoose = require('mongoose');

// An outfit planned for a future (or past) day on the Calendar.
// One plan per user per day; `date` is a local YYYY-MM-DD string so time zones
// never move it to the wrong day.
const plannedOutfitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    outfit: { type: mongoose.Schema.Types.ObjectId, ref: 'Outfit', default: null },
    items: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ClothingItem' }],
    note: { type: String, default: '', trim: true, maxlength: 200 },
  },
  { timestamps: true }
);
plannedOutfitSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('PlannedOutfit', plannedOutfitSchema);
