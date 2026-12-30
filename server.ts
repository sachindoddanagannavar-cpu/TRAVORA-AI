import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addChatMessage,
  addExpense,
  createChatSession,
  createMemory,
  createTripRecord,
  createUploadedDocument,
  deleteChatSession,
  deleteExpense,
  deleteMemory,
  deleteTrip,
  deleteUploadedDocument,
  getChatSession,
  getMessagesForSession,
  getPreferencesForUser,
  getTripById,
  listChatSessions,
  listExpenses,
  listMemories,
  listSavedDestinations,
  listTripsWithLatestItinerary,
  listUploadedDocuments,
  saveGeneratedItinerary,
  toggleSavedDestination,
  updateMemory,
  updateProfileAndPreferences,
  updateSessionMeta,
  updateTripStatus,
  upsertProfileForAuth,
} from './src/db/repository.ts';
import {
  analyzeTravelDocument,
  generateStructuredItinerary,
  runTravelCoordinatorChat,
  searchGroundedPlaces,
} from './src/lib/gemini.ts';
import { fetchVerifiedWeather } from './src/lib/weather.ts';
import { CURATED_DESTINATIONS } from './src/data/destinations.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));

// Basic security headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple in-memory rate limiter for AI endpoints (per authenticated UID or IP)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimit(req: AuthRequest, res: Response, next: NextFunction): void {
  const key = req.user?.uid ?? req.ip ?? 'anon';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (bucket.count >= 25) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before trying again.' });
    return;
  }
  bucket.count += 1;
  next();
}

// Helper to resolve/sync authenticated profile
async function ensureProfile(req: AuthRequest) {
  const user = req.user!;
  return upsertProfileForAuth({
    uid: user.uid,
    email: user.email ?? `${user.uid}@unknown.local`,
    displayName: user.name ?? null,
    photoUrl: user.picture ?? null,
  });
}

function parsePositiveInt(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ---------------------------------------------------------------------------
// Public Endpoints
// ---------------------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'TRAVORA AI',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/v1/destinations', (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

  const filtered = CURATED_DESTINATIONS.filter((d) => {
    const matchesCategory = !category || category === 'All' || d.category === category;
    const matchesQuery =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.country.toLowerCase().includes(q) ||
      d.region.toLowerCase().includes(q) ||
      d.summary.toLowerCase().includes(q) ||
      d.highlights.some((h) => h.toLowerCase().includes(q));
    return matchesCategory && matchesQuery;
  });
  res.json({ destinations: filtered });
});

app.get('/api/v1/weather', async (req: Request, res: Response) => {
  const location = typeof req.query.location === 'string' ? req.query.location.trim() : '';
  if (!location || location.length > 100) {
    res.status(400).json({ error: 'Provide a valid location query parameter.' });
    return;
  }
  try {
    const data = await fetchVerifiedWeather(location);
    res.json({ weather: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to fetch weather forecast.';
    res.status(502).json({ error: message });
  }
});

// Grounded Places & Route Discovery (uses Gemini Maps Grounding — no Maps JS key needed)
app.post('/api/v1/places/discover', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  const parsed = z.object({ query: z.string().min(2).max(240) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a destination, route, or place query.' });
    return;
  }
  try {
    const result = await searchGroundedPlaces(parsed.data.query);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Place discovery failed.';
    res.status(502).json({ error: message });
  }
});

// ---------------------------------------------------------------------------
// Profile, Preferences & Personal AI Memory
// ---------------------------------------------------------------------------
app.get('/api/v1/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ensureProfile(req);
    const preferences = await getPreferencesForUser(profile.id);
    const memories = await listMemories(profile.id);
    res.json({ profile, preferences, memories });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load profile.' });
  }
});

