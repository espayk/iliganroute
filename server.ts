import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import type {
  EventCategory,
  EventClosureImpact,
  RoadClosure,
  TrafficCategory,
  TrafficReport,
  TrafficSeverity,
  TransitLine,
  UpcomingEvent,
} from './src/types/transit.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'commuter-data.json');

interface PersistedData {
  transitLines: TransitLine[];
  trafficReports: TrafficReport[];
  roadClosures: RoadClosure[];
  upcomingEvents: UpcomingEvent[];
}

const INITIAL_TRANSIT_LINES: TransitLine[] = [
  {
    id: 'line-1a',
    code: '1A',
    name: 'City Proper – Tibanga – Hinaplanon',
    vehicleType: 'Jeepney',
    originQuery: 'Iligan City Public Plaza, Iligan City',
    destinationQuery: 'Hinaplanon, Iligan City',
    viaCorridors: ['Roxas Ave', 'Tibanga Highway', 'Andres Bonifacio Ave'],
    fareRangePhp: '₱13 – ₱16',
    headwayMinutes: 'Every 3–5 min',
    operatingHours: '04:30 – 21:30',
    landmarks: ['City Plaza', 'MSU-IIT Main Gate', 'Tibanga Market', 'Hinaplanon Crossing'],
    colorHex: '#1D4ED8',
  },
  {
    id: 'line-2b',
    code: '2B',
    name: 'Tambo Terminal (IBJT North) – City Proper',
    vehicleType: 'Modern PUV',
    originQuery: 'Integrated Bus and Jeepney Terminal Tambo, Iligan City',
    destinationQuery: 'Pala-o Public Market, Iligan City',
    viaCorridors: ['Tibanga Highway', 'Quezon Ave', 'Aguinaldo St'],
    fareRangePhp: '₱15 – ₱20',
    headwayMinutes: 'Every 5–8 min',
    operatingHours: '05:00 – 22:00',
    landmarks: ['IBJT North (Tambo)', 'Gaisano Mall', 'City Hall Junction', 'Pala-o Market'],
    colorHex: '#0F766E',
  },
  {
    id: 'line-3c',
    code: '3C',
    name: 'City Proper – Tubod – Robinsons – Buru-un',
    vehicleType: 'Jeepney',
    originQuery: 'Pala-o Public Market, Iligan City',
    destinationQuery: 'Buru-un, Iligan City',
    viaCorridors: ['Quezon Ave', 'Macapagal Ave', 'National Highway'],
    fareRangePhp: '₱13 – ₱25',
    headwayMinutes: 'Every 4–6 min',
    operatingHours: '04:45 – 21:30',
    landmarks: ['Pala-o Market', 'Robinsons Place Iligan', 'Tubod', 'Timoga', 'Buru-un'],
    colorHex: '#B45309',
  },
  {
    id: 'line-4d',
    code: '4D',
    name: 'City Proper – Suarez – Maria Cristina',
    vehicleType: 'Jeepney',
    originQuery: 'Iligan City Public Plaza, Iligan City',
    destinationQuery: 'Maria Cristina, Iligan City',
    viaCorridors: ['Quezon Ave', 'Tomas Cabili', 'Suarez Highway'],
    fareRangePhp: '₱14 – ₱24',
    headwayMinutes: 'Every 6–10 min',
    operatingHours: '05:00 – 20:30',
    landmarks: ['Quezon Ave', 'Tomas Cabili', 'Suarez', 'NPC / Maria Cristina'],
    colorHex: '#4338CA',
  },
  {
    id: 'line-5e',
    code: '5E',
    name: 'Pala-o – Del Carmen – Ubaldo Laya Loop',
    vehicleType: 'Jeepney',
    originQuery: 'Pala-o Public Market, Iligan City',
    destinationQuery: 'Del Carmen, Iligan City',
    viaCorridors: ['Ubaldo Laya', 'San Miguel', 'B.S. Ong St'],
    fareRangePhp: '₱13 – ₱15',
    headwayMinutes: 'Every 5–7 min',
    operatingHours: '05:00 – 20:00',
    landmarks: ['Pala-o Market', 'Ubaldo Laya', 'San Miguel', 'Del Carmen'],
    colorHex: '#0369A1',
  },
  {
    id: 'line-6f',
    code: '6F',
    name: 'City Proper – Tambacan – Pala-o Loop',
    vehicleType: 'Jeepney',
    originQuery: 'Iligan City Public Plaza, Iligan City',
    destinationQuery: 'Tambacan, Iligan City',
    viaCorridors: ['Roxas Ave', 'Tambacan Bridge', 'Sabayle St'],
    fareRangePhp: '₱13',
    headwayMinutes: 'Every 4–6 min',
    operatingHours: '05:00 – 21:00',
    landmarks: ['City Plaza', 'Sabayle St', 'Tambacan Bridge', 'Tambacan'],
    colorHex: '#15803D',
  },
  {
    id: 'bus-north',
    code: 'BUS-N',
    name: 'IBJT Tambo – Laguindingan / Cagayan de Oro Express',
    vehicleType: 'Bus',
    originQuery: 'Integrated Bus and Jeepney Terminal Tambo, Iligan City',
    destinationQuery: 'Lugait, Misamis Oriental',
    viaCorridors: ['Iligan-CDO National Highway', 'Dalipuga', 'Kiwalan'],
    fareRangePhp: '₱35 – ₱180',
    headwayMinutes: 'Every 15–20 min',
    operatingHours: '03:30 – 22:30',
    landmarks: ['IBJT North (Tambo)', 'Santa Filomena', 'Kiwalan', 'Dalipuga'],
    colorHex: '#334155',
  },
  {
    id: 'bus-south',
    code: 'BUS-S',
    name: 'IBJT South – Tubod – Kapatagan / Pagadian Line',
    vehicleType: 'Bus',
    originQuery: 'Robinsons Place Iligan, Iligan City',
    destinationQuery: 'Linamon, Lanao del Norte',
    viaCorridors: ['Macapagal Ave', 'Suarez', 'Buru-un', 'Linamon Highway'],
    fareRangePhp: '₱30 – ₱210',
    headwayMinutes: 'Every 20–30 min',
    operatingHours: '04:00 – 21:00',
    landmarks: ['Southbound Stop (Tubod)', 'Buru-un Crossing', 'Linamon'],
    colorHex: '#475569',
  },
];

