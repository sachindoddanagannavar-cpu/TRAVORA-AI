import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    displayName: text('display_name'),
    photoUrl: text('photo_url'),
    homeCity: text('home_city').default('Bengaluru'),
    preferredCurrency: text('preferred_currency').default('INR').notNull(),
    preferredLanguage: text('preferred_language').default('English').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('profiles_uid_idx').on(table.uid)]
);

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  travelStyle: text('travel_style').default('Balanced Explorer').notNull(),
  budgetTier: text('budget_tier').default('Mid-range').notNull(),
  accommodationPref: text('accommodation_pref').default('Boutique Hotels & Homestays').notNull(),
  transportPref: text('transport_pref').default('Flights & Trains').notNull(),
  dietaryPref: text('dietary_pref').default('No Restrictions').notNull(),
  accessibilityNeeds: text('accessibility_needs').default('').notNull(),
  interests: jsonb('interests').$type<string[]>().default([]).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userMemories = pgTable(
  'user_memories',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    content: text('content').notNull(),
    approved: boolean('approved').default(true).notNull(),
    source: text('source').default('manual').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_memories_user_idx').on(table.userId)]
);

export const chatSessions = pgTable(
  'chat_sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').default('New Journey').notNull(),
    destinationContext: text('destination_context'),
    lastInteractionId: text('last_interaction_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('chat_sessions_user_idx').on(table.userId)]
);

export interface CitationSource {
  title?: string;
  url: string;
  kind: 'web' | 'maps';
  reviewSnippet?: string;
}

export interface AgentTraceEntry {
  agent: string;
  status: 'completed' | 'fallback' | 'skipped';
  note: string;
}

export interface ChatAttachmentMeta {
  fileName: string;
  mimeType: string;
  kind: 'image' | 'document';
}

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => chatSessions.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // 'user' | 'assistant'
    content: text('content').notNull(),
    sources: jsonb('sources').$type<CitationSource[]>().default([]).notNull(),
    attachments: jsonb('attachments').$type<ChatAttachmentMeta[]>().default([]).notNull(),
    agentTrace: jsonb('agent_trace').$type<AgentTraceEntry[]>().default([]).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('chat_messages_session_idx').on(table.sessionId)]
);

export const trips = pgTable(
  'trips',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    origin: text('origin').notNull(),
    destination: text('destination').notNull(),
    startDate: text('start_date'),
    endDate: text('end_date'),
    durationDays: integer('duration_days').default(5).notNull(),
    travelers: integer('travelers').default(2).notNull(),
    totalBudget: numeric('total_budget', { precision: 12, scale: 2 }).default('25000').notNull(),
    currency: text('currency').default('INR').notNull(),
    transportMode: text('transport_mode').default('Mixed').notNull(),
    accommodationType: text('accommodation_type').default('Boutique Hotel').notNull(),
    interests: jsonb('interests').$type<string[]>().default([]).notNull(),
    dietaryPref: text('dietary_pref').default('No Restrictions').notNull(),
    accessibilityNotes: text('accessibility_notes').default('').notNull(),
    status: text('status').default('planned').notNull(), // 'planned' | 'active' | 'completed'
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('trips_user_idx').on(table.userId)]
);

export interface ItineraryDayPlan {
  day: number;
  title: string;
  theme: string;
  weatherNote?: string;
  morning: ItinerarySlot;
  afternoon: ItinerarySlot;
  evening: ItinerarySlot;
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
  };
  estimatedDayCost: number;
}

export interface ItinerarySlot {
  activity: string;
  location: string;
  durationHours: number;
  transportTip: string;
  estimatedCost: number;
  alternative: string;
  isVerifiedPrice: boolean;
}

export interface BudgetBreakdown {
  currency: string;
  totalEstimated: number;
  perPerson: number;
  categories: Array<{
    category: string;
    estimated: number;
    note: string;
    isVerified: boolean;
  }>;
  savingAlternatives: string[];
  disclaimer: string;
}

