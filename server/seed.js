const { CROP_CATALOG } = require('./data/cropCatalog');

function buildInitialData() {
  const nowIso = new Date().toISOString();

  // Initialize market tracking slots for the crop catalog with 0 fake buyers/traders
  const cropMarketStats = {};
  for (const crop of CROP_CATALOG) {
    cropMarketStats[crop.id] = {
      cropId: crop.id,
      cropName: crop.name,
      unit: crop.unit,
      previousAverage: 0,
      currentAverage: 0,
      minPrice: 0,
      maxPrice: 0,
      buyerCount: 0,
      delta: 0,
      deltaPercent: 0,
      direction: 'unchanged',
      lastTriggeredBy: 'No buyer quotes yet',
      lastSeason: crop.primarySellingSeason,
      lastUpdatedAt: nowIso,
      dailyHistory: [],
    };
  }

  return {
    farmers: [],
    buyers: [],
    otps: [],
    surveys: [],
    farmerCrops: [],
    buyerListings: [],
    cropMarketStats,
    notifications: [],
    sellInquiries: [],
  };
}

module.exports = {
  buildInitialData,
};