const INITIAL_TRAFFIC_REPORTS: TrafficReport[] = [
  {
    id: 'rep-1',
    type: 'traffic',
    locationLabel: 'Tibanga Highway (MSU-IIT Frontage)',
    corridorArea: 'Tibanga',
    searchQuery: 'MSU-IIT, Tibanga, Iligan City',
    severity: 'Heavy',
    category: 'PUV Queue',
    description:
      'Slow-moving southbound queue due to class dismissal and double-loading jeepneys near the pedestrian overpass.',
    detourSuggestion: 'Take C3 Circumferential Road via Santiago to bypass Tibanga Highway.',
    affectedLines: ['1A', '2B'],
    reporterName: 'M. Dalisay',
    createdAt: new Date(Date.now() - 18 * 60_000).toISOString(),
    confirmations: 14,
    coordinates: null,
  },
  {
    id: 'rep-2',
    type: 'traffic',
    locationLabel: 'Roxas Avenue near City Public Plaza',
    corridorArea: 'Poblacion',
    searchQuery: 'Roxas Avenue, Iligan City',
    severity: 'Moderate',
    category: 'Congestion',
    description:
      'Steady buildup between Sabayle and Lluch Street; right lane occupied by unloading delivery vans.',
    detourSuggestion: 'Use Quezon Avenue or Badelles Street for faster east-west crossing.',
    affectedLines: ['1A', '6F'],
    reporterName: 'R. Villanueva',
    createdAt: new Date(Date.now() - 37 * 60_000).toISOString(),
    confirmations: 8,
    coordinates: null,
  },
  {
    id: 'rep-3',
    type: 'traffic',
    locationLabel: 'Tubod Bridge & Robinsons Approach',
    corridorArea: 'Tubod',
    searchQuery: 'Robinsons Place Iligan, Iligan City',
    severity: 'Moderate',
    category: 'Roadwork',
    description:
      'Outer southbound lane coned off for drainage inspection. Expect 6–10 minute delay approaching the mall junction.',
    detourSuggestion: 'Use Macapagal Avenue inner lane or transfer at Pala-o before peak hour.',
    affectedLines: ['3C', 'BUS-S'],
    reporterName: 'K. Pangilinan',
    createdAt: new Date(Date.now() - 65 * 60_000).toISOString(),
    confirmations: 11,
    coordinates: null,
  },
  {
    id: 'rep-4',
    type: 'traffic',
    locationLabel: 'C3 Circumferential Road (Hinaplanon Junction)',
    corridorArea: 'Hinaplanon',
    searchQuery: 'Hinaplanon, Iligan City',
    severity: 'Clear',
    category: 'Congestion',
    description:
      'Both directions flowing smoothly. Recommended alternative if heading toward City Hall or Tambo.',
    affectedLines: ['1A'],
    reporterName: 'J. Macaumbos',
    createdAt: new Date(Date.now() - 92 * 60_000).toISOString(),
    confirmations: 6,
    coordinates: null,
  },
];

