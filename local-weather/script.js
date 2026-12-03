'use strict';

/*
 * Local Weather
 *
 * 1. Ask the browser for the visitor's position (HTML5 Geolocation).
 * 2. Fetch the current conditions there from the freeCodeCamp Weather API,
 *    a pass-through to OpenWeatherMap that answers in metric units.
 * 3. Show the reading with an icon and a sky that match the weather, plus a
 *    button that switches between Celsius and Fahrenheit.
 */

const API_BASE = 'https://weather-proxy.freecodecamp.rocks/api';
const SAMPLE_CITIES = ['New York', 'London', 'Tokyo', 'Chicago', 'Los Angeles'];
const UNIT_STORAGE_KEY = 'local-weather-unit';
const HOT_CELSIUS = 30; // a clear day at or above this gets the desert sky

const ui = {
  place: document.getElementById('place'),
  observed: document.getElementById('observed'),
  locate: document.getElementById('locate'),
  status: document.getElementById('status'),
  spinner: document.getElementById('spinner'),
  statusText: document.getElementById('status-text'),
  problemActions: document.getElementById('problem-actions'),
  retry: document.getElementById('retry'),
  cities: document.getElementById('cities'),
  report: document.getElementById('report'),
  icon: document.getElementById('icon'),
  temp: document.getElementById('temp'),
  tempUnit: document.getElementById('temp-unit'),
  summary: document.getElementById('summary'),
  unitToggle: document.getElementById('unit-toggle'),
  feels: document.getElementById('feels'),
  range: document.getElementById('range'),
  humidity: document.getElementById('humidity'),
  wind: document.getElementById('wind'),
  notice: document.getElementById('notice'),
  particles: document.getElementById('particles')
};

const state = {
  unit: loadSavedUnit(), // 'C' or 'F'
  report: null,          // the last successful API response
  requested: null        // { lat, lon } we asked about, or null for a sample city
};

let latestRequest = 0;

/* ---------- Icons (inline SVG, 64 x 64) ---------- */

const CLOUD_PATH = 'M47 31h-3.15A20 20 0 1 0 24.5 56H47a12.5 12.5 0 0 0 0-25z';
const MOON_PATH = 'M54.5 34A22.5 22.5 0 1 1 30 9.5 17.5 17.5 0 0 0 54.5 34z';
const RAISED_CLOUD = 'translate(6.4 -4.8) scale(0.8)'; // leaves room below for rain or snow
const SIDE_CLOUD = 'translate(12 6) scale(0.8)';        // sits in front of a small sun or moon

function sunShape(cx, cy, radius) {
  let rays = '';
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI / 4) * i;
    const point = (distance) =>
      `${(cx + Math.cos(angle) * distance).toFixed(1)} ${(cy + Math.sin(angle) * distance).toFixed(1)}`;
    rays += `M${point(radius + 5)}L${point(radius + 11)}`;
  }
  return `<g class="i-sun"><circle cx="${cx}" cy="${cy}" r="${radius}"/><path class="i-sun__rays" d="${rays}"/></g>`;
}

function cloudShape(className, transform) {
  return `<path class="${className}" transform="${transform}" d="${CLOUD_PATH}"/>`;
}

function snowflakes(centers) {
  return centers
    .map(([x, y]) => `M${x} ${y - 4}V${y + 4}M${x - 3.5} ${y - 2}L${x + 3.5} ${y + 2}M${x - 3.5} ${y + 2}L${x + 3.5} ${y - 2}`)
    .join('');
}

