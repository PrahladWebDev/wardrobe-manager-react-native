const cloudinary = require('../config/cloudinary');
const ClothingItem = require('../models/ClothingItem');
const WearLog = require('../models/WearLog');
const { removeBackgroundFromBuffer } = require('../utils/removeBackground');
const { lookupBarcode } = require('../utils/barcodeLookup');
const { scanReceipt } = require('../utils/ocr');
const Outfit = require('../models/Outfit');
const { destroyImages, itemImageUrls } = require('../utils/cloudinaryCleanup');

const escapeRegex = (s) => String(s).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DECLUTTER = ['', 'keep', 'donate', 'sell', 'gone'];

// Streams buffer up to Cloudinary and resolves with the resulting secure_url.
function uploadBufferToCloudinary(buffer, options = {}) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'wardrobe-manager', resource_type: 'image', ...options },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

// If removeBackground was requested and a key is configured, swap in the
// background-removed buffer; otherwise upload the original buffer untouched.
async function uploadOneFile(file, removeBg) {
  let buffer = file.buffer;
  if (removeBg) {
    const result = await removeBackgroundFromBuffer(buffer, file.originalname);
    if (result.success) buffer = result.buffer;
  }
  const uploaded = await uploadBufferToCloudinary(buffer);
  return uploaded.secure_url;
}

// Uploads every file in req.files (multer .array('images', 6)) in parallel and
// returns the resulting Cloudinary secure_urls, in the same order they were sent.
async function resolveUploadedImageUrls(req) {
  const removeBg = req.body.removeBackground === 'true' || req.body.removeBackground === true;
  const files = req.files && req.files.length ? req.files : (req.file ? [req.file] : []);
  if (!files.length) return [];
  return Promise.all(files.map((f) => uploadOneFile(f, removeBg)));
}

// GET /api/items?category=&season=&occasion=&search=&inLaundry=&favorite=&page=&limit=
exports.getItems = async (req, res) => {
  try {
    const { category, season, occasion, search, inLaundry, favorite, repairStatus } = req.query;
    const filter = { user: req.user._id };
    if (category) filter.category = category;
    if (season) filter.season = season;
    if (occasion) filter.occasions = occasion.toLowerCase();
    if (inLaundry !== undefined) filter.inLaundry = inLaundry === 'true';
    if (favorite !== undefined) filter.favorite = favorite === 'true';
    if (repairStatus) filter['repair.status'] = repairStatus;
    // Escaped, so typing ( or * can't break the search or slow the server down.
    if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      ClothingItem.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ClothingItem.countDocuments(filter),
    ]);

    const rotationDays = req.user.rotationDays || 0;
    const now = Date.now();
    const withRotation = items.map((it) => {
      const obj = it.toObject();
      obj.inCooldown = !!(
        rotationDays && it.lastWornAt && now - new Date(it.lastWornAt).getTime() < rotationDays * 24 * 60 * 60 * 1000
      );
      return obj;
    });

    res.json({
      items: withRotation,
      rotationDays,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), hasMore: skip + items.length < total },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/items/:id
