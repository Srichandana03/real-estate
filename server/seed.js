// Demo data. Everything here is sample content — replace it from the admin panel.

const img = (...n) => n.map((x) => `/img/p${String(x).padStart(2, '0')}.webp`);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const daysAgo = (d) => new Date(Date.now() - d * 864e5).toISOString();

const LOC = {
  gachibowli: { city: 'Hyderabad', areaName: 'Gachibowli', district: 'Rangareddy', state: 'Telangana', lat: 17.4401, lng: 78.3489 },
  kokapet: { city: 'Hyderabad', areaName: 'Kokapet', district: 'Rangareddy', state: 'Telangana', lat: 17.3948, lng: 78.3336 },
  kompally: { city: 'Hyderabad', areaName: 'Kompally', district: 'Medchal-Malkajgiri', state: 'Telangana', lat: 17.5354, lng: 78.4867 },
  shamshabad: { city: 'Hyderabad', areaName: 'Shamshabad', district: 'Rangareddy', state: 'Telangana', lat: 17.2543, lng: 78.4011 },
  banjara: { city: 'Hyderabad', areaName: 'Banjara Hills', district: 'Hyderabad', state: 'Telangana', lat: 17.4156, lng: 78.4347 },
  madhapur: { city: 'Hyderabad', areaName: 'Madhapur', district: 'Rangareddy', state: 'Telangana', lat: 17.4483, lng: 78.3915 },
  whitefield: { city: 'Bengaluru', areaName: 'Whitefield', district: 'Bengaluru Urban', state: 'Karnataka', lat: 12.9698, lng: 77.75 },
  devanahalli: { city: 'Bengaluru', areaName: 'Devanahalli', district: 'Bengaluru Rural', state: 'Karnataka', lat: 13.2437, lng: 77.7172 },
  vizag: { city: 'Visakhapatnam', areaName: 'Madhurawada', district: 'Visakhapatnam', state: 'Andhra Pradesh', lat: 17.8213, lng: 83.3542 },
  siddipet: { city: 'Siddipet', areaName: 'Jagdevpur', district: 'Siddipet', state: 'Telangana', lat: 17.7936, lng: 78.8031 },
  vikarabad: { city: 'Vikarabad', areaName: 'Ananthagiri', district: 'Vikarabad', state: 'Telangana', lat: 17.3364, lng: 77.9048 },
  chikmagalur: { city: 'Chikkamagaluru', areaName: 'Mudigere', district: 'Chikkamagaluru', state: 'Karnataka', lat: 13.1365, lng: 75.6403 },
  anantapur: { city: 'Anantapur', areaName: 'Kalyandurg', district: 'Anantapur', state: 'Andhra Pradesh', lat: 14.5522, lng: 77.1056 },
  zaheerabad: { city: 'Zaheerabad', areaName: 'Kohir', district: 'Sangareddy', state: 'Telangana', lat: 17.6014, lng: 77.7167 },
};

const nearbyCity = [
  { type: 'School', name: 'Delhi Public School', distance: '1.2 km' },
  { type: 'Hospital', name: 'Continental Hospitals', distance: '2.5 km' },
  { type: 'Shopping', name: 'Neighbourhood mall and high street', distance: '1.8 km' },
  { type: 'Transport', name: 'Metro / city bus stop', distance: '900 m' },
  { type: 'Railway', name: 'Nearest railway station', distance: '9 km' },
  { type: 'Airport', name: 'International airport', distance: '28 km' },
  { type: 'Business hub', name: 'IT corridor / financial district', distance: '4 km' },
  { type: 'Road', name: 'Outer Ring Road access', distance: '3 km' },
];
const nearbyRural = [
  { type: 'Road', name: 'State highway', distance: '2 km' },
  { type: 'Transport', name: 'Village bus stand', distance: '1.5 km' },
  { type: 'Hospital', name: 'Area government hospital', distance: '11 km' },
  { type: 'School', name: 'Zilla Parishad high school', distance: '3 km' },
  { type: 'Shopping', name: 'Weekly market and mandi', distance: '6 km' },
  { type: 'Railway', name: 'Nearest railway station', distance: '18 km' },
  { type: 'Airport', name: 'Nearest airport', distance: '95 km' },
];