const ICONS = {
  sun: sunShape(32, 32, 11),
  moon: `<path class="i-moon" d="${MOON_PATH}"/>`,
  'partly-day': sunShape(23, 22, 8) + cloudShape('i-cloud', SIDE_CLOUD),
  'partly-night': `<path class="i-moon" transform="translate(1 1) scale(0.55)" d="${MOON_PATH}"/>` +
    cloudShape('i-cloud', SIDE_CLOUD),
  cloud: cloudShape('i-cloud i-cloud--grey', 'translate(17 -2) scale(0.65)') +
    cloudShape('i-cloud', 'translate(5 8) scale(0.8)'),
  drizzle: cloudShape('i-cloud i-cloud--grey', RAISED_CLOUD) +
    '<g class="i-dots"><circle cx="22" cy="48" r="2.2"/><circle cx="32" cy="55" r="2.2"/><circle cx="42" cy="48" r="2.2"/></g>',
  rain: cloudShape('i-cloud i-cloud--grey', RAISED_CLOUD) +
    '<path class="i-drops" d="M23 46l-3 9M33 46l-3 9M43 46l-3 9"/>',
  storm: cloudShape('i-cloud i-cloud--dark', RAISED_CLOUD) +
    '<path class="i-bolt" d="M35 38l-9 13h7l-4 11 12-15h-7l5-9z"/>',
  snow: cloudShape('i-cloud', RAISED_CLOUD) +
    `<path class="i-flakes" d="${snowflakes([[21, 49], [32, 56], [43, 49]])}"/>`,
  fog: cloudShape('i-cloud i-cloud--grey', RAISED_CLOUD) +
    '<path class="i-fog" d="M12 47h40M18 55h28"/>'
};

function iconMarkup(name) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;
}

/* ---------- Reading the API response ---------- */

function isUsableReport(report) {
  return Boolean(
    report &&
    Array.isArray(report.weather) &&
    report.weather.length > 0 &&
    report.main &&
    typeof report.main.temp === 'number'
  );
}

// OpenWeatherMap icon codes end in "d" (day) or "n" (night); the proxy turns
// them into image URLs such as ".../weather-icons/04d.png".
function isDaytime(report) {
  const icon = report.weather[0].icon;
  const match = typeof icon === 'string' && icon.match(/(\d\d)([dn])(?:\.\w+)?(?:\?.*)?$/);
  if (match) return match[2] === 'd';

  const { dt, sys } = report;
  if (dt && sys && sys.sunrise && sys.sunset) return dt >= sys.sunrise && dt < sys.sunset;

  const hour = new Date().getHours();
  return hour >= 6 && hour < 18;
}

// Turns an OpenWeatherMap condition code into an icon name and a sky ("scene").
// Codes: https://openweathermap.org/weather-conditions
function describeSky(conditionId, daytime, celsius) {
  const sunnyScene = daytime ? (celsius >= HOT_CELSIUS ? 'hot' : 'clear-day') : 'clear-night';
  const cloudyScene = daytime ? 'cloudy-day' : 'cloudy-night';

  if (conditionId >= 200 && conditionId < 300) return { icon: 'storm', scene: 'storm' };
  if (conditionId >= 300 && conditionId < 400) return { icon: 'drizzle', scene: 'rain' };
  if (conditionId === 511 || (conditionId >= 600 && conditionId < 700)) return { icon: 'snow', scene: 'snow' };
  if (conditionId >= 500 && conditionId < 600) return { icon: 'rain', scene: 'rain' };
  if (conditionId === 771 || conditionId === 781) return { icon: 'storm', scene: 'storm' };
  if (conditionId >= 700 && conditionId < 800) return { icon: 'fog', scene: 'fog' };
  if (conditionId === 800) return { icon: daytime ? 'sun' : 'moon', scene: sunnyScene };
  if (conditionId === 801 || conditionId === 802) {
    return { icon: daytime ? 'partly-day' : 'partly-night', scene: conditionId === 801 ? sunnyScene : cloudyScene };
  }
  return { icon: 'cloud', scene: cloudyScene };
}

/* ---------- Formatting ---------- */

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

function placeName(report) {
  const code = report.sys && report.sys.country;
  let country = code;
  if (code && regionNames) {
    try {
      country = regionNames.of(code);
    } catch {
      // keep the two-letter code
    }
  }
  return [report.name, country].filter(Boolean).join(', ') || 'Your location';
}

function observedText(unixSeconds) {
  if (!unixSeconds) return '';
  const when = new Date(unixSeconds * 1000);
  const hoursAgo = (Date.now() - when.getTime()) / 3600000;
  const format = hoursAgo > 12 ? { dateStyle: 'medium', timeStyle: 'short' } : { timeStyle: 'short' };
  return `Observed ${when.toLocaleString([], format)}`;
}

