const express = require('express');
const crypto = require('crypto');
const { SEASONS, BUYER_CATEGORIES, CROP_CATALOG } = require('../data/cropCatalog');
const { createAuthMiddleware } = require('../services/auth');

function createCropsRouter(store) {
  const router = express.Router();
  const requireFarmer = createAuthMiddleware(store, 'farmer');

  router.get('/crops/catalog', (req, res) => {
    const { season } = req.query;
    let crops = CROP_CATALOG;
    if (season && season !== 'All') {
      crops = CROP_CATALOG.filter((c) => c.seasons.includes(season));
    }
    res.json({
      seasons: SEASONS,
      buyerCategories: BUYER_CATEGORIES,
      crops,
    });
  });

  router.get('/farmer/surveys', requireFarmer, (req, res) => {
    const state = store.getState();
    const surveys = (state.surveys || []).filter((s) => s.farmerId === req.user.id);
    res.json({ surveys });
  });

  router.post('/farmer/surveys', requireFarmer, async (req, res) => {
    try {
      const {
        plotName,
        soilType = 'Red Loam',
        irrigationType = 'Rainfed',
        areaAcres,
        areaHectares,
        perimeterMeters = 0,
        center,
        polygon,
        notes = '',
      } = req.body || {};

      if (!plotName || !center || center.lat == null || center.lng == null) {
        return res.status(400).json({
          error: 'Plot name and GPS center coordinates are required for land survey.',
        });
      }

      const survey = await store.update((db) => {
        const entry = {
          id: `survey-${crypto.randomUUID()}`,
          farmerId: req.user.id,
          plotName: String(plotName).trim(),
          soilType: String(soilType).trim(),
          irrigationType: String(irrigationType).trim(),
          areaAcres: Number(areaAcres || 0),
          areaHectares: Number(areaHectares || (Number(areaAcres || 0) * 0.404686).toFixed(2)),
          perimeterMeters: Number(perimeterMeters || 0),
          center: { lat: Number(center.lat), lng: Number(center.lng) },
          polygon: Array.isArray(polygon) ? polygon : [],
          notes: String(notes).trim(),
          createdAt: new Date().toISOString(),
        };
        db.surveys.unshift(entry);
        return entry;
      });

      res.status(201).json({ survey });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/farmer/surveys/:id', requireFarmer, async (req, res) => {
    await store.update((db) => {
      db.surveys = db.surveys.filter(
        (s) => !(s.id === req.params.id && s.farmerId === req.user.id)
      );
    });
    res.json({ ok: true });
  });

  router.get('/farmer/crops', requireFarmer, (req, res) => {
    const state = store.getState();
    const farmerCrops = (state.farmerCrops || [])
      .filter((c) => c.farmerId === req.user.id)
      .map((fc) => {
        const catalog = CROP_CATALOG.find((c) => c.id === fc.cropId) || null;
        return {
          ...fc,
          catalog,
        };
      });
    res.json({ crops: farmerCrops });
  });

  router.post('/farmer/crops', requireFarmer, async (req, res) => {
    try {
      const {
        cropId,
        cropName,
        surveyId = '',
        variety = '',
        season,
        areaAcres = 1,
        expectedYieldQuintals = 0,
        plantedDate = '',
        stage = 'Vegetative / Growing',
        notes = '',
      } = req.body || {};

      const catalog = CROP_CATALOG.find((c) => c.id === cropId);
      const resolvedName = catalog?.name || cropName;
      if (!resolvedName || !season) {
        return res.status(400).json({ error: 'Crop selection and season are required.' });
      }

      const cropEntry = await store.update((db) => {
        const entry = {
          id: `fcrop-${crypto.randomUUID()}`,
          farmerId: req.user.id,
          surveyId,
          cropId: catalog?.id || cropId || resolvedName.toLowerCase().replace(/\s+/g, '-'),
          cropName: resolvedName,
          variety: String(variety).trim(),
          season: String(season).trim(),
          areaAcres: Number(areaAcres || 0),
          expectedYieldQuintals: Number(expectedYieldQuintals || 0),
          plantedDate: plantedDate || new Date().toISOString().slice(0, 10),
          stage: String(stage).trim(),
          completedTasks: [],
          notes: String(notes).trim(),
          createdAt: new Date().toISOString(),
        };
        db.farmerCrops.unshift(entry);
        return entry;
      });

      res.status(201).json({ crop: { ...cropEntry, catalog } });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/farmer/crops/:id', requireFarmer, async (req, res) => {
    try {
      const { stage, season, areaAcres, expectedYieldQuintals, notes, toggleTask } = req.body || {};
      const updated = await store.update((db) => {
        const fc = db.farmerCrops.find(
          (c) => c.id === req.params.id && c.farmerId === req.user.id
        );
        if (!fc) return null;
        if (stage !== undefined) fc.stage = String(stage).trim();
        if (season !== undefined) fc.season = String(season).trim();
        if (areaAcres !== undefined) fc.areaAcres = Number(areaAcres);
        if (expectedYieldQuintals !== undefined) fc.expectedYieldQuintals = Number(expectedYieldQuintals);
        if (notes !== undefined) fc.notes = String(notes).trim();
        if (toggleTask) {
          const list = Array.isArray(fc.completedTasks) ? fc.completedTasks : [];
          if (list.includes(toggleTask)) {
            fc.completedTasks = list.filter((t) => t !== toggleTask);
          } else {
            fc.completedTasks = [...list, toggleTask];
          }
        }
        return fc;
      });
      if (!updated) {
        return res.status(404).json({ error: 'Crop entry not found.' });
      }
      const catalog = CROP_CATALOG.find((c) => c.id === updated.cropId) || null;
      res.json({ crop: { ...updated, catalog } });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/farmer/crops/:id', requireFarmer, async (req, res) => {
    await store.update((db) => {
      db.farmerCrops = db.farmerCrops.filter(
        (c) => !(c.id === req.params.id && c.farmerId === req.user.id)
      );
    });
    res.json({ ok: true });
  });

  return router;
}

module.exports = {
  createCropsRouter,
};