const profileUpdateSchema = z.object({
  profile: z
    .object({
      displayName: z.string().max(120).nullable().optional(),
      homeCity: z.string().max(120).nullable().optional(),
      preferredCurrency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'JPY', 'SGD']).optional(),
      preferredLanguage: z.string().min(2).max(40).optional(),
    })
    .optional(),
  preferences: z
    .object({
      travelStyle: z.string().max(80).optional(),
      budgetTier: z.string().max(60).optional(),
      accommodationPref: z.string().max(100).optional(),
      transportPref: z.string().max(100).optional(),
      dietaryPref: z.string().max(100).optional(),
      accessibilityNeeds: z.string().max(240).optional(),
      interests: z.array(z.string().max(40)).max(20).optional(),
    })
    .optional(),
});

app.put('/api/v1/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile payload.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const updated = await updateProfileAndPreferences(
      profile.id,
      parsed.data.profile ?? {},
      parsed.data.preferences
    );
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update profile.' });
  }
});

const memoryCreateSchema = z.object({
  category: z.string().min(2).max(50),
  content: z.string().min(3).max(400),
  approved: z.boolean().optional(),
});

app.post('/api/v1/memories', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = memoryCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid memory entry.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const memory = await createMemory(profile.id, {
      category: parsed.data.category,
      content: parsed.data.content,
      approved: parsed.data.approved ?? true,
      source: 'user_approved',
    });
    res.status(201).json({ memory });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save memory.' });
  }
});

app.patch('/api/v1/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  const parsed = memoryCreateSchema.partial().safeParse(req.body);
  if (!id || !parsed.success) {
    res.status(400).json({ error: 'Invalid memory update.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const memory = await updateMemory(profile.id, id, parsed.data);
    if (!memory) {
      res.status(404).json({ error: 'Memory item not found.' });
      return;
    }
    res.json({ memory });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update memory.' });
  }
});

app.delete('/api/v1/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid memory ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const deleted = await deleteMemory(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Memory item not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete memory.' });
  }
});

// ---------------------------------------------------------------------------
// Saved Destinations
// ---------------------------------------------------------------------------
app.get('/api/v1/saved-destinations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ensureProfile(req);
    const destinations = await listSavedDestinations(profile.id);
    res.json({ destinations });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch saved destinations.' });
  }
});

const toggleDestSchema = z.object({
  slug: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  country: z.string().min(1).max(100),
  category: z.string().min(1).max(60),
  summary: z.string().max(600),
  bestSeason: z.string().max(120),
  estimatedBudget: z.string().max(120),
  imageUrl: z.string().max(500).optional(),
});

app.post('/api/v1/saved-destinations/toggle', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = toggleDestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid destination payload.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const result = await toggleSavedDestination(profile.id, parsed.data);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update saved destination.' });
  }
});

// ---------------------------------------------------------------------------
// Chat Sessions & Multi-Agent Conversational Assistant
// ---------------------------------------------------------------------------
app.get('/api/v1/chat/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ensureProfile(req);
    const sessions = await listChatSessions(profile.id);
    res.json({ sessions });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load chat sessions.' });
  }
});

app.post('/api/v1/chat/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = z
    .object({
      title: z.string().min(1).max(120).optional(),
      destinationContext: z.string().max(120).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid session payload.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const session = await createChatSession(
      profile.id,
      parsed.data.title ?? 'New Journey',
      parsed.data.destinationContext
    );
    res.status(201).json({ session });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create session.' });
  }
});

