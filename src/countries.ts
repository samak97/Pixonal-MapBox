// Country definitions for view switching functionality

/** Enum of available countries for view switching */
export enum Country {
  // North America
  UNITED_STATES = 'UNITED_STATES',
  CANADA = 'CANADA',
  MEXICO = 'MEXICO',

  // Europe
  GERMANY = 'GERMANY',
  FRANCE = 'FRANCE',
  UNITED_KINGDOM = 'UNITED_KINGDOM',
  ITALY = 'ITALY',
  SPAIN = 'SPAIN',
  NETHERLANDS = 'NETHERLANDS',
  SWITZERLAND = 'SWITZERLAND',
  AUSTRIA = 'AUSTRIA',
  BELGIUM = 'BELGIUM',
  SWEDEN = 'SWEDEN',
  NORWAY = 'NORWAY',
  DENMARK = 'DENMARK',
  POLAND = 'POLAND',
  CZECH_REPUBLIC = 'CZECH_REPUBLIC',
  PORTUGAL = 'PORTUGAL',
  GREECE = 'GREECE',

  // Asia
  CHINA = 'CHINA',
  JAPAN = 'JAPAN',
  SOUTH_KOREA = 'SOUTH_KOREA',
  INDIA = 'INDIA',
  THAILAND = 'THAILAND',
  SINGAPORE = 'SINGAPORE',
  MALAYSIA = 'MALAYSIA',
  INDONESIA = 'INDONESIA',
  PHILIPPINES = 'PHILIPPINES',
  VIETNAM = 'VIETNAM',

  // Middle East
  SAUDI_ARABIA = 'SAUDI_ARABIA',
  UAE = 'UAE',
  QATAR = 'QATAR',
  KUWAIT = 'KUWAIT',
  BAHRAIN = 'BAHRAIN',
  OMAN = 'OMAN',
  ISRAEL = 'ISRAEL',
  TURKEY = 'TURKEY',
  IRAN = 'IRAN',

  // Africa
  SOUTH_AFRICA = 'SOUTH_AFRICA',
  EGYPT = 'EGYPT',
  MOROCCO = 'MOROCCO',
  NIGERIA = 'NIGERIA',
  KENYA = 'KENYA',

  // Oceania
  AUSTRALIA = 'AUSTRALIA',
  NEW_ZEALAND = 'NEW_ZEALAND',

  // South America
  BRAZIL = 'BRAZIL',
  ARGENTINA = 'ARGENTINA',
  CHILE = 'CHILE',
  COLOMBIA = 'COLOMBIA',
  PERU = 'PERU',
}

/** Country view configuration interface */
export interface CountryViewConfig {
  name: string;
  center: { lng: number; lat: number };
  zoom: number;
  pitch?: number;
  bearing?: number;
  bounds?: [[number, number], [number, number]]; // Optional bounds for better framing
  iso_3166_1_alpha_3: string; // ISO 3166-1 alpha-3 country code for mapbox
}

