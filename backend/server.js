require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const { verifyMailer } = require('./utils/mailer');

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const outfitRoutes = require('./routes/outfitRoutes');
const statsRoutes = require('./routes/statsRoutes');
const suggestionRoutes = require('./routes/suggestionRoutes');
const pollRoutes = require('./routes/pollRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const planRoutes = require('./routes/planRoutes');
const shareRoutes = require('./routes/shareRoutes');

const app = express();

// Nginx sits in front: without this every visitor looks like one IP and
// shares a single rate limit.
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// The phone app sends no Origin header, so CORS only matters for browsers.
// CLIENT_ORIGIN can list allowed sites (comma separated); unset = any site.
const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length && !origins.includes('*') ? origins : '*' }));
app.use(express.json({ limit: '1mb' }));

// Rate limits: generous for normal use, tight where passwords/codes are guessed.
const limit = (max, minutes, message) => rateLimit({
  windowMs: minutes * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  message: { message },
});
app.use('/api/', limit(1200, 15, 'Too many requests, please slow down.'));
app.use('/api/auth/login', limit(15, 15, 'Too many login attempts. Wait 15 minutes or reset your password.'));
app.use(['/api/auth/register', '/api/auth/forgot-password', '/api/auth/resend-code'], limit(10, 15, 'Too many requests. Please try again in a few minutes.'));
app.use(['/api/auth/verify-email', '/api/auth/reset-password'], limit(20, 15, 'Too many attempts. Please try again later.'));
app.use('/api/polls/code', limit(120, 15, 'Too many requests, please slow down.'));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'wardrobe-manager-api' }));

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/outfits', outfitRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/suggestion', suggestionRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/plans', planRoutes);
app.use('/', shareRoutes); // public poll links: /p/:code

// 404
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// error handler (e.g. multer errors)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  // Non-blocking: a bad/missing app password logs a warning rather than
  // stopping the API from booting.
  verifyMailer().catch(() => {});
  app.listen(PORT, () => console.log(`🚀 FoldD API running on port ${PORT}`));
});
