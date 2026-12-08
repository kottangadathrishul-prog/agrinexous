const { CROP_CATALOG } = require('../data/cropCatalog');

function recalculateCropDailyAverage(
  state,
  { cropId, cropName, triggeredByShop = 'Buyer Update', season = '' }
) {
  const catalogCrop = CROP_CATALOG.find((c) => c.id === cropId);
  const resolvedName = cropName || catalogCrop?.name || cropId;
  const unit = catalogCrop?.unit || 'Quintal';

  const activeListings = (state.buyerListings || []).filter(
    (l) => l.cropId === cropId && l.active !== false
  );

  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const existing = state.cropMarketStats[cropId] || {
    cropId,
    cropName: resolvedName,
    unit,
    previousAverage: 0,
    currentAverage: 0,
    minPrice: 0,
    maxPrice: 0,
    buyerCount: 0,
    delta: 0,
    deltaPercent: 0,
    direction: 'unchanged',
    dailyHistory: [],
  };

  const previousAverage = Number(existing.currentAverage || 0);

  let newAverage = 0;
  let minPrice = 0;
  let maxPrice = 0;
  if (activeListings.length > 0) {
    const prices = activeListings.map((l) => Number(l.pricePerQuintal));
    const sum = prices.reduce((acc, p) => acc + p, 0);
    newAverage = Math.round(sum / prices.length);
    minPrice = Math.min(...prices);
    maxPrice = Math.max(...prices);
  }

  const delta = previousAverage > 0 && newAverage > 0 ? newAverage - previousAverage : 0;
  const deltaPercent =
    previousAverage > 0 && newAverage > 0
      ? Number(((delta / previousAverage) * 100).toFixed(2))
      : 0;
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'unchanged';

  // Replace today's daily snapshot with the newly calculated average while preserving past days
  const history = Array.isArray(existing.dailyHistory) ? [...existing.dailyHistory] : [];
  if (activeListings.length > 0) {
    const todayIdx = history.findIndex((h) => h.date === today);
    const todayPoint = {
      date: today,
      averagePrice: newAverage,
      previousAverage,
      buyerCount: activeListings.length,
      minPrice,
      maxPrice,
      updatedAt: nowIso,
    };
    if (todayIdx >= 0) {
      history[todayIdx] = todayPoint;
    } else {
      history.push(todayPoint);
    }
  }
  const trimmedHistory = history.slice(-30);

  const updatedStat = {
    cropId,
    cropName: resolvedName,
    unit,
    previousAverage,
    currentAverage: newAverage,
    minPrice,
    maxPrice,
    buyerCount: activeListings.length,
    delta,
    deltaPercent,
    direction,
    lastTriggeredBy: activeListings.length > 0 ? triggeredByShop : 'No buyer quotes yet',
    lastSeason: season || existing.lastSeason || catalogCrop?.primarySellingSeason || 'All Seasons',
    lastUpdatedAt: nowIso,
    dailyHistory: trimmedHistory,
  };

  state.cropMarketStats[cropId] = updatedStat;

  return {
    summary: updatedStat,
    priceChanged: delta !== 0,
    previousAverage,
    newAverage,
  };
}

module.exports = {
  recalculateCropDailyAverage,
};
