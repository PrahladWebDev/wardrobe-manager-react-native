const cloudinary = require('../config/cloudinary');

// Turns a Cloudinary delivery URL into its public id, e.g.
//   https://res.cloudinary.com/demo/image/upload/v1712/wardrobe-manager/abc123.jpg
//   -> wardrobe-manager/abc123
// Returns null for anything that isn't a Cloudinary upload URL.
function publicIdFromUrl(url) {
  if (typeof url !== 'string' || !url.includes('res.cloudinary.com')) return null;
  const m = url.match(/\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?([^?#]+?)(?:\.[a-z0-9]+)?(?:[?#].*)?$/i);
  return m ? decodeURIComponent(m[1]) : null;
}

// Deletes the given photos from Cloudinary. Never throws: a failed cleanup
// must not block the user's delete.
async function destroyImages(urls = []) {
  const ids = [...new Set(urls.map(publicIdFromUrl).filter(Boolean))];
  if (!ids.length) return 0;
  const results = await Promise.allSettled(ids.map((id) => cloudinary.uploader.destroy(id)));
  return results.filter((r) => r.status === 'fulfilled').length;
}

// Every photo URL of one clothing item (cover + gallery).
const itemImageUrls = (item) => [...new Set([...(item.images || []), item.imageUrl].filter(Boolean))];

module.exports = { publicIdFromUrl, destroyImages, itemImageUrls };
