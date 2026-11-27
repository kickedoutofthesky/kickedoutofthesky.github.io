/**
 * Country Code to Name Mapping
 * Maps ISO 3166-1 alpha-2 codes to country names.
 * Used by frontend to display country names in dropdowns.
 * Backend uses the same codes to validate shipping destinations.
 *
 * This list is derived from Printful's supported shipping countries,
 * excluding unshippable regions: Bouvet Island (BV), French Southern Territories (TF), South Georgia (GS), and sanctioned countries (BY, CU, IR, KP, RU, SY, VE).
 * Ukraine (UA) is included; restricted regions there are handled at checkout.
 * Total: 190 countries
 */

export const COUNTRY_NAMES = {
  AL: "Albania",
  AD: "Andorra",
  AO: "Angola",
  AI: "Anguilla",
  AG: "Antigua and Barbuda",
  AR: "Argentina",
  AW: "Aruba",
  AU: "Australia",
  AT: "Austria",
  AZ: "Azerbaijan",
  BS: "Bahamas",
  BD: "Bangladesh",
  BB: "Barbados",
  BE: "Belgium",
  BZ: "Belize",
  BJ: "Benin",
  BM: "Bermuda",
  BO: "Bolivia",
  BA: "Bosnia and Herzegovina",
  BW: "Botswana",
  BR: "Brazil",
  IO: "British Indian Ocean Territory",
  VG: "British Virgin Islands",
  BG: "Bulgaria",
  BF: "Burkina Faso",
  BI: "Burundi",
  KH: "Cambodia",
  CM: "Cameroon",
  CA: "Canada",
  CV: "Cape Verde",
  KY: "Cayman Islands",
  CF: "Central African Republic",
  CL: "Chile",
  CN: "China",
  CO: "Colombia",
  KM: "Comoros",
  CD: "Congo (DRC)",
  CG: "Congo (Republic)",
  CK: "Cook Islands",
  CR: "Costa Rica",
  HR: "Croatia",
  CW: "Curaçao",
  CY: "Cyprus",
  CZ: "Czech Republic",
  CI: "Côte d'Ivoire",
  DK: "Denmark",
  DM: "Dominica",
  DO: "Dominican Republic",
  SV: "El Salvador",
  GQ: "Equatorial Guinea",
  EE: "Estonia",
  SZ: "Eswatini",
  ET: "Ethiopia",
  FK: "Falkland Islands",
  FO: "Faroe Islands",
  FJ: "Fiji",
  FI: "Finland",
  FR: "France",
  GF: "French Guiana",
  PF: "French Polynesia",
  GA: "Gabon",
  GM: "Gambia",
  GE: "Georgia",
  DE: "Germany",
  GH: "Ghana",
  GI: "Gibraltar",
  GR: "Greece",
  GL: "Greenland",
  GD: "Grenada",
  GP: "Guadeloupe",
  GU: "Guam",
  GT: "Guatemala",
  GG: "Guernsey",
  GN: "Guinea",
  GW: "Guinea-Bissau",
  GY: "Guyana",
  HT: "Haiti",
  HN: "Honduras",
  HK: "Hong Kong",
  HU: "Hungary",
  IS: "Iceland",
  IN: "India",
  ID: "Indonesia",
  IE: "Ireland",
  IM: "Isle of Man",
  IT: "Italy",
  JM: "Jamaica",
  JP: "Japan",
  JE: "Jersey",
  KZ: "Kazakhstan",
  KE: "Kenya",
  KI: "Kiribati",
  KG: "Kyrgyzstan",
  LV: "Latvia",
  LS: "Lesotho",
  LR: "Liberia",
  LI: "Liechtenstein",
  LT: "Lithuania",
  LU: "Luxembourg",
  MO: "Macau",
  MW: "Malawi",
  MY: "Malaysia",
  MV: "Maldives",
  ML: "Mali",
  MT: "Malta",
  MQ: "Martinique",
  MR: "Mauritania",
  MU: "Mauritius",
  YT: "Mayotte",
  MX: "Mexico",
  MD: "Moldova",
  MC: "Monaco",
  ME: "Montenegro",
  MS: "Montserrat",
  MA: "Morocco",
  MZ: "Mozambique",
  MM: "Myanmar",
  NA: "Namibia",
  NR: "Nauru",
  NP: "Nepal",
  NL: "Netherlands",
  NC: "New Caledonia",
  NZ: "New Zealand",
  NI: "Nicaragua",
  NE: "Niger",
  NG: "Nigeria",
  NU: "Niue",
  MK: "North Macedonia",
  NO: "Norway",
  PA: "Panama",
  PG: "Papua New Guinea",
  PY: "Paraguay",
  PE: "Peru",
  PH: "Philippines",
  PN: "Pitcairn Islands",
  PL: "Poland",
  PT: "Portugal",
  PR: "Puerto Rico",
  RO: "Romania",
  RW: "Rwanda",
  RE: "Réunion",
  SH: "Saint Helena",
  KN: "Saint Kitts and Nevis",
  LC: "Saint Lucia",
  MF: "Saint Martin",
  PM: "Saint Pierre and Miquelon",
  VC: "Saint Vincent and the Grenadines",
  SM: "San Marino",
  SN: "Senegal",
  RS: "Serbia",
  SL: "Sierra Leone",
  SG: "Singapore",
  SX: "Sint Maarten",
  SK: "Slovakia",
  SI: "Slovenia",
  SB: "Solomon Islands",
  SO: "Somalia",
  ZA: "South Africa",
  KR: "South Korea",
  ES: "Spain",
  LK: "Sri Lanka",
  SR: "Suriname",
  SJ: "Svalbard and Jan Mayen",
  SE: "Sweden",
  CH: "Switzerland",
  ST: "São Tomé and Príncipe",
  TW: "Taiwan",
  TJ: "Tajikistan",
  TH: "Thailand",
  TG: "Togo",
  TK: "Tokelau",
  TO: "Tonga",
  TT: "Trinidad and Tobago",
  TN: "Tunisia",
  TR: "Turkey",
  TC: "Turks and Caicos Islands",
  TV: "Tuvalu",
  UG: "Uganda",
  UA: "Ukraine",
  GB: "United Kingdom",
  US: "United States",
  UY: "Uruguay",
  UZ: "Uzbekistan",
  VU: "Vanuatu",
  VA: "Vatican City",
  VN: "Vietnam",
  WF: "Wallis and Futuna",
  EH: "Western Sahara",
  ZM: "Zambia",
  ZW: "Zimbabwe",
};