const toFahrenheit = (celsius) => (celsius * 9) / 5 + 32;

function temperatureValue(celsius) {
  return Math.round(state.unit === 'F' ? toFahrenheit(celsius) : celsius);
}

function formatTemp(celsius) {
  return typeof celsius === 'number' ? `${temperatureValue(celsius)}°` : '–';
}

function compassPoint(degrees) {
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(degrees / 45) % 8];
}

// The API reports wind speed in metres per second.
function formatWind(wind) {
  if (!wind || typeof wind.speed !== 'number') return '–';
  const speed = state.unit === 'F'
    ? `${Math.round(wind.speed * 2.23694)} mph`
    : `${Math.round(wind.speed * 3.6)} km/h`;
  return typeof wind.deg === 'number' ? `${speed} ${compassPoint(wind.deg)}` : speed;
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

function isFarFrom(coord, requested) {
  if (!coord || typeof coord.lat !== 'number' || typeof coord.lon !== 'number') return false;
  return Math.abs(coord.lat - requested.lat) > 1 || Math.abs(coord.lon - requested.lon) > 1;
}

/* ---------- Rendering ---------- */

function showLoading(message) {
  ui.status.hidden = false;
  ui.status.classList.remove('status--problem');
  ui.spinner.hidden = false;
  ui.statusText.textContent = message;
  ui.problemActions.hidden = true;
  ui.report.hidden = true;
  ui.locate.hidden = true;
}

function showProblem(message) {
  document.body.dataset.scene = 'problem';
  ui.particles.replaceChildren();
  ui.place.textContent = 'Weather unavailable';
  ui.observed.textContent = '';
  ui.status.hidden = false;
  ui.status.classList.add('status--problem');
  ui.spinner.hidden = true;
  ui.statusText.textContent = message;
  ui.problemActions.hidden = false;
  ui.report.hidden = true;
  ui.locate.hidden = true;
}

const PARTICLE_COUNTS = { drizzle: 40, rain: 80, storm: 100, snow: 60 };

function makeParticle(kind) {
  const particle = document.createElement('i');
  particle.className = kind;
  particle.style.left = `${(Math.random() * 104 - 2).toFixed(2)}%`;
  if (kind === 'flake') {
    particle.style.setProperty('--size', `${(3 + Math.random() * 4).toFixed(1)}px`);
    particle.style.animationDuration = `${(7 + Math.random() * 7).toFixed(2)}s`;
  } else {
    particle.style.animationDuration = `${(0.55 + Math.random() * 0.45).toFixed(2)}s`;
  }
  // A negative delay starts each particle part-way through its fall.
  particle.style.animationDelay = `${(-Math.random() * 14).toFixed(2)}s`;
  return particle;
}

function paintScene(look) {
  document.body.dataset.scene = look.scene;
  const count = PARTICLE_COUNTS[look.icon] || 0;
  const kind = look.icon === 'snow' ? 'flake' : 'drop';
  const particles = [];
  for (let i = 0; i < count; i += 1) particles.push(makeParticle(kind));
  ui.particles.replaceChildren(...particles);
}

function renderTemperatures() {
  const { main, wind } = state.report;
  const isFahrenheit = state.unit === 'F';

  ui.temp.textContent = temperatureValue(main.temp);
  ui.tempUnit.textContent = isFahrenheit ? '°F' : '°C';
  ui.feels.textContent = formatTemp(main.feels_like);
  ui.range.textContent = typeof main.temp_max === 'number' && typeof main.temp_min === 'number'
    ? `${formatTemp(main.temp_max)} / ${formatTemp(main.temp_min)}`
    : '–';
  ui.humidity.textContent = typeof main.humidity === 'number' ? `${main.humidity}%` : '–';
  ui.wind.textContent = formatWind(wind);

  ui.unitToggle.dataset.unit = state.unit;
  ui.unitToggle.setAttribute(
    'aria-label',
    isFahrenheit ? 'Showing Fahrenheit. Switch to Celsius' : 'Showing Celsius. Switch to Fahrenheit'
  );
}

function renderNotice() {
  const { report, requested } = state;
  let message = '';
  if (!requested) {
    message = 'This is sample data stored by the freeCodeCamp Weather API, not a live reading.';
  } else if (isFarFrom(report.coord, requested)) {
    message = `The weather service seems busy and sent back sample data for ${report.name || 'another place'} ` +
      'instead of your location. Please try again in a minute.';
  }
  ui.notice.textContent = message;
  ui.notice.hidden = !message;
}

function renderReport() {
  const { report } = state;
  const condition = report.weather[0];
  const look = describeSky(condition.id, isDaytime(report), report.main.temp);

  ui.place.textContent = placeName(report);
  ui.observed.textContent = observedText(report.dt);
  ui.icon.innerHTML = iconMarkup(look.icon);
  ui.summary.textContent = capitalize(condition.description || condition.main);
  paintScene(look);
  renderTemperatures();
  renderNotice();

  ui.status.hidden = true;
  ui.report.hidden = false;
  ui.locate.hidden = Boolean(state.requested); // offer the real location after a sample city
}

/* ---------- Data loading ---------- */

async function loadWeather(path, requested) {
  const requestId = ++latestRequest;
  ui.place.textContent = requested ? 'Your location' : 'Loading…';
  ui.observed.textContent = '';
  showLoading(requested ? 'Checking the sky above you…' : 'Loading sample weather…');

  let report;
  try {
    const response = await fetch(`${API_BASE}/${path}`);
    report = await response.json();
    if (!response.ok || report.error) throw new Error(report.error || `HTTP ${response.status}`);
    if (!isUsableReport(report)) throw new Error('Unexpected response format');
  } catch (error) {
    if (requestId !== latestRequest) return; // a newer request already replaced this one
    console.error('Weather request failed:', error);
    showProblem('The weather service didn’t answer properly. Please try again in a moment.');
    return;
  }

  if (requestId !== latestRequest) return;
  state.report = report;
  state.requested = requested;
  renderReport();
}

function geolocationMessage(error) {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Location access is blocked. Allow it in your browser’s site settings, then try again.';
    case error.POSITION_UNAVAILABLE:
      return 'Your location couldn’t be determined right now.';
    case error.TIMEOUT:
      return 'Finding your location took too long.';
    default:
      return 'Something went wrong while finding your location.';
  }
}