app.get('/api/v1/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
  const sessionId = parsePositiveInt(req.params.id);
  if (!sessionId) {
    res.status(400).json({ error: 'Invalid session ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const session = await getChatSession(profile.id, sessionId);
    if (!session) {
      res.status(404).json({ error: 'Chat session not found.' });
      return;
    }
    const messages = await getMessagesForSession(profile.id, sessionId);
    res.json({ session, messages });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch chat history.' });
  }
});

app.delete('/api/v1/chat/sessions/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const sessionId = parsePositiveInt(req.params.id);
  if (!sessionId) {
    res.status(400).json({ error: 'Invalid session ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const deleted = await deleteChatSession(profile.id, sessionId);
    if (!deleted) {
      res.status(404).json({ error: 'Chat session not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete session.' });
  }
});

const chatSendSchema = z.object({
  sessionId: z.number().int().positive().optional(),
  message: z.string().min(1).max(4000),
  language: z.string().max(40).optional(),
  useMapsGrounding: z.boolean().optional(),
  attachments: z
    .array(
      z.object({
        fileName: z.string().min(1).max(160),
        mimeType: z.enum([
          'image/jpeg',
          'image/png',
          'image/webp',
          'application/pdf',
          'text/plain',
        ]),
        base64Data: z.string().min(4).max(12_000_000),
        kind: z.enum(['image', 'document']),
      })
    )
    .max(2)
    .optional(),
});

app.post('/api/v1/chat', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  const parsed = chatSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid message (and supported file type).' });
    return;
  }

  try {
    const profile = await ensureProfile(req);
    let session = parsed.data.sessionId
      ? await getChatSession(profile.id, parsed.data.sessionId)
      : null;

    if (!session) {
      const autoTitle = parsed.data.message.slice(0, 48).trim() + (parsed.data.message.length > 48 ? '…' : '');
      session = await createChatSession(profile.id, autoTitle);
    }

    const historyRows = await getMessagesForSession(profile.id, session.id);
    const prefs = await getPreferencesForUser(profile.id);
    const allMemories = await listMemories(profile.id);
    const approvedMemories = allMemories
      .filter((m) => m.approved)
      .map((m) => ({ category: m.category, content: m.content }));

    const attachmentMetas = (parsed.data.attachments ?? []).map((a) => ({
      fileName: a.fileName,
      mimeType: a.mimeType,
      kind: a.kind,
    }));

    const userMsgRow = await addChatMessage({
      sessionId: session.id,
      userId: profile.id,
      role: 'user',
      content: parsed.data.message,
      attachments: attachmentMetas,
    });

    const aiResult = await runTravelCoordinatorChat({
      userMessage: parsed.data.message,
      history: historyRows.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
      preferences: prefs
        ? {
            travelStyle: prefs.travelStyle,
            budgetTier: prefs.budgetTier,
            accommodationPref: prefs.accommodationPref,
            transportPref: prefs.transportPref,
            dietaryPref: prefs.dietaryPref,
            accessibilityNeeds: prefs.accessibilityNeeds,
            interests: prefs.interests ?? [],
          }
        : null,
      memories: approvedMemories,
      language: parsed.data.language || profile.preferredLanguage,
      currency: profile.preferredCurrency,
      homeCity: profile.homeCity,
      previousInteractionId: session.lastInteractionId,
      useMapsGrounding: parsed.data.useMapsGrounding,
      attachments: parsed.data.attachments,
    });

    const assistantMsgRow = await addChatMessage({
      sessionId: session.id,
      userId: profile.id,
      role: 'assistant',
      content: aiResult.reply,
      sources: aiResult.sources,
      agentTrace: aiResult.agentTrace,
    });

    const nextTitle =
      historyRows.length === 0
        ? parsed.data.message.slice(0, 52).trim() + (parsed.data.message.length > 52 ? '…' : '')
        : session.title;

    await updateSessionMeta(profile.id, session.id, {
      title: nextTitle,
      lastInteractionId: aiResult.interactionId ?? session.lastInteractionId,
    });

    res.json({
      session: { ...session, title: nextTitle },
      userMessage: userMsgRow,
      assistantMessage: assistantMsgRow,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to process chat request.';
    res.status(502).json({ error: message });
  }
});

// Public guest preview chat (non-persisted so unauthenticated visitors can still experience Gemini AI)
app.post('/api/v1/chat/preview', aiRateLimit, async (req: Request, res: Response) => {
  const parsed = z
    .object({ message: z.string().min(2).max(1200) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid travel question.' });
    return;
  }
  try {
    const result = await runTravelCoordinatorChat({
      userMessage: parsed.data.message,
      history: [],
      language: 'English',
      currency: 'INR',
    });
    res.json({
      reply: result.reply,
      sources: result.sources,
      agentTrace: result.agentTrace,
    });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : 'Preview request failed.' });
  }
});

// ---------------------------------------------------------------------------
// Trips & Intelligent Itinerary Planner
// ---------------------------------------------------------------------------
app.get('/api/v1/trips', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ensureProfile(req);
    const tripsList = await listTripsWithLatestItinerary(profile.id);
    res.json({ trips: tripsList });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load trips.' });
  }
});