let pid = 1000;
function prop(o) {
  pid += 1;
  const loc = LOC[o.loc];
  const rural = ['Land'].includes(o.category) && o.listingType !== 'buy' ? true : o.rural;
  return {
    id: `TV-${pid}`,
    slug: `${slugify(o.title)}-${pid}`,
    status: 'available',
    approval: 'approved',
    verified: true,
    pano: '',
    featured: false,
    views: Math.floor(40 + Math.random() * 900),
    bedrooms: 0, bathrooms: 0, parking: 0, furnishing: '', builtUpArea: 0,
    amenities: [], video: '', floorPlan: '', docStatus: 'Title verified', availableFrom: 'Immediately',
    address: `${loc.areaName}, ${loc.city}, ${loc.district} district, ${loc.state}`,
    nearby: rural ? nearbyRural : nearbyCity,
    owner: { name: 'TerraVana Verified Owner', type: 'Owner' },
    createdAt: daysAgo(o.age ?? 10),
    ...loc,
    ...o,
    loc: undefined,
  };
}

const A = {
  premium: ['Swimming pool', 'Gym', 'Clubhouse', "Children's play area", 'Jogging track', 'Gardens', 'Security', 'CCTV', 'Parking', 'Power backup'],
  mid: ['Gym', "Children's play area", 'Security', 'CCTV', 'Parking', 'Power backup', 'Gardens'],
  basic: ['Security', 'Parking', 'Power backup'],
  plot: ['Security', 'Gardens', 'Jogging track', 'CCTV'],
};

