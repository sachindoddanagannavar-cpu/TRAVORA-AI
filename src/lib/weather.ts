import type { WeatherResult } from '../types/travel.ts';

const WMO_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Light snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

function labelForCode(code: number): string {
  return WMO_LABELS[code] ?? 'Variable conditions';
}

function buildTravelGuidance(
  tempC: number,
  maxRainProb: number,
  currentCode: number
): { guidance: string; alternatives: string[] } {
  if (currentCode >= 95 || maxRainProb >= 70) {
    return {
      guidance:
        'High precipitation probability in the forecast window. Keep outdoor hikes and scenic viewpoints flexible, and slot covered cultural or culinary stops during peak rain hours.',
      alternatives: [
        'Explore local heritage museums, galleries, or craft workshops.',
        'Book a regional cooking class or slow café crawl in the city center.',
        'Shift transit legs between neighborhoods into midday indoor stops.',
      ],
    };
  }
  if (currentCode >= 71 && currentCode <= 86) {
    return {
      guidance:
        'Snowfall conditions expected. Check highway/pass closures before mountain transfers, carry waterproof boots with traction, and build extra buffer time into intercity routes.',
      alternatives: [
        'Visit warm indoor monasteries, hot springs, or local craft markets.',
        'Plan shorter low-elevation walks near your accommodation.',
        'Confirm heater availability and backup transit with local hosts.',
      ],
    };
  }
  if (tempC >= 33) {
    return {
      guidance:
        'Warm daytime heat expected. Schedule outdoor landmarks before 10:00 and after 16:30, keep electrolytes handy, and plan air-conditioned museum or lunch breaks midday.',
      alternatives: [
        'Visit shaded botanical pavilions, historical libraries, or indoor bazaars.',
        'Shift walking tours into sunset or evening lantern hours.',
      ],
    };
  }
  if (tempC <= 8) {
    return {
      guidance:
        'Chilly temperatures ahead. Pack layered thermal outerwear, windproof shells, and expect crisp early-morning starts around scenic overlooks.',
      alternatives: [
        'Pair outdoor viewpoints with midday tea houses or indoor heritage sites.',
        'Target late-morning departures once morning mist lifts.',
      ],
    };
  }
  return {
    guidance:
      'Comfortable travel conditions forecast with manageable rainfall risk. Ideal for outdoor sightseeing, walking tours, and scenic day excursions.',
    alternatives: [
      'Keep a café or local gallery bookmarked near each stop in case of brief showers.',
    ],
  };
}

export async function fetchVerifiedWeather(locationQuery: string): Promise<WeatherResult> {
  const cleanQuery = locationQuery.trim();
  if (!cleanQuery) {
    throw new Error('Location query is required.');
  }

  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    cleanQuery
  )}&count=1&language=en&format=json`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error(`Weather geocoding service returned HTTP ${geoRes.status}.`);
  }
  const geoData = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      country?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
    }>;
  };

  const place = geoData.results?.[0];
  if (!place) {
    throw new Error(`No coordinates found for "${cleanQuery}". Try a city name like "Manali" or "Kyoto".`);
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=7`;

  const forecastRes = await fetch(forecastUrl);
  if (!forecastRes.ok) {
    throw new Error(`Weather forecast service returned HTTP ${forecastRes.status}.`);
  }

  const forecast = (await forecastRes.json()) as {
    timezone?: string;
    current?: {
      temperature_2m: number;
      apparent_temperature: number;
      relative_humidity_2m: number;
      wind_speed_10m: number;
      weather_code: number;
      is_day: number;
    };
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_probability_max: number[];
    };
  };

  if (!forecast.current || !forecast.daily) {
    throw new Error('Weather provider returned incomplete forecast data.');
  }

  const daily = forecast.daily.time.map((date, idx) => ({
    date,
    tempMaxC: Math.round(forecast.daily!.temperature_2m_max[idx] ?? 0),
    tempMinC: Math.round(forecast.daily!.temperature_2m_min[idx] ?? 0),
    precipitationProbPct: Math.round(forecast.daily!.precipitation_probability_max[idx] ?? 0),
    weatherCode: forecast.daily!.weather_code[idx] ?? 0,
    conditionLabel: labelForCode(forecast.daily!.weather_code[idx] ?? 0),
  }));

  const maxRainProb = daily.slice(0, 3).reduce((acc, d) => Math.max(acc, d.precipitationProbPct), 0);
  const { guidance, alternatives } = buildTravelGuidance(
    forecast.current.temperature_2m,
    maxRainProb,
    forecast.current.weather_code
  );

  return {
    locationName: place.name,
    country: place.country,
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: forecast.timezone ?? place.timezone ?? 'UTC',
    current: {
      temperatureC: Math.round(forecast.current.temperature_2m * 10) / 10,
      apparentTemperatureC: Math.round(forecast.current.apparent_temperature * 10) / 10,
      humidityPct: Math.round(forecast.current.relative_humidity_2m),
      windKmh: Math.round(forecast.current.wind_speed_10m),
      weatherCode: forecast.current.weather_code,
      conditionLabel: labelForCode(forecast.current.weather_code),
      isDay: forecast.current.is_day === 1,
    },
    daily,
    travelGuidance: guidance,
    indoorAlternatives: alternatives,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo live forecast API',
  };
}