function locateUser() {
  latestRequest += 1; // ignore any request still in flight
  ui.place.textContent = 'Finding your location…';
  ui.observed.textContent = '';

  if (!('geolocation' in navigator)) {
    showProblem('This browser can’t share its location, so local weather isn’t available here.');
    return;
  }

  showLoading('Asking your browser for your location…');
  navigator.geolocation.getCurrentPosition(
    (position) => {
      // Two decimals (about 1 km) is plenty for weather and keeps the request less precise.
      const lat = Number(position.coords.latitude.toFixed(2));
      const lon = Number(position.coords.longitude.toFixed(2));
      loadWeather(`current?lat=${lat}&lon=${lon}`, { lat, lon });
    },
    (error) => showProblem(geolocationMessage(error)),
    { timeout: 15000, maximumAge: 10 * 60 * 1000 }
  );
}

/* ---------- Unit preference ---------- */

function loadSavedUnit() {
  try {
    return localStorage.getItem(UNIT_STORAGE_KEY) === 'F' ? 'F' : 'C';
  } catch {
    return 'C';
  }
}

function saveUnit(unit) {
  try {
    localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // Storage can be disabled; the toggle still works for this visit.
  }
}

/* ---------- Start-up ---------- */

for (const city of SAMPLE_CITIES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chip';
  button.textContent = city;
  button.addEventListener('click', () => loadWeather(`city/${encodeURIComponent(city.toLowerCase())}`, null));
  ui.cities.append(button);
}

ui.unitToggle.addEventListener('click', () => {
  state.unit = state.unit === 'C' ? 'F' : 'C';
  saveUnit(state.unit);
  if (state.report) renderTemperatures();
});

ui.retry.addEventListener('click', locateUser);
ui.locate.addEventListener('click', locateUser);

locateUser();