const INITIAL_ROAD_CLOSURES: RoadClosure[] = [
  {
    id: 'cls-1',
    type: 'closure',
    streetSegment: 'Aguinaldo Street (Market Side Segment)',
    corridorArea: 'Pala-o / Poblacion',
    searchQuery: 'Aguinaldo Street, Iligan City',
    closureType: 'One-Way Re-route',
    effectiveWindow: '06:00 – 20:00 Daily',
    reason: 'Pala-o market loading bay enforcement & sidewalk widening works.',
    recommendedDetour: 'Northbound vehicles re-routed via Quezon Ave Ext and Benito Labao St.',
    detourOriginQuery: 'Pala-o Public Market, Iligan City',
    detourWaypointQuery: 'Quezon Avenue, Iligan City',
    detourDestinationQuery: 'Iligan City Public Plaza, Iligan City',
    affectedLines: ['2B', '3C', '5E'],
    announcedBy: 'Iligan City Traffic & Parking Management Office',
    createdAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
    coordinates: null,
  },
  {
    id: 'cls-2',
    type: 'closure',
    streetSegment: 'San Miguel – Ubaldo Laya Culvert Crossing',
    corridorArea: 'Ubaldo Laya',
    searchQuery: 'Ubaldo Laya, Iligan City',
    closureType: 'Lane Restriction',
    effectiveWindow: 'Dec 1 – Dec 15, 2026',
    reason: 'Stormwater box-culvert reinforcement; single-lane alternating traffic for PUVs.',
    recommendedDetour: 'Light vehicles & commuters can bypass via Villaverde / Sabayle St.',
    detourOriginQuery: 'Pala-o Public Market, Iligan City',
    detourWaypointQuery: 'Villaverde, Iligan City',
    detourDestinationQuery: 'Del Carmen, Iligan City',
    affectedLines: ['5E'],
    announcedBy: 'City Engineering Office',
    createdAt: new Date(Date.now() - 18 * 3600_000).toISOString(),
    coordinates: null,
  },
  {
    id: 'cls-3',
    type: 'closure',
    streetSegment: 'Tambacan Riverside Approach Road',
    corridorArea: 'Tambacan',
    searchQuery: 'Tambacan, Iligan City',
    closureType: 'Full Closure',
    effectiveWindow: '22:00 – 04:30 Nightly',
    reason: 'Nighttime asphalt resurfacing along the bridge approach.',
    recommendedDetour: 'All late-night commuters use Tubod Bridge via Macapagal Ave.',
    detourOriginQuery: 'Iligan City Public Plaza, Iligan City',
    detourWaypointQuery: 'Tubod, Iligan City',
    detourDestinationQuery: 'Tambacan, Iligan City',
    affectedLines: ['6F'],
    announcedBy: 'DPWH Lanao del Norte 2nd DEO',
    createdAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    coordinates: null,
  },
];