exports.getItem = async (req, res) => {
  try {
    const item = await ClothingItem.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/items  (multipart field: images[], up to 6)
exports.createItem = async (req, res) => {
  try {
    const { name, category, color, season, occasions, brand, price, notes, favorite } = req.body;
    if (!name || !category) return res.status(400).json({ message: 'name and category are required' });

    let images = [];
    if (req.body.imageUrl) images = [req.body.imageUrl];
    const uploaded = await resolveUploadedImageUrls(req);
    if (uploaded.length) images = uploaded;

    const occasionsArr = Array.isArray(occasions)
      ? occasions
      : (occasions || '').split(',').map((o) => o.trim()).filter(Boolean);

    const item = await ClothingItem.create({
      user: req.user._id,
      name,
      category,
      color,
      season: season || 'all',
      occasions: occasionsArr,
      images,
      imageUrl: images[0] || '',
      brand,
      price: Number(price) || 0,
      notes,
      favorite: favorite === 'true' || favorite === true,
    });
    res.status(201).json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/items/:id
// New photos (if any) are appended to the existing gallery. Pass
// removeImages: ["<url>", ...] (JSON array or comma-separated string) in the
// body to drop specific photos from the gallery at the same time.
exports.updateItem = async (req, res) => {
  try {
    const item = await ClothingItem.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const fields = ['name', 'category', 'color', 'season', 'brand', 'notes', 'inLaundry', 'favorite'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    });
    if (req.body.price !== undefined) item.price = Number(req.body.price) || 0;
    if (req.body.occasions !== undefined) {
      item.occasions = Array.isArray(req.body.occasions)
        ? req.body.occasions
        : req.body.occasions.split(',').map((o) => o.trim()).filter(Boolean);
    }

    let images = item.images && item.images.length ? [...item.images] : (item.imageUrl ? [item.imageUrl] : []);

    if (req.body.removeImages !== undefined) {
      let toRemove = req.body.removeImages;
      try { toRemove = typeof toRemove === 'string' ? JSON.parse(toRemove) : toRemove; } catch (_) {
        toRemove = String(toRemove).split(',').map((s) => s.trim()).filter(Boolean);
      }
      if (Array.isArray(toRemove) && toRemove.length) {
        images = images.filter((url) => !toRemove.includes(url));
        // Free the space on Cloudinary too.
        destroyImages(toRemove).catch(() => {});
      }
    }

    const uploaded = await resolveUploadedImageUrls(req);
    if (uploaded.length) images = [...images, ...uploaded];

    item.images = images;
    item.imageUrl = images[0] || '';

    await item.save();
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/items/:id
exports.deleteItem = async (req, res) => {
  try {
    const item = await ClothingItem.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    await Promise.all([
      WearLog.deleteMany({ item: item._id }),
      // Outfits that used this piece simply lose it.
      Outfit.updateMany({ user: req.user._id, items: item._id }, { $pull: { items: item._id } }),
    ]);
    // Photos are removed from Cloudinary as well (best effort).
    destroyImages(itemImageUrls(item)).catch(() => {});
    res.json({ message: 'Item deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/items/:id/laundry  { inLaundry: true/false }
exports.toggleLaundry = async (req, res) => {
  try {
    const item = await ClothingItem.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    item.inLaundry = req.body.inLaundry !== undefined ? !!req.body.inLaundry : !item.inLaundry;
    await item.save();
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/items/:id/wear
exports.logWear = async (req, res) => {
  try {
    const item = await ClothingItem.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });
    item.wearCount += 1;
    item.lastWornAt = new Date();
    await item.save();
    await WearLog.create({ user: req.user._id, item: item._id, occasion: req.body.occasion || '' });
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/items/:id/repair
// Body: { status, notes, cost }. Stamps reportedAt/resolvedAt automatically
// based on the status transition so the tracker can show "in repair since X".
exports.updateRepair = async (req, res) => {
  try {
    const item = await ClothingItem.findOne({ _id: req.params.id, user: req.user._id });
    if (!item) return res.status(404).json({ message: 'Item not found' });

    const { status, notes, cost } = req.body;
    if (!item.repair) item.repair = { status: 'none', notes: '', cost: 0, reportedAt: null, resolvedAt: null };

    const prevStatus = item.repair.status;
    if (status !== undefined && ClothingItem.REPAIR_STATUSES.includes(status)) {
      item.repair.status = status;
      if (status === 'needs_repair' && prevStatus === 'none') {
        item.repair.reportedAt = new Date();
        item.repair.resolvedAt = null;
      }
      if (status === 'repaired' && prevStatus !== 'repaired') {
        item.repair.resolvedAt = new Date();
      }
      if (status === 'none') {
        item.repair.reportedAt = null;
        item.repair.resolvedAt = null;
      }
    }
    if (notes !== undefined) item.repair.notes = notes;
    if (cost !== undefined) item.repair.cost = Math.max(0, Number(cost) || 0);

    await item.save();
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/items/repairs — everything currently flagged damaged or in progress,
// plus recently-resolved repairs for a small history trail.
exports.getRepairs = async (req, res) => {
  try {
    const [active, resolved] = await Promise.all([
      ClothingItem.find({ user: req.user._id, 'repair.status': { $in: ['needs_repair', 'in_progress'] } }).sort({ 'repair.reportedAt': 1 }),
      ClothingItem.find({ user: req.user._id, 'repair.status': 'repaired' }).sort({ 'repair.resolvedAt': -1 }).limit(10),
    ]);
    res.json({ active, resolved });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/items/lookup-barcode?code=012345678905
// Used by the "Scan Barcode" quick-add flow to pre-fill name/brand/price.
exports.lookupBarcodeCode = async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) return res.status(400).json({ message: 'code query param is required' });
    const result = await lookupBarcode(code);
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/items/scan-receipt  (multipart field: image)
// Used by the "Scan Receipt" quick-add flow to pre-fill name/price via OCR.
exports.scanReceiptImage = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'image file is required' });
    const result = await scanReceipt(req.file.buffer, req.file.originalname);
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// POST /api/items/bulk  { ids: [...], action: 'laundry' | 'clean' | 'favorite' | 'unfavorite' | 'wear' }
// Changes many items in one go (multi-select on the Closet screen).
exports.bulkUpdate = async (req, res) => {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.slice(0, 200) : [];
    const { action } = req.body;
    if (!ids.length) return res.status(400).json({ message: 'Pick at least one item' });
    const filter = { _id: { $in: ids }, user: req.user._id };
    let update;
    if (action === 'laundry') update = { inLaundry: true };
    else if (action === 'clean') update = { inLaundry: false };
    else if (action === 'favorite') update = { favorite: true };
    else if (action === 'unfavorite') update = { favorite: false };
    else if (action === 'wear') {
      const items = await ClothingItem.find(filter).select('_id');
      const now = new Date();
      await ClothingItem.updateMany(filter, { $inc: { wearCount: 1 }, lastWornAt: now });
      await WearLog.insertMany(items.map((it) => ({ user: req.user._id, item: it._id, wornAt: now })));
      const fresh = await ClothingItem.find(filter);
      return res.json({ items: fresh, message: `Logged a wear for ${fresh.length} items` });
    } else return res.status(400).json({ message: 'Unknown action' });
    await ClothingItem.updateMany(filter, update);
    const items = await ClothingItem.find(filter);
    res.json({ items, message: `Updated ${items.length} items` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/items/declutter?days=90
// Pieces not worn for a long time (or never worn and added long ago), oldest
// first, with what the owner decided for each: keep / donate / sell / gone.
exports.getDeclutter = async (req, res) => {
  try {
    const days = Math.min(730, Math.max(30, Number(req.query.days) || 90));
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const items = await ClothingItem.find({
      user: req.user._id,
      $or: [
        { lastWornAt: { $lt: cutoff } },
        { lastWornAt: null, createdAt: { $lt: cutoff } },
      ],
    }).sort({ lastWornAt: 1, createdAt: 1 }).limit(200);
    const value = items.filter((i) => i.declutter !== 'keep').reduce((n, i) => n + (i.price || 0), 0);
    res.json({ days, items, idleValue: value });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/items/:id/declutter  { status: 'keep' | 'donate' | 'sell' | 'gone' | '' }
exports.setDeclutter = async (req, res) => {
  try {
    const status = String(req.body.status || '');
    if (!DECLUTTER.includes(status)) return res.status(400).json({ message: 'Unknown status' });
    const item = await ClothingItem.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { declutter: status, declutterAt: status ? new Date() : null },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json({ item });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/items/export.csv — the whole closet as a spreadsheet file.
exports.exportCsv = async (req, res) => {
  try {
    const items = await ClothingItem.find({ user: req.user._id }).sort({ category: 1, name: 1 }).lean({ virtuals: false });
    const cell = (v) => {
      const s = v === null || v === undefined ? '' : String(v);
      // Quote everything; also stop spreadsheet formula injection.
      const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const head = ['Name', 'Category', 'Color', 'Brand', 'Season', 'Dress codes', 'Price', 'Times worn', 'Cost per wear', 'Last worn', 'In laundry', 'Favorite', 'Declutter', 'Added', 'Photo'];
    const rows = items.map((i) => [
      i.name, i.category, i.color, i.brand, i.season, (i.occasions || []).join(' / '), i.price || 0, i.wearCount || 0,
      i.price ? Math.round((i.price / Math.max(1, i.wearCount || 0)) * 100) / 100 : 0,
      i.lastWornAt ? new Date(i.lastWornAt).toISOString().slice(0, 10) : '',
      i.inLaundry ? 'yes' : 'no', i.favorite ? 'yes' : 'no', i.declutter || '',
      new Date(i.createdAt).toISOString().slice(0, 10), i.imageUrl || '',
    ]);
    const csv = '\uFEFF' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="foldd-closet.csv"');
    res.send(csv);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