/**
 * Get display name for a country code.
 * @param {string} code - ISO 3166-1 alpha-2 code
 * @returns {string} Country name or code if not found
 */
export function getCountryName(code) {
  return COUNTRY_NAMES[code] || code;
}

/**
 * Sort country codes with priority countries at top.
 * Priority: US, CA, GB, AU, DE, PT (pinned in this order)
 * Rest sorted alphabetically by name.
 * @param {string[]} codes - Array of ISO country codes
 * @param {(code: string) => string} [nameOf] - Name shown for a code (defaults to getCountryName)
 * @returns {string[]} Sorted codes
 */
export function sortCountries(codes, nameOf = getCountryName) {
  const PRIORITY = ["US", "CA", "GB", "AU", "DE", "PT"];

  const rest = codes.filter(code => !PRIORITY.includes(code));

  // Sort rest by country name
  rest.sort((a, b) => {
    const nameA = nameOf(a);
    const nameB = nameOf(b);
    return nameA.localeCompare(nameB);
  });

  // Restore priority order for first set
  const priorityOrdered = PRIORITY.filter(code => codes.includes(code));

  return [...priorityOrdered, ...rest];
}

/**
 * Build dropdown options with sorted countries.
 * @param {string[]} codes - Array of ISO country codes
 * @returns {Array} Array of { code, name } objects
 */
export function getCountryOptions(codes) {
  const sorted = sortCountries(codes);
  return sorted.map(code => ({
    code,
    name: getCountryName(code),
  }));
}
