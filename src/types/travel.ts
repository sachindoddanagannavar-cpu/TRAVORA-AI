export type AppView =
  | 'landing'
  | 'dashboard'
  | 'chat'
  | 'planner'
  | 'destinations'
  | 'budget'
  | 'weather-routes'
  | 'saved-trips'
  | 'documents'
  | 'profile';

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

export interface ChatSessionDTO {
  id: number;
  title: string;
  destinationContext: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageDTO {
  id: number;
  sessionId: number;
  role: 'user' | 'assistant';
  content: string;
  sources: CitationSource[];
  attachments: ChatAttachmentMeta[];
  agentTrace: AgentTraceEntry[];
  createdAt: string;
}

export interface ProfileDTO {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  photoUrl: string | null;
  homeCity: string | null;
  preferredCurrency: string;
  preferredLanguage: string;
}

export interface PreferencesDTO {
  travelStyle: string;
  budgetTier: string;
  accommodationPref: string;
  transportPref: string;
  dietaryPref: string;
  accessibilityNeeds: string;
  interests: string[];
}

export interface MemoryDTO {
  id: number;
  category: string;
  content: string;
  approved: boolean;
  source: string;
  updatedAt: string;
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

export interface TripDTO {
  id: number;
  title: string;
  origin: string;
  destination: string;
  startDate: string | null;
  endDate: string | null;
  durationDays: number;
  travelers: number;
  totalBudget: string;
  currency: string;
  transportMode: string;
  accommodationType: string;
  interests: string[];
  dietaryPref: string;
  accessibilityNotes: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  latestItinerary?: {
    id: number;
    summary: string;
    daysJson: ItineraryDayPlan[];
    budgetBreakdownJson: BudgetBreakdown;
    transportOptionsJson: Array<{
      mode: string;
      providerNote: string;
      estimatedCost: string;
      duration: string;
      bookingSearchUrl: string;
    }>;
    accommodationOptionsJson: Array<{
      category: string;
      area: string;
      priceRangePerNight: string;
      highlights: string;
      bookingSearchUrl: string;
    }>;
    packingTipsJson: string[];
    sourcesJson: CitationSource[];
    version: number;
    createdAt: string;
  } | null;
}

export interface ExpenseDTO {
  id: number;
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

export interface DestinationCard {
  slug: string;
  name: string;
  country: string;
  region: string;
  category: 'Mountains' | 'Cultural' | 'Beaches' | 'Historical' | 'Adventure' | 'Hidden Gems' | 'Family' | 'Budget';
  summary: string;
  highlights: string[];
  bestSeason: string;
  approxBudgetPerPerson: string;
  nearbyPlaces: string[];
  travelTips: string[];
  imageUrl?: string;
}

export interface WeatherResult {
  locationName: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone: string;
  current: {
    temperatureC: number;
    apparentTemperatureC: number;
    humidityPct: number;
    windKmh: number;
    weatherCode: number;
    conditionLabel: string;
    isDay: boolean;
  };
  daily: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    precipitationProbPct: number;
    weatherCode: number;
    conditionLabel: string;
  }>;
  travelGuidance: string;
  indoorAlternatives: string[];
  fetchedAt: string;
  source: string;
}

export interface UploadedDocumentDTO {
  id: number;
  tripId: number | null;
  fileName: string;
  mimeType: string;
  summary: string;
  extractedDataJson: Record<string, unknown>;
  createdAt: string;
}