export const itineraries = pgTable(
  'itineraries',
  {
    id: serial('id').primaryKey(),
    tripId: integer('trip_id')
      .references(() => trips.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    summary: text('summary').notNull(),
    daysJson: jsonb('days_json').$type<ItineraryDayPlan[]>().default([]).notNull(),
    budgetBreakdownJson: jsonb('budget_breakdown_json').$type<BudgetBreakdown>().notNull(),
    transportOptionsJson: jsonb('transport_options_json')
      .$type<Array<{ mode: string; providerNote: string; estimatedCost: string; duration: string; bookingSearchUrl: string }>>()
      .default([])
      .notNull(),
    accommodationOptionsJson: jsonb('accommodation_options_json')
      .$type<Array<{ category: string; area: string; priceRangePerNight: string; highlights: string; bookingSearchUrl: string }>>()
      .default([])
      .notNull(),
    packingTipsJson: jsonb('packing_tips_json').$type<string[]>().default([]).notNull(),
    sourcesJson: jsonb('sources_json').$type<CitationSource[]>().default([]).notNull(),
    version: integer('version').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('itineraries_trip_idx').on(table.tripId)]
);

export const itineraryItems = pgTable(
  'itinerary_items',
  {
    id: serial('id').primaryKey(),
    itineraryId: integer('itinerary_id')
      .references(() => itineraries.id, { onDelete: 'cascade' })
      .notNull(),
    dayNumber: integer('day_number').notNull(),
    timeSlot: text('time_slot').notNull(), // 'morning' | 'afternoon' | 'evening'
    title: text('title').notNull(),
    location: text('location').notNull(),
    durationMinutes: integer('duration_minutes').default(120).notNull(),
    transportNote: text('transport_note').default('').notNull(),
    estimatedCost: numeric('estimated_cost', { precision: 10, scale: 2 }).default('0').notNull(),
    isVerifiedPrice: boolean('is_verified_price').default(false).notNull(),
    alternativeActivity: text('alternative_activity').default('').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('itinerary_items_itinerary_idx').on(table.itineraryId)]
);

export const tripExpenses = pgTable(
  'trip_expenses',
  {
    id: serial('id').primaryKey(),
    tripId: integer('trip_id')
      .references(() => trips.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    label: text('label').notNull(),
    estimatedAmount: numeric('estimated_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    actualAmount: numeric('actual_amount', { precision: 12, scale: 2 }).default('0').notNull(),
    isVerified: boolean('is_verified').default(false).notNull(),
    paidBy: text('paid_by').default('Self').notNull(),
    splitCount: integer('split_count').default(1).notNull(),
    expenseDate: text('expense_date').notNull(),
    notes: text('notes').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('trip_expenses_trip_idx').on(table.tripId)]
);

export const savedDestinations = pgTable(
  'saved_destinations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    country: text('country').notNull(),
    category: text('category').notNull(),
    summary: text('summary').notNull(),
    bestSeason: text('best_season').notNull(),
    estimatedBudget: text('estimated_budget').notNull(),
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_dest_user_slug_idx').on(table.userId, table.slug)]
);

export const uploadedDocuments = pgTable(
  'uploaded_documents',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    tripId: integer('trip_id').references(() => trips.id, { onDelete: 'set null' }),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    summary: text('summary').notNull(),
    extractedDataJson: jsonb('extracted_data_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('uploaded_docs_user_idx').on(table.userId)]
);

// Relations
export const profilesRelations = relations(profiles, ({ one, many }) => ({
  preferences: one(userPreferences),
  memories: many(userMemories),
  chatSessions: many(chatSessions),
  trips: many(trips),
  savedDestinations: many(savedDestinations),
  documents: many(uploadedDocuments),
}));

export const tripsRelations = relations(trips, ({ one, many }) => ({
  owner: one(profiles, { fields: [trips.userId], references: [profiles.id] }),
  itineraries: many(itineraries),
  expenses: many(tripExpenses),
}));

export const itinerariesRelations = relations(itineraries, ({ one, many }) => ({
  trip: one(trips, { fields: [itineraries.tripId], references: [trips.id] }),
  items: many(itineraryItems),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  owner: one(profiles, { fields: [chatSessions.userId], references: [profiles.id] }),
  messages: many(chatMessages),
}));