const tripPlanSchema = z.object({
  origin: z.string().min(2).max(120),
  destination: z.string().min(2).max(120),
  startDate: z.string().max(30).nullable().optional(),
  endDate: z.string().max(30).nullable().optional(),
  durationDays: z.number().int().min(1).max(14),
  travelers: z.number().int().min(1).max(20),
  totalBudget: z.number().positive().max(100_000_000),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'JPY', 'SGD']).default('INR'),
  transportMode: z.string().max(80).default('Mixed'),
  accommodationType: z.string().max(80).default('Boutique Hotel'),
  interests: z.array(z.string().max(40)).max(15).default([]),
  dietaryPref: z.string().max(80).default('No Restrictions'),
  accessibilityNotes: z.string().max(240).default(''),
});

app.post('/api/v1/trips/plan', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  const parsed = tripPlanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required trip details accurately.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const d = parsed.data;
    const generated = await generateStructuredItinerary(d);

    const trip = await createTripRecord(profile.id, {
      title: `${d.durationDays}-Day ${d.destination} Journey`,
      origin: d.origin,
      destination: d.destination,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      durationDays: d.durationDays,
      travelers: d.travelers,
      totalBudget: String(d.totalBudget),
      currency: d.currency,
      transportMode: d.transportMode,
      accommodationType: d.accommodationType,
      interests: d.interests,
      dietaryPref: d.dietaryPref,
      accessibilityNotes: d.accessibilityNotes,
    });

    const itinerary = await saveGeneratedItinerary({
      userId: profile.id,
      tripId: trip.id,
      ...generated,
    });

    // Seed estimated budget line items in trip_expenses so Budget Planner immediately works
    const today = new Date().toISOString().slice(0, 10);
    for (const cat of generated.budgetBreakdown.categories) {
      await addExpense(profile.id, {
        tripId: trip.id,
        category: cat.category,
        label: `${cat.category} (${cat.note.slice(0, 60)})`,
        estimatedAmount: String(Math.round(cat.estimated)),
        actualAmount: '0',
        isVerified: Boolean(cat.isVerified),
        paidBy: 'Self',
        splitCount: d.travelers,
        expenseDate: today,
        notes: 'Initial planner estimate — update with actual spend as you book.',
      });
    }

    res.status(201).json({
      trip: { ...trip, latestItinerary: itinerary },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to generate itinerary.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/v1/trips/:id/regenerate', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  const tripId = parsePositiveInt(req.params.id);
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const trip = await getTripById(profile.id, tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    const generated = await generateStructuredItinerary({
      origin: trip.origin,
      destination: trip.destination,
      startDate: trip.startDate,
      endDate: trip.endDate,
      durationDays: trip.durationDays,
      travelers: trip.travelers,
      totalBudget: Number(trip.totalBudget),
      currency: trip.currency,
      transportMode: trip.transportMode,
      accommodationType: trip.accommodationType,
      interests: trip.interests ?? [],
      dietaryPref: trip.dietaryPref,
      accessibilityNotes: trip.accessibilityNotes,
    });
    const itinerary = await saveGeneratedItinerary({
      userId: profile.id,
      tripId: trip.id,
      ...generated,
    });
    res.json({ trip: { ...trip, latestItinerary: itinerary } });
  } catch (error) {
    res.status(502).json({ error: error instanceof Error ? error.message : 'Regeneration failed.' });
  }
});

app.patch('/api/v1/trips/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
  const tripId = parsePositiveInt(req.params.id);
  const parsed = z.object({ status: z.enum(['planned', 'active', 'completed']) }).safeParse(req.body);
  if (!tripId || !parsed.success) {
    res.status(400).json({ error: 'Invalid status update.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const updated = await updateTripStatus(profile.id, tripId, parsed.data.status);
    if (!updated) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ trip: updated });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update trip status.' });
  }
});