/** Country view configurations mapping */
export const COUNTRY_VIEWS: Record<Country, CountryViewConfig> = {
  // North America
  [Country.UNITED_STATES]: {
    name: 'United States',
    center: { lng: -95.7129, lat: 37.0902 },
    zoom: 3.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-125, 25],
      [-66, 49],
    ],
    iso_3166_1_alpha_3: 'USA',
  },
  [Country.CANADA]: {
    name: 'Canada',
    center: { lng: -106.3468, lat: 56.1304 },
    zoom: 3,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-141, 42],
      [-52, 84],
    ],
    iso_3166_1_alpha_3: 'CAN',
  },
  [Country.MEXICO]: {
    name: 'Mexico',
    center: { lng: -102.5528, lat: 23.6345 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-118, 14],
      [-86, 33],
    ],
    iso_3166_1_alpha_3: 'MEX',
  },

  // Europe
  [Country.GERMANY]: {
    name: 'Germany',
    center: { lng: 10.4515, lat: 51.1657 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [5.9, 47.3],
      [15.0, 55.1],
    ],
    iso_3166_1_alpha_3: 'DEU',
  },
  [Country.FRANCE]: {
    name: 'France',
    center: { lng: 2.2137, lat: 46.2276 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-5.1, 41.3],
      [9.6, 51.1],
    ],
    iso_3166_1_alpha_3: 'FRA',
  },
  [Country.UNITED_KINGDOM]: {
    name: 'United Kingdom',
    center: { lng: -3.436, lat: 55.3781 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-10.8, 49.9],
      [1.8, 60.9],
    ],
    iso_3166_1_alpha_3: 'GBR',
  },
  [Country.ITALY]: {
    name: 'Italy',
    center: { lng: 12.5674, lat: 41.8719 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [6.6, 35.5],
      [18.5, 47.1],
    ],
    iso_3166_1_alpha_3: 'ITA',
  },
  [Country.SPAIN]: {
    name: 'Spain',
    center: { lng: -3.7492, lat: 40.4637 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-9.3, 35.9],
      [4.3, 43.8],
    ],
    iso_3166_1_alpha_3: 'ESP',
  },
  [Country.NETHERLANDS]: {
    name: 'Netherlands',
    center: { lng: 5.2913, lat: 52.1326 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'NLD',
  },
  [Country.SWITZERLAND]: {
    name: 'Switzerland',
    center: { lng: 8.2275, lat: 46.8182 },
    zoom: 7.5,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'CHE',
  },
  [Country.AUSTRIA]: {
    name: 'Austria',
    center: { lng: 14.5501, lat: 47.5162 },
    zoom: 7,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'AUT',
  },
  [Country.BELGIUM]: {
    name: 'Belgium',
    center: { lng: 4.4699, lat: 50.5039 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'BEL',
  },
  [Country.SWEDEN]: {
    name: 'Sweden',
    center: { lng: 18.6435, lat: 60.1282 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'SWE',
  },
  [Country.NORWAY]: {
    name: 'Norway',
    center: { lng: 9.5018, lat: 60.472 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'NOR',
  },
  [Country.DENMARK]: {
    name: 'Denmark',
    center: { lng: 9.5018, lat: 56.2639 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'DNK',
  },
  [Country.POLAND]: {
    name: 'Poland',
    center: { lng: 19.1343, lat: 51.9194 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'POL',
  },
  [Country.CZECH_REPUBLIC]: {
    name: 'Czech Republic',
    center: { lng: 15.473, lat: 49.8175 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'CZE',
  },
  [Country.PORTUGAL]: {
    name: 'Portugal',
    center: { lng: -8.2245, lat: 39.3999 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PRT',
  },
  [Country.GREECE]: {
    name: 'Greece',
    center: { lng: 21.8243, lat: 39.0742 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'GRC',
  },

  // Asia
  [Country.CHINA]: {
    name: 'China',
    center: { lng: 104.1954, lat: 35.8617 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [73, 18],
      [135, 54],
    ],
    iso_3166_1_alpha_3: 'CHN',
  },
  [Country.JAPAN]: {
    name: 'Japan',
    center: { lng: 138.2529, lat: 36.2048 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    bounds: [
      [129, 31],
      [146, 46],
    ],
    iso_3166_1_alpha_3: 'JPN',
  },
  [Country.SOUTH_KOREA]: {
    name: 'South Korea',
    center: { lng: 127.7669, lat: 35.9078 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KOR',
  },
  [Country.INDIA]: {
    name: 'India',
    center: { lng: 78.9629, lat: 20.5937 },
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [68, 6],
      [97, 38],
    ],
    iso_3166_1_alpha_3: 'IND',
  },
  [Country.THAILAND]: {
    name: 'Thailand',
    center: { lng: 100.9925, lat: 15.87 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'THA',
  },
  [Country.SINGAPORE]: {
    name: 'Singapore',
    center: { lng: 103.8198, lat: 1.3521 },
    zoom: 11,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'SGP',
  },
  [Country.MALAYSIA]: {
    name: 'Malaysia',
    center: { lng: 101.9758, lat: 4.2105 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'MYS',
  },
  [Country.INDONESIA]: {
    name: 'Indonesia',
    center: { lng: 113.9213, lat: -0.7893 },
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'IDN',
  },
  [Country.PHILIPPINES]: {
    name: 'Philippines',
    center: { lng: 121.774, lat: 12.8797 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PHL',
  },
  [Country.VIETNAM]: {
    name: 'Vietnam',
    center: { lng: 108.2772, lat: 14.0583 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'VNM',
  },

  // Middle East
  [Country.SAUDI_ARABIA]: {
    name: 'Saudi Arabia',
    center: { lng: 45.0792, lat: 23.8859 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [34, 16],
      [56, 33],
    ],
    iso_3166_1_alpha_3: 'SAU',
  },
  [Country.UAE]: {
    name: 'United Arab Emirates',
    center: { lng: 53.8478, lat: 23.4241 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'ARE',
  },
  [Country.QATAR]: {
    name: 'Qatar',
    center: { lng: 51.1839, lat: 25.3548 },
    zoom: 9,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'QAT',
  },
  [Country.KUWAIT]: {
    name: 'Kuwait',
    center: { lng: 47.4818, lat: 29.3117 },
    zoom: 8,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KWT',
  },
  [Country.BAHRAIN]: {
    name: 'Bahrain',
    center: { lng: 50.6344, lat: 25.9304 },
    zoom: 10,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'BHR',
  },
  [Country.OMAN]: {
    name: 'Oman',
    center: { lng: 55.9754, lat: 21.4735 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'OMN',
  },
  [Country.ISRAEL]: {
    name: 'Israel',
    center: { lng: 34.8516, lat: 32.4279 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'ISR',
  },
  [Country.TURKEY]: {
    name: 'Turkey',
    center: { lng: 35.2433, lat: 38.9637 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'TUR',
  },
  [Country.IRAN]: {
    name: 'Iran',
    center: { lng: 53.688, lat: 32.4279 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'IRN',
  },

  // Africa
  [Country.SOUTH_AFRICA]: {
    name: 'South Africa',
    center: { lng: 22.9375, lat: -30.5595 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'ZAF',
  },
  [Country.EGYPT]: {
    name: 'Egypt',
    center: { lng: 30.8025, lat: 26.8206 },
    zoom: 6,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'EGY',
  },
  [Country.MOROCCO]: {
    name: 'Morocco',
    center: { lng: -7.0926, lat: 31.7917 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'MAR',
  },
  [Country.NIGERIA]: {
    name: 'Nigeria',
    center: { lng: 8.6753, lat: 9.082 },
    zoom: 6,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'NGA',
  },
  [Country.KENYA]: {
    name: 'Kenya',
    center: { lng: 37.9062, lat: -0.0236 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KEN',
  },

  // Oceania
  [Country.AUSTRALIA]: {
    name: 'Australia',
    center: { lng: 133.7751, lat: -25.2744 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [113, -44],
      [154, -10],
    ],
    iso_3166_1_alpha_3: 'AUS',
  },
  [Country.NEW_ZEALAND]: {
    name: 'New Zealand',
    center: { lng: 174.886, lat: -40.9006 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'NZL',
  },

  // South America
  [Country.BRAZIL]: {
    name: 'Brazil',
    center: { lng: -51.9253, lat: -14.235 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-74, -34],
      [-28, 6],
    ],
    iso_3166_1_alpha_3: 'BRA',
  },
  [Country.ARGENTINA]: {
    name: 'Argentina',
    center: { lng: -63.6167, lat: -38.4161 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'ARG',
  },
  [Country.CHILE]: {
    name: 'Chile',
    center: { lng: -71.543, lat: -35.6751 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'CHL',
  },
  [Country.COLOMBIA]: {
    name: 'Colombia',
    center: { lng: -74.2973, lat: 4.5709 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'COL',
  },
  [Country.PERU]: {
    name: 'Peru',
    center: { lng: -75.0152, lat: -9.19 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PER',
  },
};

/** Country view configurations mapping by name for direct name-based access */
export const COUNTRY_VIEWS_BY_NAME: Record<string, CountryViewConfig> = {
  // North America
  'United States': {
    name: 'United States',
    center: { lng: -95.7129, lat: 37.0902 },
    zoom: 3.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-125, 25],
      [-66, 49],
    ],
    iso_3166_1_alpha_3: 'USA',
  },
  Canada: {
    name: 'Canada',
    center: { lng: -106.3468, lat: 56.1304 },
    zoom: 3,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-141, 42],
      [-52, 84],
    ],
    iso_3166_1_alpha_3: 'CAN',
  },
  Mexico: {
    name: 'Mexico',
    center: { lng: -102.5528, lat: 23.6345 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-118, 14],
      [-86, 33],
    ],
    iso_3166_1_alpha_3: 'MEX',
  },

  // Europe
  Germany: {
    name: 'Germany',
    center: { lng: 10.4515, lat: 51.1657 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [5.9, 47.3],
      [15.0, 55.1],
    ],
    iso_3166_1_alpha_3: 'DEU',
  },
  France: {
    name: 'France',
    center: { lng: 2.2137, lat: 46.2276 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-5.1, 41.3],
      [9.6, 51.1],
    ],
    iso_3166_1_alpha_3: 'FRA',
  },
  'United Kingdom': {
    name: 'United Kingdom',
    center: { lng: -3.436, lat: 55.3781 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-10.8, 49.9],
      [1.8, 60.9],
    ],
    iso_3166_1_alpha_3: 'GBR',
  },
  Italy: {
    name: 'Italy',
    center: { lng: 12.5674, lat: 41.8719 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [6.6, 35.5],
      [18.5, 47.1],
    ],
    iso_3166_1_alpha_3: 'ITA',
  },
  Spain: {
    name: 'Spain',
    center: { lng: -3.7492, lat: 40.4637 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    bounds: [
      [-9.3, 35.9],
      [4.3, 43.8],
    ],
    iso_3166_1_alpha_3: 'ESP',
  },
  Netherlands: {
    name: 'Netherlands',
    center: { lng: 5.2913, lat: 52.1326 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'NLD',
  },
  Switzerland: {
    name: 'Switzerland',
    center: { lng: 8.2275, lat: 46.8182 },
    zoom: 7.5,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'CHE',
  },
  Austria: {
    name: 'Austria',
    center: { lng: 14.5501, lat: 47.5162 },
    zoom: 7,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'AUT',
  },
  Belgium: {
    name: 'Belgium',
    center: { lng: 4.4699, lat: 50.5039 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'BEL',
  },
  Sweden: {
    name: 'Sweden',
    center: { lng: 18.6435, lat: 60.1282 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'SWE',
  },
  Norway: {
    name: 'Norway',
    center: { lng: 9.5018, lat: 60.472 },
    zoom: 5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'NOR',
  },
  Denmark: {
    name: 'Denmark',
    center: { lng: 9.5018, lat: 56.2639 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'DNK',
  },
  Poland: {
    name: 'Poland',
    center: { lng: 19.1343, lat: 51.9194 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'POL',
  },
  'Czech Republic': {
    name: 'Czech Republic',
    center: { lng: 15.473, lat: 49.8175 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'CZE',
  },
  Portugal: {
    name: 'Portugal',
    center: { lng: -8.2245, lat: 39.3999 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PRT',
  },
  Greece: {
    name: 'Greece',
    center: { lng: 21.8243, lat: 39.0742 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'GRC',
  },

  // Asia
  China: {
    name: 'China',
    center: { lng: 104.1954, lat: 35.8617 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [73, 18],
      [135, 54],
    ],
    iso_3166_1_alpha_3: 'CHN',
  },
  Japan: {
    name: 'Japan',
    center: { lng: 138.2529, lat: 36.2048 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    bounds: [
      [129, 31],
      [146, 46],
    ],
    iso_3166_1_alpha_3: 'JPN',
  },
  'South Korea': {
    name: 'South Korea',
    center: { lng: 127.7669, lat: 35.9078 },
    zoom: 7,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KOR',
  },
  India: {
    name: 'India',
    center: { lng: 78.9629, lat: 20.5937 },
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [68, 6],
      [97, 38],
    ],
    iso_3166_1_alpha_3: 'IND',
  },
  Thailand: {
    name: 'Thailand',
    center: { lng: 100.9925, lat: 15.87 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'THA',
  },
  Singapore: {
    name: 'Singapore',
    center: { lng: 103.8198, lat: 1.3521 },
    zoom: 11,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'SGP',
  },
  Malaysia: {
    name: 'Malaysia',
    center: { lng: 101.9758, lat: 4.2105 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'MYS',
  },
  Indonesia: {
    name: 'Indonesia',
    center: { lng: 113.9213, lat: -0.7893 },
    zoom: 4.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'IDN',
  },
  Philippines: {
    name: 'Philippines',
    center: { lng: 121.774, lat: 12.8797 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PHL',
  },
  Vietnam: {
    name: 'Vietnam',
    center: { lng: 108.2772, lat: 14.0583 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'VNM',
  },

  // Middle East
  'Saudi Arabia': {
    name: 'Saudi Arabia',
    center: { lng: 45.0792, lat: 23.8859 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    bounds: [
      [34, 16],
      [56, 33],
    ],
    iso_3166_1_alpha_3: 'SAU',
  },
  'United Arab Emirates': {
    name: 'United Arab Emirates',
    center: { lng: 53.8478, lat: 23.4241 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'ARE',
  },
  Qatar: {
    name: 'Qatar',
    center: { lng: 51.1839, lat: 25.3548 },
    zoom: 9,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'QAT',
  },
  Kuwait: {
    name: 'Kuwait',
    center: { lng: 47.4818, lat: 29.3117 },
    zoom: 8,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KWT',
  },
  Bahrain: {
    name: 'Bahrain',
    center: { lng: 50.6344, lat: 25.9304 },
    zoom: 10,
    pitch: 60,
    bearing: 0,
    iso_3166_1_alpha_3: 'BHR',
  },
  Oman: {
    name: 'Oman',
    center: { lng: 55.9754, lat: 21.4735 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'OMN',
  },
  Israel: {
    name: 'Israel',
    center: { lng: 34.8516, lat: 32.4279 },
    zoom: 7.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'ISR',
  },
  Turkey: {
    name: 'Turkey',
    center: { lng: 35.2433, lat: 38.9637 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'TUR',
  },
  Iran: {
    name: 'Iran',
    center: { lng: 53.688, lat: 32.4279 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'IRN',
  },

  // Africa
  'South Africa': {
    name: 'South Africa',
    center: { lng: 22.9375, lat: -30.5595 },
    zoom: 5.5,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'ZAF',
  },
  Egypt: {
    name: 'Egypt',
    center: { lng: 30.8025, lat: 26.8206 },
    zoom: 6,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'EGY',
  },
  Morocco: {
    name: 'Morocco',
    center: { lng: -7.0926, lat: 31.7917 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'MAR',
  },
  Nigeria: {
    name: 'Nigeria',
    center: { lng: 8.6753, lat: 9.082 },
    zoom: 6,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'NGA',
  },
  Kenya: {
    name: 'Kenya',
    center: { lng: 37.9062, lat: -0.0236 },
    zoom: 6.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'KEN',
  },

  // Oceania
  Australia: {
    name: 'Australia',
    center: { lng: 133.7751, lat: -25.2744 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [113, -44],
      [154, -10],
    ],
    iso_3166_1_alpha_3: 'AUS',
  },
  'New Zealand': {
    name: 'New Zealand',
    center: { lng: 174.886, lat: -40.9006 },
    zoom: 6,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'NZL',
  },

  // South America
  Brazil: {
    name: 'Brazil',
    center: { lng: -51.9253, lat: -14.235 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    bounds: [
      [-74, -34],
      [-28, 6],
    ],
    iso_3166_1_alpha_3: 'BRA',
  },
  Argentina: {
    name: 'Argentina',
    center: { lng: -63.6167, lat: -38.4161 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'ARG',
  },
  Chile: {
    name: 'Chile',
    center: { lng: -71.543, lat: -35.6751 },
    zoom: 4,
    pitch: 0,
    bearing: 0,
    iso_3166_1_alpha_3: 'CHL',
  },
  Colombia: {
    name: 'Colombia',
    center: { lng: -74.2973, lat: 4.5709 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'COL',
  },
  Peru: {
    name: 'Peru',
    center: { lng: -75.0152, lat: -9.19 },
    zoom: 5.5,
    pitch: 45,
    bearing: 0,
    iso_3166_1_alpha_3: 'PER',
  },
};

/** Helper function to get country view configuration */
export function getCountryView(country: Country): CountryViewConfig {
  return COUNTRY_VIEWS[country];
}

/** Helper function to get all available countries */
export function getAllCountries(): Country[] {
  return Object.values(Country);
}

/** Helper function to get country by name (case-insensitive) */
export function getCountryByName(name: string): Country | undefined {
  const normalizedName = name.toUpperCase().replace(/\s+/g, '_');
  return Object.values(Country).find((country) => country === normalizedName);
}

/** Helper function to get country view configuration by name */
export function getCountryViewByName(
  countryName: string
): CountryViewConfig | undefined {
  return COUNTRY_VIEWS_BY_NAME[countryName];
}
