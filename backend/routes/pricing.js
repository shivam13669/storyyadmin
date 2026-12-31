import express from 'express';
import { getDB } from '../db/index.js';
import { requireAdmin } from '../utils/tokenUtils.js';
import {
  refreshPricingCache,
  getPublicPricingSnapshot,
  getAdminPricingSnapshot,
  packageExistsInCatalog,
  destinationExistsInCatalog,
  getMarkupSettingKey,
} from '../utils/pricingUtils.js';

const router = express.Router();

// Lightweight SSE client registry for real-time pricing push (zero dependencies, zero polling)
const MAX_STREAM_CLIENTS = 5000;
const pricingStreamClients = new Set();

function broadcastPricingUpdate() {
  if (pricingStreamClients.size === 0) return;
  const payload = `event: pricing-updated\ndata: ${JSON.stringify(getPublicPricingSnapshot())}\n\n`;
  for (const clientRes of pricingStreamClients) {
    try {
      clientRes.write(payload);
    } catch {
      pricingStreamClients.delete(clientRes);
    }
  }
}

/**
 * GET /api/pricing/stream
 * Server-Sent Events stream pushing instant pricing updates to all open browser tabs.
 */
router.get('/stream', (req, res) => {
  if (pricingStreamClients.size >= MAX_STREAM_CLIENTS) {
    return res.status(503).json({ error: 'Too many active pricing stream connections' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  res.write(': connected\n\n');
  pricingStreamClients.add(res);

  // Heartbeat keeps proxy/load-balancer connections alive without sending app data
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      pricingStreamClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    pricingStreamClients.delete(res);
  });
});

/**
 * GET /api/pricing
 * Public in-memory pricing overrides & international markup % (0 DB queries)
 */
router.get('/', (_req, res) => {
  res.json(getPublicPricingSnapshot());
});

/**
 * GET /api/pricing/admin
 * Admin list of all packages with default vs effective prices + markup %
 */
router.get('/admin', requireAdmin, (_req, res) => {
  res.json(getAdminPricingSnapshot());
});

/**
 * PATCH /api/pricing/package/:slug
 * Admin update base price override for a travel package
 */
router.patch('/package/:slug', requireAdmin, async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const { basePrice } = req.body;

    if (!packageExistsInCatalog(slug)) {
      return res.status(404).json({ error: 'Package not found' });
    }

    const parsedPrice = Math.round(Number(basePrice));
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10000000) {
      return res.status(400).json({ error: 'Please enter a valid non-negative price.' });
    }

    const db = getDB();
    await db.upsertPackagePriceOverride(slug, parsedPrice);
    await refreshPricingCache(db);
    broadcastPricingUpdate();

    res.json({
      message: 'Package price updated successfully',
      ...getAdminPricingSnapshot(),
    });
  } catch (error) {
    console.error('Update package price error:', error);
    res.status(500).json({ error: 'Failed to update package price' });
  }
});

/**
 * DELETE /api/pricing/package/:slug
 * Admin reset package price back to default catalog value
 */
router.delete('/package/:slug', requireAdmin, async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();

    if (!packageExistsInCatalog(slug)) {
      return res.status(404).json({ error: 'Package not found' });
    }

    const db = getDB();
    await db.deletePackagePriceOverride(slug);
    await refreshPricingCache(db);
    broadcastPricingUpdate();

    res.json({
      message: 'Package price reset to default',
      ...getAdminPricingSnapshot(),
    });
  } catch (error) {
    console.error('Reset package price error:', error);
    res.status(500).json({ error: 'Failed to reset package price' });
  }
});

/**
 * PATCH /api/pricing/markup
 * Admin update international markup percentage (e.g., 50 for +50%)
 */
router.patch('/markup', requireAdmin, async (req, res) => {
  try {
    const { internationalMarkupPercent } = req.body;
    const parsed = Number(internationalMarkupPercent);

    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
      return res.status(400).json({ error: 'Markup must be between 0% and 500%.' });
    }

    const rounded = Math.round(parsed * 100) / 100;
    const db = getDB();
    await db.upsertPricingSetting(getMarkupSettingKey(), rounded);
    await refreshPricingCache(db);
    broadcastPricingUpdate();

    res.json({
      message: 'International markup updated successfully',
      ...getAdminPricingSnapshot(),
    });
  } catch (error) {
    console.error('Update markup error:', error);
    res.status(500).json({ error: 'Failed to update international markup' });
  }
});

/**
 * PATCH /api/pricing/bulk
 * Admin bulk save global markup, destination markups, and multiple package prices/markups in one request.
 */