app.delete('/api/v1/trips/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const tripId = parsePositiveInt(req.params.id);
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const deleted = await deleteTrip(profile.id, tripId);
    if (!deleted) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete trip.' });
  }
});

// ---------------------------------------------------------------------------
// Budget & Group Expenses
// ---------------------------------------------------------------------------
app.get('/api/v1/trips/:id/expenses', requireAuth, async (req: AuthRequest, res: Response) => {
  const tripId = parsePositiveInt(req.params.id);
  if (!tripId) {
    res.status(400).json({ error: 'Invalid trip ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const trip = await getTripById(profile.id, tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    const expenses = await listExpenses(profile.id, tripId);
    res.json({ expenses });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load expenses.' });
  }
});

const expenseCreateSchema = z.object({
  category: z.string().min(2).max(60),
  label: z.string().min(2).max(140),
  estimatedAmount: z.number().min(0).max(50_000_000),
  actualAmount: z.number().min(0).max(50_000_000),
  isVerified: z.boolean().default(false),
  paidBy: z.string().min(1).max(80).default('Self'),
  splitCount: z.number().int().min(1).max(30).default(1),
  expenseDate: z.string().min(4).max(30),
  notes: z.string().max(240).default(''),
});

app.post('/api/v1/trips/:id/expenses', requireAuth, async (req: AuthRequest, res: Response) => {
  const tripId = parsePositiveInt(req.params.id);
  const parsed = expenseCreateSchema.safeParse(req.body);
  if (!tripId || !parsed.success) {
    res.status(400).json({ error: 'Invalid expense entry.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const trip = await getTripById(profile.id, tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found.' });
      return;
    }
    const d = parsed.data;
    const expense = await addExpense(profile.id, {
      tripId,
      category: d.category,
      label: d.label,
      estimatedAmount: String(d.estimatedAmount),
      actualAmount: String(d.actualAmount),
      isVerified: d.isVerified,
      paidBy: d.paidBy,
      splitCount: d.splitCount,
      expenseDate: d.expenseDate,
      notes: d.notes,
    });
    res.status(201).json({ expense });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to save expense.' });
  }
});

app.delete('/api/v1/expenses/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid expense ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const deleted = await deleteExpense(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete expense.' });
  }
});

// ---------------------------------------------------------------------------
// Travel Document & Image Understanding
// ---------------------------------------------------------------------------
app.get('/api/v1/documents', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await ensureProfile(req);
    const documents = await listUploadedDocuments(profile.id);
    res.json({ documents });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to load documents.' });
  }
});

const docAnalyzeSchema = z.object({
  fileName: z.string().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain']),
  base64Data: z.string().min(4).max(12_000_000),
  tripId: z.number().int().positive().nullable().optional(),
});

app.post('/api/v1/documents/analyze', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  const parsed = docAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Upload a valid PDF, TXT, JPG, PNG, or WEBP file (max ~8MB).' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const analysis = await analyzeTravelDocument({
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      base64Data: parsed.data.base64Data,
    });
    const document = await createUploadedDocument(profile.id, {
      tripId: parsed.data.tripId ?? null,
      fileName: parsed.data.fileName,
      mimeType: parsed.data.mimeType,
      summary: analysis.summary,
      extractedDataJson: analysis.extractedData,
    });
    res.status(201).json({ document });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Document analysis failed.';
    res.status(502).json({ error: message });
  }
});

app.delete('/api/v1/documents/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }
  try {
    const profile = await ensureProfile(req);
    const deleted = await deleteUploadedDocument(profile.id, id);
    if (!deleted) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete document.' });
  }
});

// Unknown API routes return clean JSON 404
app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRAVORA AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
