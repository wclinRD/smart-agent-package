# Skill Name: WeatherForecastSkill

## Description
This skill provides access to the Open-Meteo API to fetch comprehensive weather forecasts. Users can query for current conditions, hourly predictions (up to 168 hours), or daily aggregated data (up to 35 days) based on geographic coordinates and desired weather variables.

## Parameters
The following parameters define the scope of the weather query:

| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `latitude` | `float` | Yes | N/A | The latitude coordinate of the location. |
| `longitude` | `float` | Yes | N/A | The longitude coordinate of the location. |
| `timeframe` | `string` | No | `"hourly"` | Defines data granularity: `"hourly"`, `"daily"`, or `"current"`. |
| `variables_to_fetch` | `array<string>` | No | `["temperature_2m", "precipitation_probability", "wind_speed_10m"]` | A list of specific weather variables to retrieve. All accepted variables are listed in the API docs, but these are the defaults. |
| `start_date` | `string` | No | `null` | Start date for the query in 'YYYY-MM-DD' format (required when timeframe is 'daily'). |
| `end_date` | `string` | No | `null` | End date for the query in 'YYYY-MM-DD' format (useful when timeframe is 'daily'). |

## Output Structure
The skill will return a JSON object conforming to the Open-Meteo API response structure, but potentially filtered or simplified. The primary keys returned will be:

*   `latitude`: float
*   `longitude`: float
*   `timeframe`: string (the selected timeframe)
*   `hourly`: Object (if requested), containing `time` (array<string>) and variable arrays.
*   `daily`: Object (if requested), containing `time` (array<string>) and variable arrays.
*   `current`: Object (if requested), containing the latest readings for each variable.
*   `error`: string (if API call fails)

**Example Return Structure:**
```json
{
  "latitude": 48.86,
  "longitude": 2.35,
  "timeframe": "hourly",
  "hourly": {
    "time": ["2026-05-08T00:00", "2026-05-08T01:00", ...],
    "temperature_2m": [14.5, 13.9, 13.2, ...],
    "precipitation_probability": [10, 20, 30, ...],
    "wind_speed_10m": [6.1, 5.5, 4.8, ...]
  },
  "current": {
    "time": "2026-05-08T10:00",
    "temperature_2m": 13.5,
    "precipitation_probability": 25,
    "wind_speed_10m": 5.2
  }
}
```