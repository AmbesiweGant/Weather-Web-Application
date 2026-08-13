// Weather app powered by the free, key-less Open-Meteo API:
// - Geocoding:  https://open-meteo.com/en/docs/geocoding-api  (turns a city name into lat/lon)
// - Forecast:   https://open-meteo.com/en/docs/               (current + daily weather)

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

// WMO Weather interpretation codes -> human description + emoji icon.
// https://open-meteo.com/en/docs (see "WMO Weather interpretation codes (WW)")
const WEATHER_CODES = {
  0: { description: "clear sky", icon: "☀️" },
  1: { description: "mainly clear", icon: "🌤️" },
  2: { description: "partly cloudy", icon: "⛅" },
  3: { description: "overcast", icon: "☁️" },
  45: { description: "fog", icon: "🌫️" },
  48: { description: "depositing rime fog", icon: "🌫️" },
  51: { description: "light drizzle", icon: "🌦️" },
  53: { description: "moderate drizzle", icon: "🌦️" },
  55: { description: "dense drizzle", icon: "🌧️" },
  56: { description: "light freezing drizzle", icon: "🌧️" },
  57: { description: "dense freezing drizzle", icon: "🌧️" },
  61: { description: "slight rain", icon: "🌦️" },
  63: { description: "moderate rain", icon: "🌧️" },
  65: { description: "heavy rain", icon: "🌧️" },
  66: { description: "light freezing rain", icon: "🌧️" },
  67: { description: "heavy freezing rain", icon: "🌧️" },
  71: { description: "slight snow fall", icon: "🌨️" },
  73: { description: "moderate snow fall", icon: "🌨️" },
  75: { description: "heavy snow fall", icon: "❄️" },
  77: { description: "snow grains", icon: "❄️" },
  80: { description: "slight rain showers", icon: "🌦️" },
  81: { description: "moderate rain showers", icon: "🌧️" },
  82: { description: "violent rain showers", icon: "⛈️" },
  85: { description: "slight snow showers", icon: "🌨️" },
  86: { description: "heavy snow showers", icon: "❄️" },
  95: { description: "thunderstorm", icon: "⛈️" },
  96: { description: "thunderstorm with slight hail", icon: "⛈️" },
  99: { description: "thunderstorm with heavy hail", icon: "⛈️" },
};

const days = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const searchForm = document.querySelector("#search-form");
const searchInputElement = document.querySelector("#search-input");
const locationButton = document.querySelector("#location-button");
const mainElement = document.querySelector("#weather-app-main");
const loadingElement = document.querySelector("#loading-message");
const errorElement = document.querySelector("#error-message");

function getWeatherInfo(code) {
  return WEATHER_CODES[code] || { description: "unknown", icon: "🌡️" };
}

function formatDate(date) {
  let minutes = date.getMinutes();
  let hours = date.getHours();
  let day = date.getDay();

  if (minutes < 10) {
    minutes = `0${minutes}`;
  }

  if (hours < 10) {
    hours = `0${hours}`;
  }

  let formattedDay = days[day];
  return `${formattedDay} ${hours}:${minutes}`;
}

function showLoading() {
  errorElement.textContent = "";
  loadingElement.classList.remove("hidden");
  mainElement.classList.add("hidden");
}

function showError(message) {
  loadingElement.classList.add("hidden");
  mainElement.classList.add("hidden");
  errorElement.textContent = message;
}