const INITIAL_UPCOMING_EVENTS: UpcomingEvent[] = [
  {
    id: 'evt-1',
    type: 'event',
    title: 'Paskuhan sa Iligan Night Market & Plaza Lighting',
    eventCategory: 'Festival & Market',
    venueOrCorridor: 'Quezon Avenue fronting Iligan City Public Plaza',
    corridorArea: 'Poblacion / City Proper',
    searchQuery: 'Iligan City Public Plaza, Iligan City',
    eventDateLabel: 'Dec 5 – Dec 23, 2026',
    timeWindow: '17:00 – 22:00',
    expectedTrafficImpact: 'Heavy',
    closureImpact: 'Partial Lane Closure',
    affectedStreets: ['Quezon Ave', 'Gen. Aguinaldo St', 'Roxas Ave'],
    affectedLines: ['1A', '2B', '3C', '6F'],
    recommendedDetour: 'Use Badelles St or Sabayle St to bypass the evening plaza crowd.',
    detourOriginQuery: 'Pala-o Public Market, Iligan City',
    detourWaypointQuery: 'Sabayle Street, Iligan City',
    detourDestinationQuery: 'MSU-IIT, Tibanga, Iligan City',
    organizer: 'Iligan City Tourism & Cultural Affairs',
    createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    coordinates: null,
  },
  {
    id: 'evt-2',
    type: 'event',
    title: 'MSU-IIT Campus Parade & Foundation Run',
    eventCategory: 'Civic Parade',
    venueOrCorridor: 'Tibanga Highway (City Plaza to MSU-IIT Main Gate)',
    corridorArea: 'Tibanga',
    searchQuery: 'MSU-IIT, Tibanga, Iligan City',
    eventDateLabel: 'Mon, Dec 7, 2026',
    timeWindow: '06:00 – 10:30',
    expectedTrafficImpact: 'Heavy',
    closureImpact: 'Rolling Closure',
    affectedStreets: ['Tibanga Highway', 'Andres Bonifacio Ave'],
    affectedLines: ['1A', '2B', 'BUS-N'],
    recommendedDetour: 'Northbound and southbound commuters detour via C3 Circumferential Road.',
    detourOriginQuery: 'Iligan City Public Plaza, Iligan City',
    detourWaypointQuery: 'Santiago, Iligan City',
    detourDestinationQuery: 'Hinaplanon, Iligan City',
    organizer: 'MSU-IIT Student Council & City Traffic Office',
    createdAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
    coordinates: null,
  },
  {
    id: 'evt-3',
    type: 'event',
    title: 'Pala-o Weekend Trade Fair & Livestock Expo',
    eventCategory: 'Festival & Market',
    venueOrCorridor: 'Pala-o Public Market Perimeter & Gregorio Lluch St',
    corridorArea: 'Pala-o',
    searchQuery: 'Pala-o Public Market, Iligan City',
    eventDateLabel: 'Dec 11 – Dec 13, 2026',
    timeWindow: '08:00 – 20:00',
    expectedTrafficImpact: 'Heavy',
    closureImpact: 'Full Road Closure',
    affectedStreets: ['Gregorio Lluch St', 'Aguinaldo St Ext'],
    affectedLines: ['2B', '3C', '5E'],
    recommendedDetour: 'Jeepneys re-routed along Benito Labao St and Quezon Ave.',
    detourOriginQuery: 'Iligan City Hall, Buhanginan Hills, Iligan City',
    detourWaypointQuery: 'Quezon Avenue, Iligan City',
    detourDestinationQuery: 'Robinsons Place Iligan, Tubod, Iligan City',
    organizer: 'City Economic Enterprise Office',
    createdAt: new Date(Date.now() - 12 * 3600_000).toISOString(),
    coordinates: null,
  },
  {
    id: 'evt-4',
    type: 'event',
    title: 'Iligan Bay Coastal 10K Fun Run',
    eventCategory: 'Sports & Run',
    venueOrCorridor: 'Macapagal Ave – Tubod – Buru-un Coastal Highway',
    corridorArea: 'Tubod',
    searchQuery: 'Robinsons Place Iligan, Tubod, Iligan City',
    eventDateLabel: 'Sun, Dec 13, 2026',
    timeWindow: '04:30 – 08:30',
    expectedTrafficImpact: 'Moderate',
    closureImpact: 'Partial Lane Closure',
    affectedStreets: ['Macapagal Ave', 'Tubod Coastal Approach'],
    affectedLines: ['3C', '4D', 'BUS-S'],
    recommendedDetour: 'Expect single-lane counterflow; allow +15 min for southbound trips.',
    detourOriginQuery: 'Pala-o Public Market, Iligan City',
    detourWaypointQuery: 'Tomas Cabili, Iligan City',
    detourDestinationQuery: 'Buru-un, Iligan City',
    organizer: 'Iligan Runners Guild',
    createdAt: new Date(Date.now() - 20 * 3600_000).toISOString(),
    coordinates: null,
  },
];

