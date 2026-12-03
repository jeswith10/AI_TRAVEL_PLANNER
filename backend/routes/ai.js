const express = require('express');
const rateLimit = require('express-rate-limit');
const requireAuth = require('../middleware/auth');
const router = express.Router();
const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many itinerary requests. Please wait a minute.' } });
router.post('/itinerary', requireAuth, aiLimiter, async (req, res, next) => {
  try {
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'Gemini is not configured on the server. Add GEMINI_API_KEY to .env.' });
    const p = req.body || {};
    if (!p.destination || !p.startDate || !p.endDate || !Number.isInteger(Number(p.travellers)) || !Array.isArray(p.interests)) return res.status(400).json({ error: 'Missing or invalid trip details.' });
    const numDays = Math.min(10, Math.max(1, Number(p.numDays) || 1));
    const prompt = `You are an expert travel planner. Return ONLY valid JSON with this structure:
{"destination":"string","days":[{"areaFocus":"string","activities":[{"title":"string","timeSlot":"Morning|Afternoon|Evening","area":"string","category":"string","description":"string","duration":"string","estimatedCostPerPersonINR":0,"lat":0,"lng":0,"planningNote":"string"}]}],"budget":{"accommodation":0,"food":0,"localTransport":0,"activityFees":0,"contingency":0},"travelNotes":{"weather":"string","accessibility":"string","localRules":"string","safety":"string"}}
Create a realistic ${numDays}-day itinerary for ${String(p.destination).slice(0,120)}, from ${p.startDate} to ${p.endDate}, for ${Number(p.travellers)} travellers. Budget: ${p.budget || 'Medium'}. Interests: ${p.interests.slice(0,10).join(', ')}. Pace: ${p.pace || 'Balanced'}. Group nearby attractions by area, use plausible coordinates, prices in Indian Rupees, and realistic practical notes. The total budget values are for the whole group. Include about 2-4 activities per day.`;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`;
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } }) });
    const result = await response.json();
    if (!response.ok) {
      const message = result?.error?.message || 'Gemini API request failed.';
      return res.status(response.status === 429 ? 429 : 502).json({ error: message });
    }
    const raw = result?.candidates?.[0]?.content?.parts?.map(x => x.text || '').join('');
    if (!raw) return res.status(502).json({ error: 'Gemini returned an empty response.' });
    let plan;
    try { plan = JSON.parse(raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')); }
    catch { return res.status(502).json({ error: 'Gemini returned invalid JSON. Please try again.' }); }
    if (!Array.isArray(plan.days) || !plan.days.length) return res.status(502).json({ error: 'Gemini response did not contain itinerary days.' });
    res.json({ plan });
  } catch (e) { next(e); }
});
module.exports = router;
