const PlannedOutfit = require('../models/PlannedOutfit');
const Outfit = require('../models/Outfit');
const ClothingItem = require('../models/ClothingItem');

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const populate = (q) => q
  .populate({ path: 'outfit', populate: { path: 'items' } })
  .populate('items');

// GET /api/plans?from=YYYY-MM-DD&to=YYYY-MM-DD
exports.listPlans = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    const { from, to } = req.query;
    if (DAY.test(from || '') || DAY.test(to || '')) {
      filter.date = {};
      if (DAY.test(from || '')) filter.date.$gte = from;
      if (DAY.test(to || '')) filter.date.$lte = to;
    }
    const plans = await populate(PlannedOutfit.find(filter).sort({ date: 1 }).limit(400));
    res.json({ plans });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/plans/:date  { outfitId?, itemIds?, note? }  — create or replace the plan for that day
exports.savePlan = async (req, res) => {
  try {
    const { date } = req.params;
    if (!DAY.test(date)) return res.status(400).json({ message: 'Date must be YYYY-MM-DD' });
    const { outfitId, itemIds, note } = req.body || {};
    let outfit = null;
    if (outfitId) {
      outfit = await Outfit.findOne({ _id: outfitId, user: req.user._id }).select('_id');
      if (!outfit) return res.status(404).json({ message: 'Outfit not found' });
    }
    let items = [];
    if (Array.isArray(itemIds) && itemIds.length) {
      items = (await ClothingItem.find({ _id: { $in: itemIds.slice(0, 12) }, user: req.user._id }).select('_id')).map((i) => i._id);
    }
    if (!outfit && !items.length) return res.status(400).json({ message: 'Pick an outfit or some items' });
    await PlannedOutfit.findOneAndUpdate(
      { user: req.user._id, date },
      { outfit: outfit?._id || null, items, note: String(note || '').slice(0, 200) },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const plan = await populate(PlannedOutfit.findOne({ user: req.user._id, date }));
    res.json({ plan });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/plans/:date
exports.deletePlan = async (req, res) => {
  try {
    await PlannedOutfit.deleteOne({ user: req.user._id, date: req.params.date });
    res.json({ message: 'Plan removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