function ensureDataStore(): PersistedData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seeded: PersistedData = {
      transitLines: INITIAL_TRANSIT_LINES,
      trafficReports: INITIAL_TRAFFIC_REPORTS,
      roadClosures: INITIAL_ROAD_CLOSURES,
      upcomingEvents: INITIAL_UPCOMING_EVENTS,
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    return {
      transitLines: parsed.transitLines ?? INITIAL_TRANSIT_LINES,
      trafficReports: parsed.trafficReports ?? INITIAL_TRAFFIC_REPORTS,
      roadClosures: parsed.roadClosures ?? INITIAL_ROAD_CLOSURES,
      upcomingEvents: parsed.upcomingEvents ?? INITIAL_UPCOMING_EVENTS,
    };
  } catch {
    const fallback: PersistedData = {
      transitLines: INITIAL_TRANSIT_LINES,
      trafficReports: INITIAL_TRAFFIC_REPORTS,
      roadClosures: INITIAL_ROAD_CLOSURES,
      upcomingEvents: INITIAL_UPCOMING_EVENTS,
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

function saveDataStore(data: PersistedData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json());

  let store = ensureDataStore();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/transit-lines', (_req, res) => {
    res.json({ transitLines: store.transitLines });
  });

  app.get('/api/reports', (_req, res) => {
    res.json({
      trafficReports: store.trafficReports,
      roadClosures: store.roadClosures,
      upcomingEvents: store.upcomingEvents,
    });
  });

  app.post('/api/reports', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const reportType =
      body.reportType === 'closure'
        ? 'closure'
        : body.reportType === 'event'
          ? 'event'
          : 'traffic';

    const locationLabel =
      typeof body.locationLabel === 'string' ? body.locationLabel.trim().slice(0, 120) : '';
    const corridorArea =
      typeof body.corridorArea === 'string' ? body.corridorArea.trim().slice(0, 80) : 'Iligan City';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 400) : '';
    const detourSuggestion =
      typeof body.detourSuggestion === 'string'
        ? body.detourSuggestion.trim().slice(0, 240)
        : undefined;
    const reporterName =
      typeof body.reporterName === 'string' && body.reporterName.trim()
        ? body.reporterName.trim().slice(0, 60)
        : 'Commuter';

    if (!locationLabel || !description) {
      res.status(400).json({ error: 'Location and description are required.' });
      return;
    }

    const rawCoords = body.coordinates as { lat?: unknown; lng?: unknown } | null | undefined;
    const coordinates =
      rawCoords &&
      typeof rawCoords.lat === 'number' &&
      typeof rawCoords.lng === 'number' &&
      Number.isFinite(rawCoords.lat) &&
      Number.isFinite(rawCoords.lng)
        ? { lat: rawCoords.lat, lng: rawCoords.lng }
        : null;

    const affectedLines = Array.isArray(body.affectedLines)
      ? body.affectedLines
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().slice(0, 12))
          .filter(Boolean)
      : [];

    if (reportType === 'closure') {
      const allowedClosureTypes = ['Full Closure', 'One-Way Re-route', 'Lane Restriction'] as const;
      const closureType = allowedClosureTypes.includes(body.closureType as (typeof allowedClosureTypes)[number])
        ? (body.closureType as RoadClosure['closureType'])
        : 'Lane Restriction';

      const effectiveWindow =
        typeof body.effectiveWindow === 'string' && body.effectiveWindow.trim()
          ? body.effectiveWindow.trim().slice(0, 80)
          : 'Effective Immediately';

      const newClosure: RoadClosure = {
        id: `cls-${Date.now()}`,
        type: 'closure',
        streetSegment: locationLabel,
        corridorArea: corridorArea || 'Iligan City',
        searchQuery: `${locationLabel}, Iligan City`,
        closureType,
        effectiveWindow,
        reason: description,
        recommendedDetour: detourSuggestion || 'Follow posted local traffic signs and alternate streets.',
        detourOriginQuery: `${locationLabel}, Iligan City`,
        detourWaypointQuery: 'Quezon Avenue, Iligan City',
        detourDestinationQuery: 'Iligan City Public Plaza, Iligan City',
        affectedLines,
        announcedBy: `Commuter Advisory · ${reporterName}`,
        createdAt: new Date().toISOString(),
        coordinates,
      };

      store.roadClosures = [newClosure, ...store.roadClosures];
      saveDataStore(store);
      res.status(201).json({ item: newClosure });
      return;
    }

    if (reportType === 'event') {
      const eventTitle =
        typeof body.eventTitle === 'string' && body.eventTitle.trim()
          ? body.eventTitle.trim().slice(0, 120)
          : locationLabel;
      const allowedEventCategories: EventCategory[] = [
        'Civic Parade',
        'Festival & Market',
        'Sports & Run',
        'Campus Event',
      ];
      const eventCategory = allowedEventCategories.includes(body.eventCategory as EventCategory)
        ? (body.eventCategory as EventCategory)
        : 'Civic Parade';

      const allowedClosureImpacts: EventClosureImpact[] = [
        'Full Road Closure',
        'Rolling Closure',
        'Partial Lane Closure',
        'Expect Delays',
      ];
      const closureImpact = allowedClosureImpacts.includes(body.closureImpact as EventClosureImpact)
        ? (body.closureImpact as EventClosureImpact)
        : 'Partial Lane Closure';

      const eventDateLabel =
        typeof body.eventDateLabel === 'string' && body.eventDateLabel.trim()
          ? body.eventDateLabel.trim().slice(0, 60)
          : 'Upcoming';

      const effectiveWindow =
        typeof body.effectiveWindow === 'string' && body.effectiveWindow.trim()
          ? body.effectiveWindow.trim().slice(0, 60)
          : '06:00 – 18:00';

      const expectedTrafficImpact =
        body.expectedTrafficImpact === 'Moderate' ? 'Moderate' : 'Heavy';

      const newEvent: UpcomingEvent = {
        id: `evt-${Date.now()}`,
        type: 'event',
        title: eventTitle,
        eventCategory,
        venueOrCorridor: locationLabel,
        corridorArea: corridorArea || 'Iligan City',
        searchQuery: `${locationLabel}, Iligan City`,
        eventDateLabel,
        timeWindow: effectiveWindow,
        expectedTrafficImpact,
        closureImpact,
        affectedStreets: [locationLabel],
        affectedLines,
        recommendedDetour:
          detourSuggestion || `${description} Expect delays and use parallel streets.`,
        detourOriginQuery: `${locationLabel}, Iligan City`,
        detourWaypointQuery: 'Quezon Avenue, Iligan City',
        detourDestinationQuery: 'Iligan City Public Plaza, Iligan City',
        organizer: reporterName,
        createdAt: new Date().toISOString(),
        coordinates,
      };

      store.upcomingEvents = [newEvent, ...store.upcomingEvents];
      saveDataStore(store);
      res.status(201).json({ item: newEvent });
      return;
    }

    const allowedSeverities: TrafficSeverity[] = ['Clear', 'Moderate', 'Heavy'];
    const severity = allowedSeverities.includes(body.severity as TrafficSeverity)
      ? (body.severity as TrafficSeverity)
      : 'Moderate';

    const allowedCategories: TrafficCategory[] = [
      'Congestion',
      'Roadwork',
      'Flooding',
      'PUV Queue',
      'Incident',
    ];
    const category = allowedCategories.includes(body.category as TrafficCategory)
      ? (body.category as TrafficCategory)
      : 'Congestion';

    const newReport: TrafficReport = {
      id: `rep-${Date.now()}`,
      type: 'traffic',
      locationLabel,
      corridorArea: corridorArea || 'Iligan City',
      searchQuery: `${locationLabel}, Iligan City`,
      severity,
      category,
      description,
      detourSuggestion,
      affectedLines,
      reporterName,
      createdAt: new Date().toISOString(),
      confirmations: 1,
      coordinates,
    };

    store.trafficReports = [newReport, ...store.trafficReports];
    saveDataStore(store);
    res.status(201).json({ item: newReport });
  });

  app.patch('/api/reports/:id/confirm', (req, res) => {
    const { id } = req.params;
    const report = store.trafficReports.find((r) => r.id === id);
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }
    report.confirmations += 1;
    saveDataStore(store);
    res.json({ item: report });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`IliganRoute server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
