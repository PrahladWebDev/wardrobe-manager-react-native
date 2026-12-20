const express = require('express');
const router = express.Router();
const Poll = require('../models/Poll');

// Public web page for a shared outfit poll: https://<api>/p/<CODE>
// Chat apps (WhatsApp etc.) make https links clickable but not foldd:// ones,
// so the share message carries this link. The page opens the poll in the app,
// and shows the code for anyone who'd rather type it.
const PLAY_URL = process.env.PLAY_STORE_URL || 'https://play.google.com/store/apps/details?id=com.wardrobemanager.app';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

router.get('/p/:code', async (req, res) => {
  const code = String(req.params.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  let question = 'Help me pick an outfit!';
  try {
    const poll = await Poll.findOne({ code }).select('question title').lean();
    if (poll) question = poll.question || poll.title || question;
  } catch (_) { /* show the page anyway */ }
  const appLink = `foldd://poll/${code}`;
  res.set('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vote on this outfit poll · FoldD</title>
<meta property="og:title" content="${esc(question)}"><meta property="og:description" content="Tap to vote in the FoldD app. Poll code: ${esc(code)}">
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#631324;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.card{max-width:380px;margin:24px;padding:28px 24px;border-radius:24px;background:#7E142C;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3)}
h1{font-size:22px;margin:6px 0 4px}p{opacity:.85;line-height:1.5}
.code{font-size:30px;letter-spacing:6px;font-weight:800;background:rgba(255,255,255,.12);border-radius:14px;padding:12px;margin:18px 0}
a.btn{display:block;margin-top:12px;padding:14px;border-radius:999px;background:#fff;color:#631324;font-weight:800;text-decoration:none}
a.ghost{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.6)}
</style></head><body><div class="card">
<div style="font-size:40px">👗</div>
<h1>${esc(question)}</h1>
<p>A friend wants your vote on their outfit.</p>
<div class="code">${esc(code)}</div>
<a class="btn" href="${appLink}">Open in FoldD</a>
<a class="btn ghost" href="${esc(PLAY_URL)}">Get FoldD</a>
<p style="font-size:13px">Already have the app? Outfits → Polls → Enter a code.</p>
</div></body></html>`);
});

module.exports = router;
