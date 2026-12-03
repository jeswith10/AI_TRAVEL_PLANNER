const express = require('express');
const { supabaseAdmin } = require('../supabase');
const requireAuth = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('trips').select('id,destination,start_date,end_date,payload,created_at,updated_at').eq('user_id', req.user.id).order('updated_at', { ascending: false });
    if (error) throw error;
    res.json({ trips: (data || []).map(row => ({ ...row.payload, id: row.id, savedAt: row.updated_at })) });
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const trip = req.body?.trip;
    if (!trip || typeof trip !== 'object' || !trip.destination || !Array.isArray(trip.days)) return res.status(400).json({ error: 'A valid generated trip is required.' });
    const record = {
      user_id: req.user.id, destination: String(trip.destination).slice(0, 160),
      start_date: trip.startDate || null, end_date: trip.endDate || null,
      payload: { ...trip, id: undefined, savedAt: new Date().toISOString() }
    };
    const isUuid = typeof trip.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trip.id);
    let query;
    if (isUuid) {
      query = await supabaseAdmin.from('trips').update(record).eq('id', trip.id).eq('user_id', req.user.id).select('id,payload,updated_at').maybeSingle();
      if (query.error) throw query.error;
    }
    if (!query || !query.data) {
      query = await supabaseAdmin.from('trips').insert(record).select('id,payload,updated_at').single();
      if (query.error) throw query.error;
    }
    const data = query.data;
    res.status(201).json({ trip: { ...data.payload, id: data.id, savedAt: data.updated_at } });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('trips').delete().eq('id', req.params.id).eq('user_id', req.user.id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Trip not found.' });
    res.json({ success: true });
  } catch (e) { next(e); }
});
module.exports = router;
