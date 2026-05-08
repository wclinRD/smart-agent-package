---
name: openmeteo-weather-checker
description: A skill to query current and hourly weather forecasts from the OpenMeteo API for a given latitude and longitude.
license: MIT
compatibility: opencode
metadata:
  audience: general_users
  workflow: api-query
---

## What I do
This skill queries the OpenMeteo Weather Forecast API using provided coordinates (latitude, longitude) to return structured weather data. It supports fetching both **current** conditions and **hourly** forecasts for a specified time range.

Key functions include:
1.  **Fetching Data:** Calling `https://api.open-meteo.com/v1/forecast`.
2.  **Data Parsing:** Transforming the raw JSON response into easy-to-use objects, separating Current data from Hourly arrays.
3.  **Variable Selection:** Allowing specification of which variables to retrieve (e.g., temperature_2m, precipitation).

## When to use me
Use this skill when a user asks for:
*   "What is the weather like in [City Name]?" (Requires coordinates)
*   "Show me the hourly forecast for tomorrow at 10°N, 30°E."
*   "Get current temperature and wind speed near Zhubei City."

## Parameters (Required/Optional)
The skill will prompt the user for these inputs:
- **`latitude`** (Required): The latitude of the location (e.g., `24.81`). Must be a floating-point number.
- **`longitude`** (Required): The longitude of the location (e.g., `120.79`). Must be a floating-point number.
- **`hourly_variables`** (Optional): A comma-separated list of desired hourly variables (e.g., `"temperature_2m,precipitation,wind_speed_10m"`). Defaults to: `"temperature_2m,precipitation,wind_speed_10m"`.
- **`current_variables`** (Optional): A comma-separated list of desired current conditions variables (e.g., `"temperature_2m,relative_humidity_2m"`). Defaults to: `"temperature_2m,relative_humidity_2m"`

## Example Usage Call
When the user asks for weather in Zhubei City (approx 24.81 N, 120.79 E), you should call this skill with the following parameters:

`skill({ latitude: 24.81, longitude: 120.79 })`

## Example Output Structure
The skill will return a structured JSON object containing these sections:

- **`current`**: Object containing current readings (e.g., `temperature_2m`, `wind_speed_10m`).
- **`hourly`**: An array of objects, each representing an hour with its corresponding data points (e.g., `{ time: "2026-05-08T14:00", temperature: 30.5, precipitation: 0.2 }`).
- **`daily`** (Optional): An array of objects for daily aggregates (if requested).

## How to use the parameters in your logic:
When executing this skill, ensure you pass arguments that align with the OpenMeteo API structure. The returned object should map directly to the data fetched by `fetchWeatherApi(url, { latitude, longitude, ...params })`.