function displayForecast(dailyData) {
  const forecastElement = document.querySelector("#forecast");
  forecastElement.innerHTML = "";

  // Skip index 0 (today, already shown as "current") and show the next 5 days.
  for (let index = 1; index < dailyData.time.length && index <= 5; index++) {
    const date = new Date(`${dailyData.time[index]}T00:00:00`);
    const weatherCode = dailyData.weather_code[index];
    const weatherInfo = getWeatherInfo(weatherCode);
    const maxTemp = Math.round(dailyData.temperature_2m_max[index]);
    const minTemp = Math.round(dailyData.temperature_2m_min[index]);

    forecastElement.innerHTML += `
      <li class="forecast-day">
        <div class="forecast-day-label">${days[date.getDay()].slice(0, 3)}</div>
        <div class="forecast-day-icon" title="${weatherInfo.description}">${weatherInfo.icon}</div>
        <div class="forecast-day-temperatures">
          <span class="max">${maxTemp}°</span> <span class="min">${minTemp}°</span>
        </div>
      </li>
    `;
  }
}

function displayWeather(cityLabel, weatherResponse) {
  const current = weatherResponse.data.current;
  const daily = weatherResponse.data.daily;
  const weatherInfo = getWeatherInfo(current.weather_code);

  document.querySelector("#current-city").innerHTML = cityLabel;
  document.querySelector("#current-temperature").innerHTML = Math.round(
    current.temperature_2m
  );
  document.querySelector("#current-humidity").innerHTML = `${Math.round(
    current.relative_humidity_2m
  )}%`;
  document.querySelector("#current-wind").innerHTML = `${Math.round(
    current.wind_speed_10m
  )} km/h`;
  document.querySelector("#current-description").innerHTML =
    weatherInfo.description;
  document.querySelector("#current-icon").innerHTML = weatherInfo.icon;
  document.querySelector("#current-date").innerHTML = formatDate(new Date());

  if (daily && daily.time) {
    displayForecast(daily);
  }

  loadingElement.classList.add("hidden");
  mainElement.classList.remove("hidden");
}

function getWeatherForCoordinates(latitude, longitude, cityLabel) {
  const forecastParams = new URLSearchParams({
    latitude,
    longitude,
    current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "auto",
  });

  return axios
    .get(`${FORECAST_URL}?${forecastParams.toString()}`)
    .then((response) => {
      displayWeather(cityLabel, response);
    })
    .catch(() => {
      showError(
        "Sorry, we couldn't load the weather for that location. Please try again."
      );
    });
}

function searchCity(city) {
  showLoading();

  const geoParams = new URLSearchParams({
    name: city,
    count: 1,
    language: "en",
    format: "json",
  });

  axios
    .get(`${GEOCODING_URL}?${geoParams.toString()}`)
    .then((response) => {
      const results = response.data.results;

      if (!results || results.length === 0) {
        showError(`We couldn't find "${city}". Please check the spelling and try again.`);
        return;
      }

      const place = results[0];
      const cityLabel = place.admin1
        ? `${place.name}, ${place.country}`
        : place.name;

      return getWeatherForCoordinates(
        place.latitude,
        place.longitude,
        cityLabel
      );
    })
    .catch(() => {
      showError("Something went wrong while searching for that city. Please try again.");
    });
}

function reverseGeocode(latitude, longitude) {
  const geoParams = new URLSearchParams({
    latitude,
    longitude,
    count: 1,
    language: "en",
    format: "json",
  });

  // Open-Meteo's geocoding API doesn't support reverse lookup, so we simply
  // label the location with its coordinates while still fetching real data.
  return getWeatherForCoordinates(
    latitude,
    longitude,
    `My location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`
  );
}

function useMyLocation() {
  if (!navigator.geolocation) {
    showError("Geolocation isn't supported by your browser.");
    return;
  }

  showLoading();

  navigator.geolocation.getCurrentPosition(
    (position) => {
      reverseGeocode(position.coords.latitude, position.coords.longitude);
    },
    () => {
      showError("We couldn't access your location. Please search for a city instead.");
    }
  );
}

function search(event) {
  event.preventDefault();
  const city = searchInputElement.value.trim();

  if (city) {
    searchCity(city);
  }
}

searchForm.addEventListener("submit", search);
locationButton.addEventListener("click", useMyLocation);

// Load a sensible default city on first visit.
searchCity("Cape Town");
