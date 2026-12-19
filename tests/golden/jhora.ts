/**
 * jhora.ts – reads values as the owner copies them from Jagannatha Hora into tests/golden/*.json.
 *
 * Longitudes: `23 Pi 51' 12.34"` (JHora's own style), `23° Pi 51′ 12″`, or plain decimal degrees.
 * Plain "D-M-S" (as JHora prints the ayanamsa, e.g. `23-43-24.04`) is read as degrees, minutes, seconds.
 * Panchangam names: JHora's spellings and common alternatives, or a number (see docs/GOLDEN_CHARTS.md).
 */
export const TODO = 'TODO_FROM_JHORA';
const SIGNS = ['ar', 'ta', 'ge', 'cn', 'le', 'vi', 'li', 'sc', 'sg', 'cp', 'aq', 'pi'];

export function parseLongitude(v: string | number): number {
  if (typeof v === 'number') return v;
  const s = v.trim().toLowerCase();
  const signed = s.match(/^(\d+)\s*°?\s*([a-z]{2})\s*(\d+)\s*['′]?\s*([\d.]+)?/);
  if (signed && SIGNS.includes(signed[2])) {
    const [, d, sign, m, sec] = signed;
    return SIGNS.indexOf(sign) * 30 + Number(d) + Number(m) / 60 + Number(sec ?? 0) / 3600;
  }
  const dms = s.match(/^(\d+)[^\d.]+(\d+)[^\d.]+([\d.]+)/);
  if (dms) return Number(dms[1]) + Number(dms[2]) / 60 + Number(dms[3]) / 3600;
  if (/^[\d.]+$/.test(s)) return Number(s);
  throw new Error(`Cannot read longitude "${v}"`);
}

const key = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1+/g, '$1')
    .replace(/h/g, '')
    .replace(/w/g, 'v')
    .replace(/ee/g, 'i');

function lookup(table: string[][], v: string | number, what: string, base = 1): number {
  if (typeof v === 'number') return v - base;
  if (/^\d+$/.test(v.trim())) return Number(v) - base;
  const k = key(v);
  const i = table.findIndex((aliases) => aliases.some((a) => key(a) === k));
  if (i < 0) throw new Error(`Unrecognised ${what} "${v}" – use the number from docs/GOLDEN_CHARTS.md`);
  return i;
}

export const WEEKDAYS = [
  ['Sunday', 'Sun'],
  ['Monday', 'Mon'],
  ['Tuesday', 'Tue'],
  ['Wednesday', 'Wed'],
  ['Thursday', 'Thu'],
  ['Friday', 'Fri'],
  ['Saturday', 'Sat'],
];
const THITHI_NAMES = [
  ['Pratipada', 'Prathama', 'Pratipat', 'Prathamai'],
  ['Dwitiya', 'Dvitiya', 'Dwitiyai'],
  ['Tritiya', 'Thritiya', 'Tritiyai'],
  ['Chaturthi', 'Chathurthi'],
  ['Panchami'],
  ['Shashthi', 'Shashti', 'Sashti', 'Shasthi'],
  ['Saptami', 'Sapthami'],
  ['Ashtami'],
  ['Navami'],
  ['Dashami', 'Dasami'],
  ['Ekadashi', 'Ekadasi'],
  ['Dwadashi', 'Dvadasi', 'Dwadasi'],
  ['Trayodashi', 'Trayodasi', 'Thrayodasi'],
  ['Chaturdashi', 'Chaturdasi', 'Chathurdasi'],
];
export function parseThithi(v: string | number): number {
  if (typeof v === 'number' || /^\d+$/.test(String(v).trim())) return Number(v) - 1;
  const s = String(v).toLowerCase();
  if (/purn|poorn|pourn/.test(s)) return 14;
  if (/amav/.test(s)) return 29;
  const krishna = /krishna|krsna|bahula|theipirai/.test(s);
  if (!krishna && !/shukla|sukla|valarpirai/.test(s))
    throw new Error(`Thithi "${v}" needs Shukla or Krishna`);
  const name = s.replace(/shukla|sukla|krishna|krsna|bahula|paksha|valarpirai|theipirai/g, '').trim();
  return lookup(THITHI_NAMES, name, 'thithi', 0) + (krishna ? 15 : 0);
}
export const NAKSHATRAS = [
  ['Ashwini', 'Aswini', 'Asvini'],
  ['Bharani'],
  ['Krittika', 'Krithika', 'Kritika', 'Karthigai'],
  ['Rohini'],
  ['Mrigashira', 'Mrigasira', 'Mrigasiras', 'Mrigashirsha'],
  ['Ardra', 'Aardra', 'Arudra', 'Thiruvathirai'],
  ['Punarvasu', 'Punarpoosam'],
  ['Pushya', 'Pushyami', 'Poosam'],
  ['Ashlesha', 'Aslesha', 'Aasresha', 'Ayilyam'],
  ['Magha', 'Makha', 'Magam'],
  ['Purva Phalguni', 'Poorva Phalguni', 'Pubba', 'Pooram'],
  ['Uttara Phalguni', 'Uttara', 'Uthiram'],
  ['Hasta', 'Hastha', 'Hastham'],
  ['Chitra', 'Chittha', 'Chithirai'],
  ['Swati', 'Swaati', 'Svati', 'Swathi'],
  ['Vishakha', 'Visakha', 'Visakam'],
  ['Anuradha', 'Anuraadha', 'Anusham'],
  ['Jyeshtha', 'Jyeshta', 'Jyestha', 'Kettai'],
  ['Mula', 'Moola', 'Moolam'],
  ['Purva Ashadha', 'Poorvaashaadha', 'Purvashadha', 'Pooradam'],
  ['Uttara Ashadha', 'Uttaraashaadha', 'Uttarashadha', 'Uthiradam'],
  ['Shravana', 'Sravana', 'Sravanam', 'Thiruvonam'],
  ['Dhanishta', 'Dhanishtha', 'Avittam'],
  ['Shatabhisha', 'Satabhisha', 'Satabhishak', 'Sathayam'],
  ['Purva Bhadrapada', 'Poorvaabhaadra', 'Purvabhadra', 'Poorattathi'],
  ['Uttara Bhadrapada', 'Uttaraabhaadra', 'Uttarabhadra', 'Uthirattathi'],
  ['Revati', 'Revathi'],
];
export const YOGAMS = [
  ['Vishkambha'],
  ['Priti', 'Preeti'],
  ['Ayushman'],
  ['Saubhagya', 'Sowbhagya'],
  ['Shobhana', 'Sobhana'],
  ['Atiganda', 'Athiganda'],
  ['Sukarma', 'Sukarman'],
  ['Dhriti', 'Dhruti'],
  ['Shula', 'Soola', 'Sula'],
  ['Ganda'],
  ['Vriddhi', 'Vridhi'],
  ['Dhruva'],
  ['Vyaghata', 'Vyaaghaata'],
  ['Harshana'],
  ['Vajra'],
  ['Siddhi'],
  ['Vyatipata', 'Vyatipaata'],
  ['Variyan', 'Vareeyan', 'Variyana'],
  ['Parigha', 'Parigh'],
  ['Shiva', 'Siva'],
  ['Siddha'],
  ['Sadhya', 'Saadhya'],
  ['Shubha', 'Subha'],
  ['Shukla', 'Sukla'],
  ['Brahma'],
  ['Indra', 'Aindra'],
  ['Vaidhriti', 'Vaidhruti'],
];
export const KARANAMS = [
  ['Bava'],
  ['Balava', 'Baalava'],
  ['Kaulava'],
  ['Taitila', 'Taitula', 'Taitil'],
  ['Gara', 'Garaja', 'Garija'],
  ['Vanija', 'Vanij'],
  ['Vishti', 'Bhadra'],
  ['Shakuni', 'Sakuni'],
  ['Chatushpada', 'Chatushpad'],
  ['Naga', 'Nagava'],
  ['Kimstughna', 'Kintughna'],
];
export const parseWeekday = (v: string | number) => lookup(WEEKDAYS, v, 'weekday', 0);
export const parseNakshatra = (v: string | number) => lookup(NAKSHATRAS, v, 'nakshatra');
export const parseYogam = (v: string | number) => lookup(YOGAMS, v, 'yogam');
export const parseKaranam = (v: string | number) => lookup(KARANAMS, v, 'karanam');

/** "06:20:49" → seconds after midnight. */
export function parseClock(v: string): number {
  const m = v.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
  if (!m) throw new Error(`Cannot read time "${v}" – use HH:MM:SS (24-hour)`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
}