export function buildSeed() {
  const properties = [
    // ---------- BUY ----------
    prop({ title: 'Lakeview 3 BHK apartment in Gachibowli', listingType: 'buy', category: 'Apartment', subType: '3 BHK', loc: 'gachibowli', price: 16500000, area: 1850, areaUnit: 'sq ft', builtUpArea: 1850, bedrooms: 3, bathrooms: 3, parking: 2, furnishing: 'Semi-furnished', amenities: A.premium, images: img(11, 9, 29, 32, 31), floorPlan: '/img/floorplan.svg', pano: '/img/pano1.webp', featured: true, age: 2, docStatus: 'RERA registered, title verified', owner: { name: 'Aparna Constructions (sample)', type: 'Developer' }, description: 'East-facing corner apartment on the 14th floor with an open view of the lake. Three bedrooms with attached baths, a wide living and dining hall, and two covered car parks. The tower is occupied and the society is fully formed.' }),
    prop({ title: 'Four-bedroom pool villa in Kokapet', listingType: 'buy', category: 'Villa', subType: 'Villa', loc: 'kokapet', price: 62500000, area: 4800, areaUnit: 'sq ft', builtUpArea: 4800, bedrooms: 4, bathrooms: 5, parking: 3, furnishing: 'Fully furnished', amenities: A.premium, images: img(2, 25, 21, 30, 32, 24), floorPlan: '/img/floorplan.svg', pano: '/img/pano2.webp', featured: true, age: 1, description: 'A triplex villa in a 60-villa gated community, built on 400 sq yd. Private plunge pool, home theatre, lift, and a terrace garden. Sold with modular kitchen, wardrobes and air-conditioning in every room.' }),
    prop({ title: '2 BHK ready-to-move flat in Kompally', listingType: 'buy', category: 'Apartment', subType: '2 BHK', loc: 'kompally', price: 6800000, area: 1180, areaUnit: 'sq ft', builtUpArea: 1180, bedrooms: 2, bathrooms: 2, parking: 1, furnishing: 'Unfurnished', amenities: A.mid, images: img(28, 7, 29, 10), floorPlan: '/img/floorplan.svg', age: 6, description: 'A practical two-bedroom flat on the third floor of a five-storey block. Vaastu-compliant, good cross ventilation, and five minutes from the Kompally main road.' }),
    prop({ title: 'Independent house with garden in Whitefield', listingType: 'buy', category: 'House', subType: 'Independent house', loc: 'whitefield', price: 24500000, area: 2600, areaUnit: 'sq ft', builtUpArea: 2600, bedrooms: 3, bathrooms: 3, parking: 2, furnishing: 'Semi-furnished', amenities: A.basic, images: img(6, 23, 30, 32), featured: true, age: 4, description: 'A two-storey house on a 30×50 site with a front garden and a mango tree that came with the land. Borewell and BWSSB water, solar water heater, and a separate utility room.' }),
    prop({ title: 'Gated community plot near Shamshabad airport', listingType: 'buy', category: 'Plot', subType: 'Gated community plot', loc: 'shamshabad', price: 5400000, area: 300, areaUnit: 'sq yd', amenities: A.plot, images: img(35, 34, 54), featured: true, age: 3, docStatus: 'HMDA approved layout', description: 'A 300 sq yd east-facing plot in an HMDA-approved layout with 40-foot blacktop roads, underground drainage and avenue plantation. Clear title, ready for registration.' }),
    prop({ title: 'Residential plot in Madhurawada, Vizag', listingType: 'buy', category: 'Plot', subType: 'Residential plot', loc: 'vizag', price: 4200000, area: 240, areaUnit: 'sq yd', amenities: ['Security'], images: img(34, 35), age: 12, docStatus: 'VMRDA approved', description: 'A level 240 sq yd plot in a developed residential colony, ten minutes from the IT SEZ. Suitable for immediate construction.' }),
    prop({ title: 'Corner retail shop on Madhapur main road', listingType: 'buy', category: 'Commercial', subType: 'Shop', loc: 'madhapur', price: 18500000, area: 620, areaUnit: 'sq ft', builtUpArea: 620, bathrooms: 1, parking: 1, amenities: A.basic, images: img(39, 12), age: 8, description: 'Ground-floor corner shop with 22 feet of road frontage and a mezzanine. Currently leased to a clothing retailer; can be sold with or without the tenant.' }),
    prop({ title: 'Twelve-acre farm land near Vikarabad', listingType: 'buy', category: 'Land', subType: 'Agricultural land', loc: 'vikarabad', rural: true, price: 30000000, area: 12, areaUnit: 'acres', images: img(14, 48, 46, 33), featured: true, age: 5, docStatus: 'Pattadar passbook, Dharani verified', description: 'Red-soil agricultural land in a single parcel with two borewells, a three-phase connection and a 30-foot approach road. Mango and guava trees on about two acres; the rest is open for cultivation.' }),
    prop({ title: 'Five-acre plantation land in Chikkamagaluru', listingType: 'buy', category: 'Land', subType: 'Plantation land', loc: 'chikmagalur', rural: true, price: 21000000, area: 5, areaUnit: 'acres', images: img(50, 41, 33), age: 15, docStatus: 'RTC and mutation records available', description: 'Sloped estate land with existing coffee and pepper, a seasonal stream along the boundary and a small labour quarters. Reached by a tarred village road.' }),
    prop({ title: 'Office floor in Banjara Hills', listingType: 'buy', category: 'Commercial', subType: 'Office', loc: 'banjara', price: 41000000, area: 3200, areaUnit: 'sq ft', builtUpArea: 3200, bathrooms: 4, parking: 4, furnishing: 'Fully furnished', amenities: A.basic, images: img(13, 38, 55), age: 20, description: 'A full fitted-out floor with 42 workstations, three cabins, a boardroom and a pantry. Central air-conditioning and 100% power backup.' }),

    // ---------- RENT ----------
    prop({ title: 'Furnished 2 BHK for rent in Madhapur', listingType: 'rent', category: 'Apartment', subType: '2 BHK', loc: 'madhapur', price: 42000, area: 1250, areaUnit: 'sq ft', builtUpArea: 1250, bedrooms: 2, bathrooms: 2, parking: 1, furnishing: 'Fully furnished', amenities: A.mid, images: img(10, 7, 29, 32), featured: true, age: 1, availableFrom: '1 December 2026', rent: { deposit: 126000, maintenance: 3500, leaseDuration: '11 months, renewable', tenantPref: 'Family or working professionals' }, description: 'Walk to Mindspace. Comes with sofa, beds, wardrobes, fridge, washing machine and a fitted kitchen. Society has a gym and a small park.' }),
    prop({ title: 'Three-bedroom villa for rent in Kokapet', listingType: 'rent', category: 'Villa', subType: 'Villa', loc: 'kokapet', price: 145000, area: 3600, areaUnit: 'sq ft', builtUpArea: 3600, bedrooms: 3, bathrooms: 4, parking: 2, furnishing: 'Semi-furnished', amenities: A.premium, images: img(26, 21, 30, 32), featured: true, age: 3, rent: { deposit: 435000, maintenance: 9000, leaseDuration: '24 months preferred', tenantPref: 'Family' }, description: 'A duplex villa with a private lawn in a gated community. Wardrobes, modular kitchen, lights and fans are in place; you bring the furniture.' }),
    prop({ title: '1 BHK apartment near Whitefield ITPL', listingType: 'rent', category: 'Apartment', subType: '1 BHK', loc: 'whitefield', price: 21000, area: 640, areaUnit: 'sq ft', builtUpArea: 640, bedrooms: 1, bathrooms: 1, parking: 1, furnishing: 'Semi-furnished', amenities: A.basic, images: img(8, 56, 29), age: 7, rent: { deposit: 100000, maintenance: 1500, leaseDuration: '11 months', tenantPref: 'Bachelors or couples' }, description: 'A compact one-bedroom home in a quiet lane, 1.5 km from ITPL. Covered two-wheeler and car parking.' }),
    prop({ title: 'Independent house for rent in Kompally', listingType: 'rent', category: 'House', subType: 'Independent house', loc: 'kompally', price: 32000, area: 1800, areaUnit: 'sq ft', builtUpArea: 1800, bedrooms: 3, bathrooms: 2, parking: 2, furnishing: 'Unfurnished', amenities: ['Parking'], images: img(27, 23, 30), age: 9, rent: { deposit: 96000, maintenance: 0, leaseDuration: '11 months, renewable', tenantPref: 'Family, vegetarian preferred' }, description: 'Ground-floor portion of an independent house with its own gate, a sit-out and space for two cars. Municipal water round the clock.' }),
    prop({ title: 'Plug-and-play office in Gachibowli', listingType: 'rent', category: 'Commercial', subType: 'Office', loc: 'gachibowli', price: 185000, area: 2400, areaUnit: 'sq ft', builtUpArea: 2400, bathrooms: 2, parking: 3, furnishing: 'Fully furnished', amenities: A.basic, images: img(55, 13, 38), featured: true, age: 2, rent: { deposit: 1110000, maintenance: 24000, leaseDuration: '3 years, 1-year lock-in', tenantPref: 'Registered companies' }, description: '30 seats, two meeting rooms and a reception, in a Grade-A building on the financial district road. Move in with laptops.' }),
    prop({ title: 'High-street shop for rent in Banjara Hills', listingType: 'rent', category: 'Commercial', subType: 'Shop', loc: 'banjara', price: 95000, area: 480, areaUnit: 'sq ft', builtUpArea: 480, bathrooms: 1, parking: 1, amenities: ['Power backup'], images: img(39, 12), age: 14, rent: { deposit: 570000, maintenance: 4000, leaseDuration: '5 years', tenantPref: 'Retail brands, cafés' }, description: 'Road No. 12 frontage with a glass façade and signage space. Previously a boutique.' }),

    // ---------- LEASE ----------
    prop({ title: 'Twenty acres of farm land for lease in Siddipet', listingType: 'lease', category: 'Land', subType: 'Agricultural land', loc: 'siddipet', price: 30000, priceUnit: 'per acre / year', area: 20, areaUnit: 'acres', images: img(47, 48, 46, 51), featured: true, age: 2, docStatus: 'Pattadar passbook verified', lease: { period: '5 to 10 years', advance: 300000, intendedUse: 'Agricultural use — paddy, maize, vegetables', water: 'Canal water plus two borewells', electricity: 'Three-phase agricultural connection', road: '30 ft gravel road, 2 km from the state highway', soil: 'Black cotton soil, pH 7.2' }, description: 'A flat, single-boundary parcel that has been under paddy and maize for the past decade. The owner lives in the village and prefers a long lease with one tenant.' }),
    prop({ title: 'Eight acres for plantation lease near Zaheerabad', listingType: 'lease', category: 'Land', subType: 'Plantation land', loc: 'zaheerabad', price: 42000, priceUnit: 'per acre / year', area: 8, areaUnit: 'acres', images: img(41, 50, 49), featured: true, age: 4, lease: { period: '12 to 15 years', advance: 250000, intendedUse: 'Plantation — mango, guava, sandalwood intercrop', water: 'Borewell with drip lines already laid', electricity: 'Three-phase connection', road: 'Tarred village road', soil: 'Red loam, well drained' }, description: 'Fenced land with drip irrigation in place and a farm pond. Suited to orchards that need a long horizon; the owner is open to a 15-year agreement.' }),
    prop({ title: 'Two-acre commercial site for lease on the Shamshabad highway', listingType: 'lease', category: 'Land', subType: 'Commercial land', loc: 'shamshabad', price: 1800000, priceUnit: 'per year', area: 2, areaUnit: 'acres', images: img(35, 14), age: 6, lease: { period: '9 to 29 years', advance: 1800000, intendedUse: 'Commercial use — showroom, fuel station, restaurant, warehouse', water: 'Borewell', electricity: 'HT line at the boundary', road: '200 ft highway frontage' }, docStatus: 'Converted for commercial use', description: 'A rectangular highway-facing site, six kilometres from the airport exit. Land-use conversion is complete.' }),
    prop({ title: 'Five-acre industrial plot for long lease in Devanahalli', listingType: 'lease', category: 'Land', subType: 'Industrial land', loc: 'devanahalli', price: 4500000, priceUnit: 'per year', area: 5, areaUnit: 'acres', images: img(44, 35, 37), age: 11, lease: { period: '30 years', advance: 9000000, intendedUse: 'Industrial use — light manufacturing, logistics', water: 'Industrial supply line', electricity: '500 kVA sanctioned load', road: '60 ft industrial road, 4 km from NH 44' }, docStatus: 'KIADB allotted', description: 'A levelled plot inside a notified industrial area with compound wall and a security cabin.' }),
    prop({ title: 'Fifteen acres of dry land for lease in Anantapur', listingType: 'lease', category: 'Land', subType: 'Farm land', loc: 'anantapur', price: 18000, priceUnit: 'per acre / year', area: 15, areaUnit: 'acres', images: img(18, 14, 52), age: 18, lease: { period: '7 to 20 years', advance: 150000, intendedUse: 'Agricultural or solar use', water: 'One borewell, rain-fed otherwise', electricity: 'Single-phase; three-phase line 400 m away', road: 'Mud road, motorable all year', soil: 'Red sandy soil' }, description: 'Open land suited to groundnut, millets or dryland horticulture such as pomegranate and custard apple.' }),
  ];

  const plantationBase = (o) => ({
    id: `PL-${o.n}`,
    slug: slugify(o.name),
    status: 'open',
    createdAt: daysAgo(o.n),
    nearby: nearbyRural,
    share: { investorPct: 50, operatorPct: 50, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner / Project Manager' },
    terms: {
      eligibleExpenses: 'Saplings and replanting, irrigation and power, fertiliser and plant protection, farm labour, harvesting, grading, transport to market, insurance premiums and statutory charges. Head-office overheads and the operator’s own salaries are not eligible.',
      revenueCalc: 'Revenue is the actual sale value of produce as shown on buyer invoices and mandi receipts, credited to the project bank account.',
      netProfitDef: 'Net profit = project revenue for the period − eligible project expenses for the same period, as certified in the annual project statement.',
      lossSharing: 'If eligible expenses exceed revenue in a period, the shortfall is carried forward and set off against future revenue before any profit is shared. No party is asked to pay in additional money without written consent.',
      paymentFrequency: 'Once a year, within 60 days of the close of the harvest season',
      exit: 'A participant may transfer their interest to another person after year 3 with the operator’s written consent. Early exit before that is only on the terms written in the agreement.',
      agreement: 'A registered project agreement is signed for each participant. The agreement — not this web page — is the binding document.',
    },
    risks: [
      'Farm output depends on weather. Drought, unseasonal rain, hail or cyclone can reduce or destroy a harvest.',
      'Produce prices move with the market and can fall below the cost of production.',
      'Pests and plant disease can damage trees despite preventive care.',
      'Trees take years to bear. There may be no revenue at all in the early years.',
      'Your money is committed for the project duration and cannot be withdrawn on demand.',
      'Past yields from this or any other farm do not predict future results. Returns are not guaranteed.',
    ],
    ...o,
    n: undefined,
  });

  const plantations = [
    plantationBase({ n: 101, name: 'Kohir Mango Orchard', ...LOC.zaheerabad, plantationType: 'Mango (Banganapalli, Himayat, Kesar)', totalArea: 42, availableArea: 14, areaUnit: 'acres', plantCount: 2940, stage: 'Year 3 of growth — first commercial flowering expected next season', duration: '15 years', harvestPeriod: 'April to June, from year 4', operatingModel: 'Land is held by the landowner group. Participants fund development and upkeep of allotted units. TerraVana Farms manages cultivation, harvest and sale.', minInvestment: 600000, investmentUnit: 'per quarter-acre unit', expensesNote: 'About ₹48,000 per acre per year in upkeep during the growth phase', revenueModel: 'Sale of graded fruit to exporters, pulp units and retail buyers. Intercrops (vegetables, pulses) in the first four years.', parties: { landOwner: 'Kohir Farmers Landowner Group (sample)', funder: 'Project participants, in proportion to units held', manager: 'TerraVana Farms — on-site manager and six permanent workers' }, financials: { totalInvestment: 25200000, expenses: 6130000, revenue: 9480000, progress: 38 }, images: img(41, 46, 51, 49, 15), featured: true, description: 'High-density mango on red loam with drip irrigation under every row. The orchard was planted in 2024 and has come through three monsoons.' }),
    plantationBase({ n: 102, name: 'Ananthagiri Sandalwood and Mahogany Estate', ...LOC.vikarabad, plantationType: 'Sandalwood with mahogany host trees', totalArea: 60, availableArea: 31, areaUnit: 'acres', plantCount: 27000, stage: 'Year 2 — host trees established, canopy forming', duration: '14 years', harvestPeriod: 'Mahogany thinning from year 8; sandalwood heartwood harvest from year 12 to 14', operatingModel: 'TerraVana Farms owns the land. Participants fund planting and protection. A forest-department licensed operator handles felling and sale.', minInvestment: 1000000, investmentUnit: 'per half-acre unit', expensesNote: 'Fencing, 24-hour security and drip upkeep form most of the expense', revenueModel: 'Auction or licensed sale of timber and heartwood under state rules. No annual income is expected before year 8.', parties: { landOwner: 'TerraVana Farms Pvt Ltd (sample)', funder: 'Project participants', manager: 'TerraVana Farms with a licensed forestry contractor' }, share: { investorPct: 50, operatorPct: 50, investorLabel: 'Investor', operatorLabel: 'Operating Partner' }, financials: { totalInvestment: 60000000, expenses: 8400000, revenue: 0, progress: 14 }, images: img(33, 17, 19, 34), description: 'A long-horizon timber project on the Ananthagiri foothills. Sandalwood is a regulated species: harvest and sale need state permits, and the timeline can move.' }),
    plantationBase({ n: 103, name: 'Mudigere Coffee and Pepper Estate', ...LOC.chikmagalur, plantationType: 'Arabica coffee with black pepper on shade trees', totalArea: 28, availableArea: 6, areaUnit: 'acres', plantCount: 30800, stage: 'Bearing estate — harvests every year', duration: '10 years', harvestPeriod: 'Coffee: November to February. Pepper: January to March.', operatingModel: 'The estate owner contributes land and standing crop. Participants fund working capital and replanting. The operating partner runs the estate.', minInvestment: 400000, investmentUnit: 'per unit', expensesNote: 'Labour at harvest is the largest cost; pulping and drying are done on the estate', revenueModel: 'Sale of parchment coffee and dried pepper to curing works and spice traders at prevailing market rates.', parties: { landOwner: 'Mudigere Estate family trust (sample)', funder: 'Project participants', manager: 'TerraVana Farms estate manager' }, share: { investorPct: 60, operatorPct: 40, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner' }, financials: { totalInvestment: 11200000, expenses: 7350000, revenue: 12900000, progress: 62 }, images: img(50, 33, 52, 36), featured: true, description: 'A working shade-grown estate at 1,050 metres. This project runs on a 60:40 share because the landowner also contributes the standing crop — every project states its own ratio.' }),
    plantationBase({ n: 104, name: 'Kalyandurg Pomegranate and Dragon Fruit Farm', ...LOC.anantapur, plantationType: 'Pomegranate (Bhagwa) and dragon fruit', totalArea: 35, availableArea: 22, areaUnit: 'acres', plantCount: 15400, stage: 'Land prepared, trellises going up — planting this monsoon', duration: '12 years', harvestPeriod: 'Dragon fruit from month 18; pomegranate from year 3', operatingModel: 'Land is on a registered 15-year lease from local farmers. Participants fund the project. TerraVana Farms operates it.', minInvestment: 500000, investmentUnit: 'per unit', expensesNote: 'Trellis posts and drip are the main set-up costs', revenueModel: 'Sale of fresh fruit to wholesale markets in Bengaluru, Hyderabad and Chennai, and to exporters when grades allow.', parties: { landOwner: 'Kalyandurg farmers, under registered lease (sample)', funder: 'Project participants', manager: 'TerraVana Farms with a resident agronomist' }, financials: { totalInvestment: 17500000, expenses: 2100000, revenue: 0, progress: 6 }, images: img(48, 18, 49, 15), description: 'A dryland horticulture project in a low-rainfall district. Both crops need little water, but the farm depends on borewells and a farm pond.' }),
  ];

  const projects = [
    { id: 'PR-201', name: 'TerraVana Lakeside Residences', category: 'Residential Projects', ...LOC.gachibowli, priceFrom: 9800000, priceTo: 24500000, status: 'Under construction', possession: 'December 2027', rera: 'P024000XXXXX (sample)', configurations: [{ name: '2 BHK', size: '1,240 sq ft', price: 9800000 }, { name: '3 BHK', size: '1,850 sq ft', price: 16500000 }, { name: '4 BHK', size: '2,700 sq ft', price: 24500000 }], amenities: A.premium.concat(['Sports facilities', 'Multipurpose hall', 'Indoor games']), gallery: img(37, 11, 9, 29, 32, 21), floorPlans: ['/img/floorplan.svg'], advantages: ['Five minutes to the financial district', 'Lake promenade at the gate', 'Two international schools within 2 km', 'ORR exit 3 km away'], developer: 'TerraVana Developers (sample)', overview: 'Four towers of 22 floors around a two-acre central green. 70% of the site is open space.', investmentInfo: 'Construction-linked payment plan. Bank approvals from major lenders.', featured: true },
    { id: 'PR-202', name: 'Kokapet Courtyard Villas', category: 'Villa Projects', ...LOC.kokapet, priceFrom: 48000000, priceTo: 72000000, status: 'Ready to move', possession: 'Ready', rera: 'P024000XXXXX (sample)', configurations: [{ name: '4 BHK villa', size: '4,200 sq ft', price: 48000000 }, { name: '5 BHK villa', size: '5,600 sq ft', price: 72000000 }], amenities: A.premium, gallery: img(25, 2, 24, 26, 21, 30), floorPlans: ['/img/floorplan.svg'], advantages: ['60 villas on 14 acres', 'Each villa faces a landscaped courtyard', 'Clubhouse with a 25 m pool'], developer: 'TerraVana Developers (sample)', overview: 'Low-density gated villas with private lawns, built and ready for registration.', investmentInfo: 'Full payment or bank loan. Rental support on request.', featured: true },
    { id: 'PR-203', name: 'Airport City Plots', category: 'Plot Projects', ...LOC.shamshabad, priceFrom: 3600000, priceTo: 9000000, status: 'Open for booking', possession: 'Registration on full payment', rera: 'HMDA LP No. XXXX (sample)', configurations: [{ name: '200 sq yd plot', size: '200 sq yd', price: 3600000 }, { name: '300 sq yd plot', size: '300 sq yd', price: 5400000 }, { name: '500 sq yd plot', size: '500 sq yd', price: 9000000 }], amenities: A.plot, gallery: img(35, 34, 54), floorPlans: [], advantages: ['HMDA-approved layout', '12 minutes from the airport', '40 ft and 60 ft blacktop roads', 'Underground drainage and street lighting'], developer: 'TerraVana Developers (sample)', overview: 'A 45-acre plotted development with a clubhouse plot and parks marked in the approved layout.', investmentInfo: 'Spot registration. Loans available from select banks.', featured: true },
    { id: 'PR-204', name: 'Madhapur Trade Square', category: 'Commercial Projects', ...LOC.madhapur, priceFrom: 12500000, priceTo: 95000000, status: 'Under construction', possession: 'June 2027', rera: 'P024000XXXXX (sample)', configurations: [{ name: 'Retail shop', size: '400–900 sq ft', price: 12500000 }, { name: 'Office suite', size: '1,200–3,000 sq ft', price: 21000000 }, { name: 'Full floor', size: '12,000 sq ft', price: 95000000 }], amenities: A.basic.concat(['CCTV']), gallery: img(12, 13, 38, 55, 39), floorPlans: ['/img/floorplan.svg'], advantages: ['On the 100 ft road', 'Metro station 400 m', 'Three levels of parking'], developer: 'TerraVana Developers (sample)', overview: 'Ground plus nine floors of retail and office space with a double-height lobby.', investmentInfo: 'Pre-leased options available for select units.' },
    { id: 'PR-205', name: 'Vikarabad Farm Estates', category: 'Land Projects', ...LOC.vikarabad, priceFrom: 2400000, priceTo: 9600000, status: 'Open for booking', possession: 'Immediate registration', rera: 'Not applicable (agricultural land)', configurations: [{ name: 'Quarter-acre farm plot', size: '0.25 acre', price: 2400000 }, { name: 'Half-acre farm plot', size: '0.5 acre', price: 4800000 }, { name: 'One-acre farm plot', size: '1 acre', price: 9600000 }], amenities: ['Security', 'Gardens', 'Clubhouse'], gallery: img(14, 48, 33, 53), floorPlans: [], advantages: ['90 minutes from Hyderabad', 'Managed farming option', 'Drip line to every plot'], developer: 'TerraVana Farms (sample)', overview: 'Individually registered farm plots inside a fenced 80-acre estate near the Ananthagiri hills.', investmentInfo: 'Agricultural land; buyers should confirm eligibility to purchase under state rules.' },
    { id: 'PR-206', name: 'Kohir Mango Orchard', category: 'Plantation Projects', ...LOC.zaheerabad, priceFrom: 600000, priceTo: 2400000, status: 'Open for participation', possession: '15-year project', rera: 'Not applicable', configurations: [{ name: 'Quarter-acre unit', size: '0.25 acre', price: 600000 }, { name: 'One-acre unit', size: '1 acre', price: 2400000 }], amenities: [], gallery: img(41, 46, 51, 49), floorPlans: [], advantages: ['Drip-irrigated high-density orchard', 'Profit shared after eligible expenses', 'Annual project statement to every participant'], developer: 'TerraVana Farms (sample)', overview: 'A managed mango orchard run on a profit-sharing agreement. See the plantation page for full terms and risks.', investmentInfo: 'Profit share is per the signed agreement. Returns are not guaranteed.', plantationSlug: 'kohir-mango-orchard' },
  ].map((p, i) => ({ ...p, slug: slugify(p.name), createdAt: daysAgo(i * 3 + 1), address: `${p.areaName}, ${p.city}, ${p.state}`, nearby: nearbyCity }));

  const amenities = ['Swimming pool', 'Gym', 'Clubhouse', "Children's play area", 'Jogging track', 'Gardens', 'Security', 'CCTV', 'Parking', 'Power backup', 'Sports facilities', 'Multipurpose hall', 'Indoor games', 'Outdoor games'];

  // No staff accounts are seeded: create the first admin with `npm run create-admin`.
  const users = [];

  const sampleLead = (i, o) => ({ id: `L-${5000 + i}`, status: 'New', source: 'Website', notes: [], assignedTo: '', email: '', message: '', extra: {}, consent: true, createdAt: daysAgo(i), ...o });
  const leads = [
    sampleLead(0, { type: 'enquiry', name: 'Ravi Teja', phone: '9000000001', email: 'ravi@example.com', itemType: 'property', itemId: properties[0].id, itemTitle: properties[0].title, message: 'Is the price negotiable? I can visit this weekend.' }),
    sampleLead(1, { type: 'investment', name: 'Meenakshi Iyer', phone: '9000000002', email: 'meena@example.com', itemType: 'plantation', itemId: 'PL-101', itemTitle: 'Kohir Mango Orchard', source: 'Plantation Campaign', status: 'Follow-up', extra: { investmentRange: '₹10–25 lakh', preferredLocation: 'Telangana' } }),
    sampleLead(2, { type: 'rental', name: 'Arjun Mehta', phone: '9000000003', itemType: 'property', itemId: properties[10].id, itemTitle: properties[10].title, source: 'Google Ads', status: 'Site Visit Scheduled' }),
    sampleLead(3, { type: 'lease', name: 'Lakshmi Agro Farms', phone: '9000000004', itemType: 'property', itemId: properties[16].id, itemTitle: properties[16].title, source: 'Referral', status: 'Negotiation' }),
    sampleLead(5, { type: 'brochure', name: 'Sana Khan', phone: '9000000005', email: 'sana@example.com', itemType: 'project', itemId: 'PR-201', itemTitle: 'TerraVana Lakeside Residences', source: 'Meta Ads', status: 'Contacted' }),
    sampleLead(8, { type: 'enquiry', name: 'Vikram Rao', phone: '9000000006', itemType: 'property', itemId: properties[1].id, itemTitle: properties[1].title, source: 'Organic Search', status: 'Converted' }),
  ];
  const visits = [
    { id: 'V-7001', name: 'Arjun Mehta', phone: '9000000003', email: '', itemId: properties[10].id, itemTitle: properties[10].title, date: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), time: '11:00', visitors: 2, message: '', status: 'Requested', assignedTo: '', createdAt: daysAgo(1) },
  ];

  const settings = {
    siteName: 'TerraVana',
    tagline: 'Homes, land and plantations — one verified marketplace',
    phone: '+91 90000 00000',
    whatsapp: '919000000000',
    email: 'hello@terravana.in',
    address: '4th Floor, Sample Towers, Road No. 2, Banjara Hills, Hyderabad 500034',
    hours: 'Monday to Saturday, 9:30 am to 6:30 pm',
    salesTeam: ['Sales Desk', 'Anil (Hyderabad)', 'Priya (Bengaluru)', 'Farm visits team'],
  };

  return { properties, plantations, projects, amenities, users, leads, visits, submissions: [], notifications: [], settings, counters: { lead: 5100, visit: 7100, sub: 9000, prop: pid, user: 10 } };
}
