const SEASONS = [
  'Kharif (Monsoon)',
  'Rabi (Winter)',
  'Zaid (Summer)',
  'Perennial / Annual',
];

const BUYER_CATEGORIES = [
  'Wholesale Mandi Trader',
  'Coffee & Spice Exporter',
  'APMC Commission Agent',
  'Processing Mill & Huller',
  'Farmers Cooperative Society',
  'Direct Bulk Retailer',
];

const CROP_CATALOG = [
  {
    id: 'robusta-coffee',
    name: 'Robusta Coffee',
    localName: 'Robusta Kaapi',
    category: 'Plantation',
    unit: 'Quintal',
    baseReferencePrice: 21400,
    seasons: ['Perennial / Annual', 'Rabi (Winter)', 'Kharif (Monsoon)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'June – August (Monsoon planting)',
    harvestWindow: 'January – March',
    idealConditions: {
      rainfall: '1500 – 2500 mm',
      temperature: '20°C – 30°C',
      soil: 'Deep, well-drained lateritic & forest loam (pH 6.0–6.5)',
      altitude: '500 – 1000 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Regulate two-tier shade trees (Silver Oak / Dadap) to prevent excessive humidity.',
        'Apply 1% Bordeaux mixture spray before and after heavy monsoon showers to prevent black rot.',
        'Clean drainage trenches to prevent waterlogging around coffee roots.',
      ],
      'Rabi (Winter)': [
        'Apply post-monsoon NPK fertilizer split and lime/dolomite where soil pH drops below 5.8.',
        'Begin selective picking of ripe red cherries from January; dry parchment/cherry evenly on raised tables.',
        'Monitor for Coffee Berry Borer and maintain clean-picking hygiene.',
      ],
      'Zaid (Summer)': [
        'Provide blossom showers (sprinkler irrigation) in March–April if natural pre-monsoon showers delay.',
        'Apply mulch around young plants to conserve soil moisture.',
        'Prune dead suckers and desuckering shoots after harvest.',
      ],
    },
  },
  {
    id: 'arabica-coffee',
    name: 'Arabica Coffee',
    localName: 'Arabica Kaapi',
    category: 'Plantation',
    unit: 'Quintal',
    baseReferencePrice: 24800,
    seasons: ['Perennial / Annual', 'Rabi (Winter)', 'Kharif (Monsoon)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'June – August',
    harvestWindow: 'November – January',
    idealConditions: {
      rainfall: '1600 – 2200 mm',
      temperature: '15°C – 24°C',
      soil: 'Rich volcanic/forest loam with high humus (pH 6.0–6.5)',
      altitude: '1000 – 1500 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Spray Bordeaux mixture / systemic fungicide against Coffee Leaf Rust (Hemileia vastatrix).',
        'Swab stems and monitor closely for White Stem Borer during dry breaks.',
        'Maintain 50–60% filtered shade canopy.',
      ],
      'Rabi (Winter)': [
        'Harvest ripe cherries in multiple rounds (fly picking, main picking, stripping).',
        'Pulp and ferment washed Arabica parchment within 12 hours of picking for specialty grade.',
        'Apply post-harvest organic compost and micronutrients.',
      ],
      'Zaid (Summer)': [
        'Carry out light centering and handling pruning after harvest.',
        'Whitewash main stems / scrub bark to deter stem borer egg laying.',
        'Give backing irrigation 20–25 days after blossom showers for uniform fruit set.',
      ],
    },
  },
  {
    id: 'arecanut-addike',
    name: 'Arecanut (Addike)',
    localName: 'Adike / Betel Nut',
    category: 'Plantation',
    unit: 'Quintal',
    baseReferencePrice: 46500,
    seasons: ['Perennial / Annual', 'Rabi (Winter)', 'Kharif (Monsoon)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'May – June',
    harvestWindow: 'November – March',
    idealConditions: {
      rainfall: '1500 – 3000 mm',
      temperature: '16°C – 36°C',
      soil: 'Deep clayey loam / gravelly laterite with good drainage',
      altitude: '0 – 1000 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Spray 1% Bordeaux mixture on bunches twice (40–45 days apart) to prevent Koleroga (Mahali / Fruit Rot).',
        'Tie polythene/areca-sheath covers on tender bunches in heavy-rain belts.',
        'Open storm-water drains between palm rows.',
      ],
      'Rabi (Winter)': [
        'Harvest mature nuts at 70–80% ripeness for Chali / Red variety processing.',
        'Apply organic green leaf manure (12 kg/palm) + NPK basal dose in basins.',
        'Sun-dry husked/boiled nuts cleanly on concrete yards to avoid fungal aflatoxin.',
      ],
      'Zaid (Summer)': [
        'Provide drip or basin irrigation every 4–6 days to prevent button shedding.',
        'Cover palm basins with dry areca fronds/mulch to retain moisture.',
        'Inspect crowns for spindle bug and mite infestations.',
      ],
    },
  },
  {
    id: 'black-pepper',
    name: 'Black Pepper',
    localName: 'Kari Menasu',
    category: 'Spice',
    unit: 'Quintal',
    baseReferencePrice: 63200,
    seasons: ['Perennial / Annual', 'Rabi (Winter)', 'Kharif (Monsoon)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'June – July (monsoon vine planting)',
    harvestWindow: 'December – February',
    idealConditions: {
      rainfall: '1800 – 2500 mm',
      temperature: '18°C – 32°C',
      soil: 'Humus-rich red laterite or forest loam (pH 5.5–6.5)',
      altitude: '0 – 1200 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Drench vine basins with Trichoderma-enriched neem cake or copper fungicide to prevent Quick Wilt (Phytophthora).',
        'Tie new runner shoots securely onto standards (Silver Oak / Arecanut / Erythrina).',
        'Avoid deep digging near feeder roots during wet weather.',
      ],
      'Rabi (Winter)': [
        'Harvest spikes when 1–2 berries turn bright red; blanch in hot water for 1 min for uniform glossy black color.',
        'Dry berries to <11% moisture for Grade-1 bold pepper.',
        'Prune excess hanging shoots after harvest.',
      ],
      'Zaid (Summer)': [
        'Mulch vine bases thickly with dry leaves; shade young vines from direct afternoon sun.',
        'Give protective pot/drip watering to vines under 3 years old.',
        'Monitor for pollu beetle and scale insects.',
      ],
    },
  },
  {
    id: 'paddy',
    name: 'Paddy (Rice)',
    localName: 'Bhatta / Nellu',
    category: 'Grain',
    unit: 'Quintal',
    baseReferencePrice: 2380,
    seasons: ['Kharif (Monsoon)', 'Rabi (Winter)', 'Zaid (Summer)'],
    primarySellingSeason: 'Kharif (Monsoon)',
    sowingWindow: 'June – July (Kharif), Nov – Dec (Rabi)',
    harvestWindow: 'Oct – Nov (Kharif), Mar – Apr (Rabi)',
    idealConditions: {
      rainfall: '1000 – 2000 mm (or irrigated)',
      temperature: '21°C – 35°C',
      soil: 'Clayey loam / alluvial soil with water retention',
      altitude: '0 – 1200 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Prepare nursery beds and transplant 21–25 day seedlings at 20x15 cm spacing.',
        'Maintain 2–5 cm standing water during active tillering; perform cono-weeding at 20 and 40 DAT.',
        'Apply nitrogen split doses at basal, active tillering, and panicle initiation.',
      ],
      'Rabi (Winter)': [
        'Choose short-duration cold-tolerant varieties (110–120 days) for Rabi/winter paddy.',
        'Monitor for Blast and Brown Plant Hopper; use pheromone traps & neem oil.',
        'Drain field 10 days before harvest when 85% grains turn straw-gold.',
      ],
      'Zaid (Summer)': [
        'Use Alternate Wetting and Drying (AWD) irrigation to save 25–30% water.',
        'Dry harvested grain down to 13–14% moisture before bagging or mandi sale.',
      ],
    },
  },
  {
    id: 'cardamom',
    name: 'Cardamom (Small)',
    localName: 'Yelakki',
    category: 'Spice',
    unit: 'Quintal',
    baseReferencePrice: 185000,
    seasons: ['Perennial / Annual', 'Kharif (Monsoon)', 'Rabi (Winter)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'June – August',
    harvestWindow: 'August – December',
    idealConditions: {
      rainfall: '1500 – 3500 mm',
      temperature: '15°C – 28°C',
      soil: 'Deep forest loam rich in organic matter (pH 5.0–6.5)',
      altitude: '600 – 1300 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Trashing (remove dried leaves & shoots) and regulate shade to allow dappled light.',
        'Prevent capsule rot (Azhukal) with prophylactic 1% Bordeaux spray.',
      ],
      'Rabi (Winter)': [
        'Pick capsules at physiological maturity every 20–25 days and cure in electric/flue dryers at 45–50°C.',
        'Grade cured pods by size (7mm / 8mm bold) and green color retention.',
      ],
      'Zaid (Summer)': [
        'Irrigate every 10–12 days via micro-sprinklers to protect panicle initiation.',
        'Maintain thick leaf mulch across clumps.',
      ],
    },
  },
  {
    id: 'coconut',
    name: 'Coconut (Copra / Tender)',
    localName: 'Thenginakayi',
    category: 'Plantation',
    unit: 'Quintal',
    baseReferencePrice: 12400,
    seasons: ['Perennial / Annual', 'Zaid (Summer)', 'Kharif (Monsoon)'],
    primarySellingSeason: 'Perennial / Annual',
    sowingWindow: 'May – September',
    harvestWindow: 'Year-round (every 45 days)',
    idealConditions: {
      rainfall: '1200 – 2500 mm',
      temperature: '22°C – 35°C',
      soil: 'Sandy loam, alluvial or red laterite with good drainage',
      altitude: '0 – 900 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Apply organic compost + 50g borax + potash in circular basins.',
        'Treat crown with neem cake + sand in leaf axils against Rhinoceros Beetle.',
      ],
      'Rabi (Winter)': [
        'Harvest mature 11–12 month nuts for milling copra and clean dried fronds.',
      ],
      'Zaid (Summer)': [
        'Ensure drip irrigation (60–80 liters/palm/day) and husk burial for moisture conservation.',
      ],
    },
  },
  {
    id: 'ginger',
    name: 'Ginger',
    localName: 'Shunti',
    category: 'Spice',
    unit: 'Quintal',
    baseReferencePrice: 8900,
    seasons: ['Kharif (Monsoon)', 'Rabi (Winter)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'April – May',
    harvestWindow: 'December – February',
    idealConditions: {
      rainfall: '1500 – 2200 mm',
      temperature: '20°C – 32°C',
      soil: 'Friable sandy loam rich in humus',
      altitude: '0 – 1500 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Mulch raised beds with green leaves after planting and again at 45 & 90 days.',
        'Drench beds against soft rot if heavy stagnation occurs.',
      ],
      'Rabi (Winter)': [
        'Stop irrigation 15 days before harvest once leaves turn yellow and dry.',
        'Clean and grade rhizomes for fresh market or dry sonth.',
      ],
      'Zaid (Summer)': [
        'Select disease-free seed rhizomes (25–30g) and treat before pre-monsoon planting.',
      ],
    },
  },
  {
    id: 'turmeric',
    name: 'Turmeric',
    localName: 'Arishina',
    category: 'Spice',
    unit: 'Quintal',
    baseReferencePrice: 14600,
    seasons: ['Kharif (Monsoon)', 'Rabi (Winter)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'May – June',
    harvestWindow: 'January – March',
    idealConditions: {
      rainfall: '1200 – 2000 mm',
      temperature: '20°C – 34°C',
      soil: 'Well-drained loamy or alluvial soil (pH 5.5–7.5)',
      altitude: '0 – 1200 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Perform earthing up at 60 and 120 days with organic manure.',
        'Monitor for leaf blotch and rhizome scale.',
      ],
      'Rabi (Winter)': [
        'Harvest when tops dry down; boil/steam rhizomes within 3 days and sun-dry to 10% moisture.',
      ],
      'Zaid (Summer)': [
        'Prepare raised beds and procure high-curcumin varieties like Salem or Erode.',
      ],
    },
  },
  {
    id: 'banana',
    name: 'Banana (Nendran / Yelakki)',
    localName: 'Baale Hannu',
    category: 'Fruit',
    unit: 'Quintal',
    baseReferencePrice: 3600,
    seasons: ['Perennial / Annual', 'Kharif (Monsoon)', 'Zaid (Summer)'],
    primarySellingSeason: 'Perennial / Annual',
    sowingWindow: 'June – July or Feb – Mar',
    harvestWindow: '11 – 13 months from planting',
    idealConditions: {
      rainfall: '1200 – 2200 mm',
      temperature: '20°C – 35°C',
      soil: 'Deep, rich loamy soil with good drainage',
      altitude: '0 – 1000 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Desucker regularly keeping only 1 healthy follower sucker per mat.',
        'Prop heavy bunches with bamboo/casuarina poles before monsoon winds.',
      ],
      'Rabi (Winter)': [
        'Cover developing bunches with perforated polythene sleeves for clean skin finish.',
      ],
      'Zaid (Summer)': [
        'Run fertigation through drip lines weekly and irrigate consistently.',
      ],
    },
  },
  {
    id: 'maize',
    name: 'Maize (Corn)',
    localName: 'Mekkejola',
    category: 'Grain',
    unit: 'Quintal',
    baseReferencePrice: 2240,
    seasons: ['Kharif (Monsoon)', 'Rabi (Winter)', 'Zaid (Summer)'],
    primarySellingSeason: 'Kharif (Monsoon)',
    sowingWindow: 'June – July (Kharif), Oct – Nov (Rabi), Feb (Zaid)',
    harvestWindow: 'Sept – Oct (Kharif), Mar (Rabi), May (Zaid)',
    idealConditions: {
      rainfall: '600 – 1100 mm',
      temperature: '18°C – 32°C',
      soil: 'Well-drained fertile loamy soil (pH 6.0–7.5)',
      altitude: '0 – 1800 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Keep field weed-free for first 35 days; scout whorls for Fall Armyworm.',
        'Ensure zero water stagnation at knee-high stage.',
      ],
      'Rabi (Winter)': [
        'Irrigate at critical stages: knee-high, tasseling, silking, and grain filling.',
      ],
      'Zaid (Summer)': [
        'Choose heat-tolerant short-duration hybrids and irrigate every 6–8 days.',
      ],
    },
  },
  {
    id: 'ragi',
    name: 'Ragi (Finger Millet)',
    localName: 'Ragi',
    category: 'Grain',
    unit: 'Quintal',
    baseReferencePrice: 4150,
    seasons: ['Kharif (Monsoon)', 'Zaid (Summer)'],
    primarySellingSeason: 'Kharif (Monsoon)',
    sowingWindow: 'July – August (Kharif), Jan – Feb (Summer)',
    harvestWindow: 'November (Kharif), May (Summer)',
    idealConditions: {
      rainfall: '500 – 1000 mm',
      temperature: '20°C – 34°C',
      soil: 'Red loamy / sandy loam uplands',
      altitude: '0 – 1800 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Inter-cultivate with bullock/rotary hoe at 25 and 40 DAS for moisture conservation.',
        'Watch for neck blast during earhead emergence.',
      ],
      'Zaid (Summer)': [
        'Give light irrigation at flowering and dough stages for bold grain fill.',
      ],
      'Rabi (Winter)': [
        'Dry threshed grain thoroughly for long-term storage.',
      ],
    },
  },
  {
    id: 'cashew',
    name: 'Cashew (Raw Nut)',
    localName: 'Geru Beeja',
    category: 'Cash Crop',
    unit: 'Quintal',
    baseReferencePrice: 13800,
    seasons: ['Perennial / Annual', 'Zaid (Summer)'],
    primarySellingSeason: 'Zaid (Summer)',
    sowingWindow: 'June – July',
    harvestWindow: 'February – May',
    idealConditions: {
      rainfall: '1000 – 2500 mm',
      temperature: '22°C – 36°C',
      soil: 'Coastal sandy or red lateritic slopes',
      altitude: '0 – 700 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Prune lower crossing branches and apply NPK in crescent trenches.',
      ],
      'Rabi (Winter)': [
        'Monitor flushing shoots for Tea Mosquito Bug before flowering.',
      ],
      'Zaid (Summer)': [
        'Collect fallen nuts daily during peak summer, separate apple, and sun-dry 2–3 days.',
      ],
    },
  },
  {
    id: 'vanilla',
    name: 'Vanilla (Cured / Green)',
    localName: 'Vanilla',
    category: 'Spice',
    unit: 'Quintal',
    baseReferencePrice: 215000,
    seasons: ['Perennial / Annual', 'Rabi (Winter)', 'Zaid (Summer)'],
    primarySellingSeason: 'Rabi (Winter)',
    sowingWindow: 'June – August',
    harvestWindow: 'December – February',
    idealConditions: {
      rainfall: '1500 – 2500 mm',
      temperature: '21°C – 30°C',
      soil: 'High-organic mulch layer over well-drained loam',
      altitude: '400 – 1100 m',
    },
    seasonalMaintenance: {
      'Kharif (Monsoon)': [
        'Loop vines carefully and replenish coconut husk / leaf mulch.',
      ],
      'Rabi (Winter)': [
        'Harvest beans when distal tips turn pale yellow (8–9 months after pollination).',
      ],
      'Zaid (Summer)': [
        'Hand-pollinate flowers early morning (6 AM – 11 AM) during March–April bloom.',
      ],
    },
  },
];

module.exports = {
  SEASONS,
  BUYER_CATEGORIES,
  CROP_CATALOG,
};
