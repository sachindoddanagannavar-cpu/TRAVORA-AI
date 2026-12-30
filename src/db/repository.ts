import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  chatSessions,
  itineraries,
  itineraryItems,
  profiles,
  savedDestinations,
  tripExpenses,
  trips,
  uploadedDocuments,
  userMemories,
  userPreferences,
  type AgentTraceEntry,
  type BudgetBreakdown,
  type ChatAttachmentMeta,
  type CitationSource,
  type ItineraryDayPlan,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error [${context}]:`, error);
  throw new Error('Database operation failed. Please try again shortly.', { cause: error });
}

export async function upsertProfileForAuth(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoUrl?: string | null;
}) {
  try {
    const [row] = await db
      .insert(profiles)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? null,
        photoUrl: params.photoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email: params.email,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Ensure default preferences row exists
    await db
      .insert(userPreferences)
      .values({ userId: row.id })
      .onConflictDoNothing({ target: userPreferences.userId });

    return row;
  } catch (error) {
    wrapDbError('upsertProfileForAuth', error);
  }
}

export async function updateProfileAndPreferences(
  userId: number,
  profileUpdate: {
    displayName?: string | null;
    homeCity?: string | null;
    preferredCurrency?: string;
    preferredLanguage?: string;
  },
  prefsUpdate?: {
    travelStyle?: string;
    budgetTier?: string;
    accommodationPref?: string;
    transportPref?: string;
    dietaryPref?: string;
    accessibilityNeeds?: string;
    interests?: string[];
  }
) {
  try {
    const [updatedProfile] = await db
      .update(profiles)
      .set({
        ...profileUpdate,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, userId))
      .returning();

    let updatedPrefs;
    if (prefsUpdate) {
      [updatedPrefs] = await db
        .insert(userPreferences)
        .values({ userId, ...prefsUpdate, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: userPreferences.userId,
          set: { ...prefsUpdate, updatedAt: new Date() },
        })
        .returning();
    } else {
      [updatedPrefs] = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId));
    }
    return { profile: updatedProfile, preferences: updatedPrefs };
  } catch (error) {
    wrapDbError('updateProfileAndPreferences', error);
  }
}

export async function getPreferencesForUser(userId: number) {
  try {
    const [row] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));
    return row ?? null;
  } catch (error) {
    wrapDbError('getPreferencesForUser', error);
  }
}

export async function listMemories(userId: number) {
  try {
    return await db
      .select()
      .from(userMemories)
      .where(eq(userMemories.userId, userId))
      .orderBy(desc(userMemories.updatedAt));
  } catch (error) {
    wrapDbError('listMemories', error);
  }
}

export async function createMemory(
  userId: number,
  data: { category: string; content: string; approved?: boolean; source?: string }
) {
  try {
    const [row] = await db
      .insert(userMemories)
      .values({
        userId,
        category: data.category,
        content: data.content,
        approved: data.approved ?? true,
        source: data.source ?? 'manual',
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createMemory', error);
  }
}

export async function updateMemory(
  userId: number,
  memoryId: number,
  data: { category?: string; content?: string; approved?: boolean }
) {
  try {
    const [row] = await db
      .update(userMemories)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(userMemories.id, memoryId), eq(userMemories.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateMemory', error);
  }
}

export async function deleteMemory(userId: number, memoryId: number) {
  try {
    const [row] = await db
      .delete(userMemories)
      .where(and(eq(userMemories.id, memoryId), eq(userMemories.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('deleteMemory', error);
  }
}

// Chat sessions & messages
export async function listChatSessions(userId: number) {
  try {
    return await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.userId, userId))
      .orderBy(desc(chatSessions.updatedAt));
  } catch (error) {
    wrapDbError('listChatSessions', error);
  }
}

export async function createChatSession(userId: number, title: string, destinationContext?: string) {
  try {
    const [row] = await db
      .insert(chatSessions)
      .values({ userId, title, destinationContext: destinationContext ?? null })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createChatSession', error);
  }
}

export async function getChatSession(userId: number, sessionId: number) {
  try {
    const [row] = await db
      .select()
      .from(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, userId)));
    return row ?? null;
  } catch (error) {
    wrapDbError('getChatSession', error);
  }
}

export async function deleteChatSession(userId: number, sessionId: number) {
  try {
    const [row] = await db
      .delete(chatSessions)
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('deleteChatSession', error);
  }
}

export async function getMessagesForSession(userId: number, sessionId: number) {
  try {
    return await db
      .select()
      .from(chatMessages)
      .where(and(eq(chatMessages.sessionId, sessionId), eq(chatMessages.userId, userId)))
      .orderBy(chatMessages.createdAt);
  } catch (error) {
    wrapDbError('getMessagesForSession', error);
  }
}

export async function addChatMessage(params: {
  sessionId: number;
  userId: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: CitationSource[];
  attachments?: ChatAttachmentMeta[];
  agentTrace?: AgentTraceEntry[];
}) {
  try {
    const [msg] = await db
      .insert(chatMessages)
      .values({
        sessionId: params.sessionId,
        userId: params.userId,
        role: params.role,
        content: params.content,
        sources: params.sources ?? [],
        attachments: params.attachments ?? [],
        agentTrace: params.agentTrace ?? [],
      })
      .returning();
    return msg;
  } catch (error) {
    wrapDbError('addChatMessage', error);
  }
}

export async function updateSessionMeta(
  userId: number,
  sessionId: number,
  patch: { title?: string; lastInteractionId?: string | null; destinationContext?: string | null }
) {
  try {
    await db
      .update(chatSessions)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(chatSessions.id, sessionId), eq(chatSessions.userId, userId)));
  } catch (error) {
    wrapDbError('updateSessionMeta', error);
  }
}

// Trips & Itineraries
export async function listTripsWithLatestItinerary(userId: number) {
  try {
    const userTrips = await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId))
      .orderBy(desc(trips.updatedAt));

    const results = [];
    for (const t of userTrips) {
      const [latest] = await db
        .select()
        .from(itineraries)
        .where(and(eq(itineraries.tripId, t.id), eq(itineraries.userId, userId)))
        .orderBy(desc(itineraries.version))
        .limit(1);
      results.push({ ...t, latestItinerary: latest ?? null });
    }
    return results;
  } catch (error) {
    wrapDbError('listTripsWithLatestItinerary', error);
  }
}

export async function getTripById(userId: number, tripId: number) {
  try {
    const [trip] = await db
      .select()
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)));
    if (!trip) return null;
    const [latest] = await db
      .select()
      .from(itineraries)
      .where(and(eq(itineraries.tripId, trip.id), eq(itineraries.userId, userId)))
      .orderBy(desc(itineraries.version))
      .limit(1);
    return { ...trip, latestItinerary: latest ?? null };
  } catch (error) {
    wrapDbError('getTripById', error);
  }
}

export async function createTripRecord(
  userId: number,
  data: {
    title: string;
    origin: string;
    destination: string;
    startDate?: string | null;
    endDate?: string | null;
    durationDays: number;
    travelers: number;
    totalBudget: string;
    currency: string;
    transportMode: string;
    accommodationType: string;
    interests: string[];
    dietaryPref: string;
    accessibilityNotes: string;
  }
) {
  try {
    const [row] = await db
      .insert(trips)
      .values({ userId, ...data })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createTripRecord', error);
  }
}

export async function saveGeneratedItinerary(params: {
  userId: number;
  tripId: number;
  summary: string;
  days: ItineraryDayPlan[];
  budgetBreakdown: BudgetBreakdown;
  transportOptions: Array<{
    mode: string;
    providerNote: string;
    estimatedCost: string;
    duration: string;
    bookingSearchUrl: string;
  }>;
  accommodationOptions: Array<{
    category: string;
    area: string;
    priceRangePerNight: string;
    highlights: string;
    bookingSearchUrl: string;
  }>;
  packingTips: string[];
  sources: CitationSource[];
}) {
  try {
    const existing = await db
      .select({ version: itineraries.version })
      .from(itineraries)
      .where(and(eq(itineraries.tripId, params.tripId), eq(itineraries.userId, params.userId)))
      .orderBy(desc(itineraries.version))
      .limit(1);

    const nextVersion = (existing[0]?.version ?? 0) + 1;

    const [created] = await db
      .insert(itineraries)
      .values({
        tripId: params.tripId,
        userId: params.userId,
        summary: params.summary,
        daysJson: params.days,
        budgetBreakdownJson: params.budgetBreakdown,
        transportOptionsJson: params.transportOptions,
        accommodationOptionsJson: params.accommodationOptions,
        packingTipsJson: params.packingTips,
        sourcesJson: params.sources,
        version: nextVersion,
      })
      .returning();

    // Populate normalized itinerary_items table
    const itemRows = [];
    for (const day of params.days) {
      const slots: Array<['morning' | 'afternoon' | 'evening', typeof day.morning, number]> = [
        ['morning', day.morning, 1],
        ['afternoon', day.afternoon, 2],
        ['evening', day.evening, 3],
      ];
      for (const [slotName, slotData, order] of slots) {
        if (!slotData) continue;
        itemRows.push({
          itineraryId: created.id,
          dayNumber: day.day,
          timeSlot: slotName,
          title: slotData.activity,
          location: slotData.location,
          durationMinutes: Math.max(30, Math.round((slotData.durationHours || 2) * 60)),
          transportNote: slotData.transportTip || '',
          estimatedCost: String(slotData.estimatedCost ?? 0),
          isVerifiedPrice: Boolean(slotData.isVerifiedPrice),
          alternativeActivity: slotData.alternative || '',
          sortOrder: order,
        });
      }
    }
    if (itemRows.length > 0) {
      await db.insert(itineraryItems).values(itemRows);
    }

    await db
      .update(trips)
      .set({ updatedAt: new Date() })
      .where(and(eq(trips.id, params.tripId), eq(trips.userId, params.userId)));

    return created;
  } catch (error) {
    wrapDbError('saveGeneratedItinerary', error);
  }
}

export async function deleteTrip(userId: number, tripId: number) {
  try {
    const [row] = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('deleteTrip', error);
  }
}

export async function updateTripStatus(userId: number, tripId: number, status: string) {
  try {
    const [row] = await db
      .update(trips)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateTripStatus', error);
  }
}

// Expenses
export async function listExpenses(userId: number, tripId: number) {
  try {
    return await db
      .select()
      .from(tripExpenses)
      .where(and(eq(tripExpenses.userId, userId), eq(tripExpenses.tripId, tripId)))
      .orderBy(desc(tripExpenses.createdAt));
  } catch (error) {
    wrapDbError('listExpenses', error);
  }
}

export async function addExpense(
  userId: number,
  data: {
    tripId: number;
    category: string;
    label: string;
    estimatedAmount: string;
    actualAmount: string;
    isVerified: boolean;
    paidBy: string;
    splitCount: number;
    expenseDate: string;
    notes: string;
  }
) {
  try {
    const [row] = await db
      .insert(tripExpenses)
      .values({ userId, ...data })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('addExpense', error);
  }
}

export async function deleteExpense(userId: number, expenseId: number) {
  try {
    const [row] = await db
      .delete(tripExpenses)
      .where(and(eq(tripExpenses.id, expenseId), eq(tripExpenses.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('deleteExpense', error);
  }
}

// Saved destinations
export async function listSavedDestinations(userId: number) {
  try {
    return await db
      .select()
      .from(savedDestinations)
      .where(eq(savedDestinations.userId, userId))
      .orderBy(desc(savedDestinations.createdAt));
  } catch (error) {
    wrapDbError('listSavedDestinations', error);
  }
}

export async function toggleSavedDestination(
  userId: number,
  dest: {
    slug: string;
    name: string;
    country: string;
    category: string;
    summary: string;
    bestSeason: string;
    estimatedBudget: string;
    imageUrl?: string;
  }
) {
  try {
    const existing = await db
      .select()
      .from(savedDestinations)
      .where(
        and(eq(savedDestinations.userId, userId), eq(savedDestinations.slug, dest.slug))
      );
    if (existing.length > 0) {
      await db
        .delete(savedDestinations)
        .where(eq(savedDestinations.id, existing[0].id));
      return { saved: false };
    }
    const [row] = await db
      .insert(savedDestinations)
      .values({ userId, ...dest, imageUrl: dest.imageUrl ?? null })
      .returning();
    return { saved: true, destination: row };
  } catch (error) {
    wrapDbError('toggleSavedDestination', error);
  }
}

// Documents
export async function listUploadedDocuments(userId: number) {
  try {
    return await db
      .select()
      .from(uploadedDocuments)
      .where(eq(uploadedDocuments.userId, userId))
      .orderBy(desc(uploadedDocuments.createdAt));
  } catch (error) {
    wrapDbError('listUploadedDocuments', error);
  }
}

export async function createUploadedDocument(
  userId: number,
  data: {
    tripId?: number | null;
    fileName: string;
    mimeType: string;
    summary: string;
    extractedDataJson: Record<string, unknown>;
  }
) {
  try {
    const [row] = await db
      .insert(uploadedDocuments)
      .values({
        userId,
        tripId: data.tripId ?? null,
        fileName: data.fileName,
        mimeType: data.mimeType,
        summary: data.summary,
        extractedDataJson: data.extractedDataJson,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('createUploadedDocument', error);
  }
}

export async function deleteUploadedDocument(userId: number, docId: number) {
  try {
    const [row] = await db
      .delete(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('deleteUploadedDocument', error);
  }
}
