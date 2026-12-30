import type { DestinationCard } from '../types/travel.ts';

export const HERO_IMAGE_URL = '/src/assets/images/hero_alpine_twilight_1798437456255.jpg';

export const CURATED_DESTINATIONS: DestinationCard[] = [
  {
    slug: 'manali-himachal',
    name: 'Manali',
    country: 'India',
    region: 'Himachal Pradesh',
    category: 'Mountains',
    summary:
      'High-altitude cedar valley gateway linking Old Manali cafes, Solang alpine sports, and Atal Tunnel excursions into Lahaul.',
    highlights: ['Hadimba Devi Temple', 'Solang Valley', 'Old Manali', 'Atal Tunnel & Sissu'],
    bestSeason: 'Oct–Jun (snow peaks Dec–Feb)',
    approxBudgetPerPerson: '₹14,000–₹26,000 (5 days, estimate)',
    nearbyPlaces: ['Kasol', 'Naggar Castle', 'Jibhi', 'Sissu'],
    travelTips: [
      'Overnight Volvo buses from Delhi/Chandigarh keep intercity transport economical.',
      'Check Rohtang/Atal Tunnel road advisories before winter departures.',
      'Stay in Old Manali or Vashisht for walkable cafes and quieter nights.',
    ],
    imageUrl: '/src/assets/images/dest_manali_valley_1798437456915.jpg',
  },
  {
    slug: 'kyoto-japan',
    name: 'Kyoto',
    country: 'Japan',
    region: 'Kansai',
    category: 'Cultural',
    summary:
      'Historic imperial capital known for preserved wooden machiya lanes, Zen moss gardens, Shinto shrines, and seasonal dining.',
    highlights: ['Fushimi Inari Taisha', 'Higashiyama & Kiyomizu-dera', 'Arashiyama Bamboo Grove', 'Nishiki Market'],
    bestSeason: 'Mar–May & Oct–Nov',
    approxBudgetPerPerson: '₹85,000–₹1,45,000 (5 days, ex-flights est.)',
    nearbyPlaces: ['Nara', 'Osaka', 'Uji', 'Kurama'],
    travelTips: [
      'Start Fushimi Inari and Arashiyama before 07:30 to avoid peak crowds.',
      'Load an IC card for seamless bus and subway transfers across Kyoto and Osaka.',
      'Check temple entry cutoffs (many close by 17:00).',
    ],
    imageUrl: '/src/assets/images/dest_kyoto_twilight_1798437457164.jpg',
  },
  {
    slug: 'amalfi-coast-italy',
    name: 'Amalfi Coast',
    country: 'Italy',
    region: 'Campania',
    category: 'Beaches',
    summary:
      'Dramatic limestone cliffs terraced with lemon groves, pastel fishing villages, coastal ferries, and sunlit Tyrrhenian coves.',
    highlights: ['Positano', 'Ravello Gardens', 'Amalfi Cathedral', 'Path of the Gods'],
    bestSeason: 'May–Jun & Sep–Oct',
    approxBudgetPerPerson: '₹1,10,000–₹1,90,000 (5 days, ex-flights est.)',
    nearbyPlaces: ['Capri', 'Sorrento', 'Pompeii', 'Naples'],
    travelTips: [
      'Use coastal ferries over driving the narrow SS163 highway in peak summer.',
      'Base yourself in Sorrento or Salerno for more predictable transit and lower lodging costs.',
      'Book Ravello villa gardens and ferry slots in advance during shoulder season.',
    ],
    imageUrl: '/src/assets/images/dest_amalfi_coast_1798437454955.jpg',
  },
  {
    slug: 'pangong-ladakh',
    name: 'Leh & Pangong Lake',
    country: 'India',
    region: 'Ladakh',
    category: 'Adventure',
    summary:
      'Stark trans-Himalayan plateau featuring ancient cliffside monasteries, high mountain passes, and mirror-blue brackish lakes.',
    highlights: ['Pangong Tso', 'Nubra Valley', 'Thiksey Monastery', 'Shanti Stupa'],
    bestSeason: 'May–Sep',
    approxBudgetPerPerson: '₹28,000–₹48,000 (6 days, estimate)',
    nearbyPlaces: ['Tso Moriri', 'Khardung La', 'Turtuk', 'Hanle'],
    travelTips: [
      'Reserve your first 48 hours in Leh purely for acclimatization and hydration.',
      'Apply for the Inner Line Permit online or locally before heading toward Nubra/Pangong.',
      'Carry offline maps and cash since mobile networks drop across mountain passes.',
    ],
    imageUrl: '/src/assets/images/dest_ladakh_pangong_1798437456744.jpg',
  },
  {
    slug: 'hampi-karnataka',
    name: 'Hampi',
    country: 'India',
    region: 'Karnataka',
    category: 'Historical',
    summary:
      'UNESCO-listed boulder-strewn ruins of the Vijayanagara Empire along the Tungabhadra River, ideal for cycling and sunrise treks.',
    highlights: ['Virupaksha Temple', 'Vittala Stone Chariot', 'Matanga Hill Sunrise', 'Tungabhadra Coracle Ride'],
    bestSeason: 'Oct–Feb',
    approxBudgetPerPerson: '₹9,500–₹16,000 (3 days, estimate)',
    nearbyPlaces: ['Anegundi', 'Badami Caves', 'Pattadakal', 'Hospet'],
    travelTips: [
      'Take the overnight train from Bengaluru to Hosapete Junction (12 km from Hampi).',
      'Rent a bicycle or electric scooter to cover the sprawling Royal Enclosure.',
      'Dress modestly inside active temples and carry refillable water bottles.',
    ],
  },
  {
    slug: 'gokarna-karnataka',
    name: 'Gokarna',
    country: 'India',
    region: 'Karnataka',
    category: 'Budget',
    summary:
      'Laid-back Konkan coastal town combining cliffside beach trails, calm swimming coves, and historic temple lanes.',
    highlights: ['Om Beach', 'Kudle Beach', 'Half Moon & Paradise Trail', 'Mirjan Fort'],
    bestSeason: 'Oct–Mar',
    approxBudgetPerPerson: '₹8,000–₹14,500 (3 days, estimate)',
    nearbyPlaces: ['Murdeshwar', 'Yana Caves', 'Vibhooti Falls', 'Karwar'],
    travelTips: [
      'Hike the Kudle–Om–Half Moon cliff trail early morning or late afternoon.',
      'Overnight buses from Bengaluru reach Gokarna town by sunrise.',
      'Watch tide tables before planning rocky cove crossings.',
    ],
  },
  {
    slug: 'zanskar-valley',
    name: 'Zanskar Valley',
    country: 'India',
    region: 'Ladakh',
    category: 'Hidden Gems',
    summary:
      'Remote high-altitude valley carved by turquoise glacial rivers, dramatic canyon walls, and centuries-old cliffside gompas.',
    highlights: ['Phuktal Monastery', 'Drang-Drung Glacier', 'Karsha Gompa', 'Pensi La Pass'],
    bestSeason: 'Jun–Sep',
    approxBudgetPerPerson: '₹32,000–₹52,000 (7 days, estimate)',
    nearbyPlaces: ['Kargil', 'Suru Valley', 'Padum', 'Lamayuru'],
    travelTips: [
      'Pack insulated layers year-round; valley temperatures plunge rapidly after sunset.',
      'Verify Shinku La / Pensi La pass clearance before hiring shared taxis.',
      'Keep spare power banks and offline GPX tracks.',
    ],
  },
  {
    slug: 'munnar-kerala',
    name: 'Munnar & Allepey',
    country: 'India',
    region: 'Kerala',
    category: 'Family',
    summary:
      'Mist-draped tea estates and shola forests paired seamlessly with tranquil backwater houseboats across Vembanad Lake.',
    highlights: ['Eravikulam National Park', 'Kolukkumalai Ridge', 'Tea Museum', 'Alleppey Backwaters'],
    bestSeason: 'Sep–Mar',
    approxBudgetPerPerson: '₹16,000–₹28,000 (5 days, estimate)',
    nearbyPlaces: ['Thekkady', 'Kochi Fort', 'Marayoor', 'Kumarakom'],
    travelTips: [
      'Travel between Kochi, Munnar, and Alleppey in morning daylight for mountain views.',
      'Confirm AC hours and meal inclusions before finalizing a houseboat charter.',
      'Reserve Eravikulam park entry slots online during peak holiday weeks.',
    ],
  },
];
