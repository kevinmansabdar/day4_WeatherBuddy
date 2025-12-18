const form = document.getElementById("form");
const cityInput = document.getElementById("city");
const searchBtn = document.getElementById("searchBtn");

const unitBtn = document.getElementById("unitBtn");
const statusText = document.getElementById("statusText");

const errorBox = document.getElementById("error");
const resultBox = document.getElementById("result");

const placeEl = document.getElementById("place");
const timeEl = document.getElementById("time");
const badgeEl = document.getElementById("badge");

const tempEl = document.getElementById("temp");
const feelsEl = document.getElementById("feels");
const windEl = document.getElementById("wind");
const rainEl = document.getElementById("rain");

const recentEl = document.getElementById("recent");
const clearBtn = document.getElementById("clearBtn");

const RECENT_KEY = "weatherBuddyRecent";
let useF = false; // default Celsius

function setStatus(msg) {
  statusText.textContent = msg;
}

function showError(msg) {
  errorBox.hidden = false;
  errorBox.textContent = msg;
}

function clearError() {
  errorBox.hidden = true;
  errorBox.textContent = "";
}

function showResult(show) {
  resultBox.hidden = !show;
}

function cToF(c) {
  return (c * 9) / 5 + 32;
}

function fmtTemp(c) {
  const value = useF ? cToF(c) : c;
  const unit = useF ? "°F" : "°C";
  return `${value.toFixed(1)}${unit}`;
}

function weatherCodeToText(code) {
  // Simple mapping (good enough for a student project)
  const map = new Map([
    [0, "Clear sky"],
    [1, "Mostly clear"],
    [2, "Partly cloudy"],
    [3, "Overcast"],
    [45, "Fog"],
    [48, "Depositing rime fog"],
    [51, "Light drizzle"],
    [53, "Drizzle"],
    [55, "Heavy drizzle"],
    [61, "Light rain"],
    [63, "Rain"],
    [65, "Heavy rain"],
    [71, "Light snow"],
    [73, "Snow"],
    [75, "Heavy snow"],
    [80, "Rain showers"],
    [81, "Rain showers (strong)"],
    [82, "Violent showers"],
    [95, "Thunderstorm"],
    [96, "Thunderstorm + hail"],
    [99, "Thunderstorm (heavy hail)"],
  ]);
  return map.get(code) ?? `Weather code ${code}`;
}

function loadRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveRecent(arr) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(arr));
}

function addRecent(city) {
  const cleaned = city.trim();
  if (!cleaned) return;

  const arr = loadRecent();
  const next = [cleaned, ...arr.filter((x) => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 6);
  saveRecent(next);
  renderRecent();
}

function renderRecent() {
  const arr = loadRecent();
  recentEl.innerHTML = "";

  if (arr.length === 0) {
    recentEl.textContent = "No recent searches yet.";
    recentEl.classList.add("muted");
    return;
  }

  recentEl.classList.remove("muted");

  arr.forEach((city) => {
    const wrap = document.createElement("div");
    wrap.className = "chip";

    const span = document.createElement("span");
    span.textContent = city;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "Go";
    btn.addEventListener("click", () => {
      cityInput.value = city;
      fetchAndRender(city);
    });

    wrap.appendChild(span);
    wrap.appendChild(btn);
    recentEl.appendChild(wrap);
  });
}

async function geocodeCity(name) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name);
  url.searchParams.set("count", "1");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Geocoding failed. Try again.");
  const data = await res.json();

  if (!data.results || data.results.length === 0) {
    throw new Error("City not found. Try a different spelling.");
  }

  const r = data.results[0];
  return {
    name: r.name,
    admin1: r.admin1 ?? "",
    country: r.country ?? "",
    latitude: r.latitude,
    longitude: r.longitude,
  };
}

async function fetchWeather(lat, lon) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m"
  );

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error("Weather fetch failed. Try again.");
  const data = await res.json();

  if (!data.current) throw new Error("Weather data missing. Try again.");
  return data;
}

function renderWeather(place, weather) {
  const current = weather.current;

  const locParts = [place.name, place.admin1, place.country].filter(Boolean);
  placeEl.textContent = locParts.join(", ");

  timeEl.textContent = `Local time: ${current.time.replace("T", " ")}`;
  badgeEl.textContent = weatherCodeToText(current.weather_code);

  tempEl.textContent = fmtTemp(current.temperature_2m);
  feelsEl.textContent = fmtTemp(current.apparent_temperature);

  // wind is already in km/h in Open-Meteo defaults for many fields
  windEl.textContent = `${Number(current.wind_speed_10m).toFixed(1)} km/h`;

  // precipitation in mm
  rainEl.textContent = `${Number(current.precipitation).toFixed(1)} mm`;
}

function setLoading(loading) {
  searchBtn.disabled = loading;
  cityInput.disabled = loading;
  unitBtn.disabled = loading;
  clearBtn.disabled = loading;

  if (loading) {
    setStatus("Loading…");
  } else {
    setStatus("Ready.");
  }
}

async function fetchAndRender(city) {
  clearError();
  showResult(false);
  setLoading(true);

  try {
    const place = await geocodeCity(city);
    const weather = await fetchWeather(place.latitude, place.longitude);
    renderWeather(place, weather);
    showResult(true);
    addRecent(place.name);
    setStatus("Done ✅");
  } catch (err) {
    showError(err?.message || "Something went wrong.");
    setStatus("Error ❌");
  } finally {
    setLoading(false);
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (!city) return;
  fetchAndRender(city);
});

unitBtn.addEventListener("click", () => {
  useF = !useF;
  unitBtn.textContent = useF ? "°F" : "°C";
  unitBtn.setAttribute("aria-pressed", String(useF));

  // If there is a current result, re-render values using the text already on page:
  // easiest: just re-run the search with current input if result is visible
  if (!resultBox.hidden) {
    const city = cityInput.value.trim() || placeEl.textContent.split(",")[0];
    if (city) fetchAndRender(city);
  }
});

clearBtn.addEventListener("click", () => {
  localStorage.removeItem(RECENT_KEY);
  renderRecent();
});

renderRecent();