router.patch('/bulk', requireAdmin, async (req, res) => {
  try {
    const { internationalMarkupPercent, destinationMarkups, packages } = req.body || {};
    const db = getDB();

    if (internationalMarkupPercent !== undefined) {
      const parsed = Number(internationalMarkupPercent);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
        return res.status(400).json({ error: 'Global markup must be between 0% and 500%.' });
      }
      await db.upsertPricingSetting(getMarkupSettingKey(), Math.round(parsed * 100) / 100);
    }

    if (destinationMarkups && typeof destinationMarkups === 'object') {
      for (const [destName, rawValue] of Object.entries(destinationMarkups)) {
        if (!destinationExistsInCatalog(destName)) {
          return res.status(404).json({ error: `Destination not found: ${destName}` });
        }
        if (rawValue === null || rawValue === '') {
          await db.deleteDestinationMarkupOverride(destName);
        } else {
          const parsed = Number(rawValue);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
            return res.status(400).json({ error: `Invalid markup for ${destName}. Must be between 0% and 500%.` });
          }
          await db.upsertDestinationMarkupOverride(destName, Math.round(parsed * 100) / 100);
        }
      }
    }

    if (Array.isArray(packages)) {
      for (const item of packages) {
        const slug = String(item?.slug || '').trim().toLowerCase();
        if (!packageExistsInCatalog(slug)) {
          return res.status(404).json({ error: `Package not found: ${slug}` });
        }

        let nextBase = undefined;
        if (item.basePrice !== undefined) {
          if (item.basePrice === null || item.basePrice === '') {
            nextBase = null;
          } else {
            const parsedPrice = Math.round(Number(item.basePrice));
            if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || parsedPrice > 10000000) {
              return res.status(400).json({ error: `Invalid price for package: ${slug}` });
            }
            nextBase = parsedPrice;
          }
        }

        let nextOld = undefined;
        if (item.oldPrice !== undefined) {
          if (item.oldPrice === null || item.oldPrice === '' || Number(item.oldPrice) === 0) {
            nextOld = 0; // Explicitly hide cut price even if catalog has a default oldPrice
          } else {
            const parsedOld = Math.round(Number(item.oldPrice));
            if (!Number.isFinite(parsedOld) || parsedOld < 0 || parsedOld > 10000000) {
              return res.status(400).json({ error: `Invalid cut price for package: ${slug}` });
            }
            nextOld = parsedOld;
          }
        }

        let nextMarkup = undefined;
        if (item.markupPercent !== undefined) {
          if (item.markupPercent === null || item.markupPercent === '') {
            nextMarkup = null;
          } else {
            const parsedMarkup = Number(item.markupPercent);
            if (!Number.isFinite(parsedMarkup) || parsedMarkup < 0 || parsedMarkup > 500) {
              return res.status(400).json({ error: `Invalid markup for package: ${slug}. Must be 0%–500%.` });
            }
            nextMarkup = Math.round(parsedMarkup * 100) / 100;
          }
        }

        let nextGst = undefined;
        if (item.gstPercent !== undefined) {
          if (item.gstPercent === null || item.gstPercent === '') {
            nextGst = null;
          } else {
            const parsedGst = Number(item.gstPercent);
            if (!Number.isFinite(parsedGst) || parsedGst < 0 || parsedGst > 100) {
              return res.status(400).json({ error: `Invalid GST for package: ${slug}. Must be 0%–100%.` });
            }
            nextGst = Math.round(parsedGst * 100) / 100;
          }
        }

        let nextBikes = undefined;
        if (item.bikePrices !== undefined) {
          if (item.bikePrices === null) {
            nextBikes = null;
          } else if (typeof item.bikePrices === 'object') {
            const sanitized = {};
            for (const [bId, seatingObj] of Object.entries(item.bikePrices)) {
              if (!seatingObj || typeof seatingObj !== 'object') continue;
              const cleanSeating = {};
              for (const key of ['solo', 'dual-sharing', 'seat-in-backup']) {
                const rawVal = seatingObj[key];
                if (rawVal === null || rawVal === undefined || rawVal === '') continue;
                const parsedVal = Math.round(Number(rawVal));
                if (!Number.isFinite(parsedVal) || parsedVal <= 0 || parsedVal > 10000000) {
                  return res.status(400).json({ error: `Invalid bike price for ${slug} (${bId} / ${key})` });
                }
                cleanSeating[key] = parsedVal;
              }
              if (Object.keys(cleanSeating).length > 0) {
                sanitized[bId] = cleanSeating;
              }
            }
            nextBikes = sanitized;
          }
        }

        if (
          nextBase !== undefined ||
          nextOld !== undefined ||
          nextMarkup !== undefined ||
          nextGst !== undefined ||
          nextBikes !== undefined
        ) {
          await db.upsertPackageOverride(slug, {
            basePrice: nextBase,
            oldPrice: nextOld,
            markupPercent: nextMarkup,
            gstPercent: nextGst,
            bikePrices: nextBikes,
          });
        }
      }
    }

    await refreshPricingCache(db);
    broadcastPricingUpdate();

    res.json({
      message: 'Pricing changes saved successfully',
      ...getAdminPricingSnapshot(),
    });
  } catch (error) {
    console.error('Bulk pricing update error:', error);
    res.status(500).json({ error: 'Failed to save pricing changes' });
  }
});

export default router;
