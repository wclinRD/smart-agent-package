import requests
import json
from typing import List, Dict, Any, Optional
# Import the core logic from the prototype file
from weather_skill.weather_prototype import get_weather_data 

# --- Skill Execution Logic ---

def execute_weather_skill(
    latitude: float, 
    longitude: float, 
    timeframe: str = 'hourly', 
    variables_to_fetch: List[str] = None, 
    start_date: Optional[str] = None, 
    end_date: Optional[str] = None
) -> Dict[str, Any]:
    """
    This function acts as the main entry point for the WeatherForecastSkill.
    It wraps the core API fetching logic and ensures parameters are correctly passed.

    Args:
        latitude: Latitude of the target location.
        longitude: Longitude of the target location.
        timeframe: Data granularity ('hourly', 'daily', 'current'). Defaults to 'hourly'.
        variables_to_fetch: List of variables. Defaults to a standard set if None.
        start_date: Start date (YYYY-MM-DD).
        end_date: End date (YYYY-MM-DD).

    Returns:
        A dictionary containing the structured weather data from the API call.
    """
    print(f"--- Executing WeatherForecastSkill ---")
    print(f"Parameters received: Lat={latitude}, Lon={longitude}, Timeframe='{timeframe}', Variables={variables_to_fetch}")

    # Set default variables if none are provided
    if variables_to_fetch is None:
        variables_to_fetch = ["temperature_2m", "precipitation_probability", "wind_speed_10m"]

    # Call the core function that handles URL construction and HTTP request
    weather_data = get_weather_data(
        latitude=latitude, 
        longitude=longitude, 
        variables_to_fetch=variables_to_fetch, 
        timeframe=timeframe, 
        start_date=start_date, 
        end_date=end_date
    )

    # The result from get_weather_data is already structured as a dictionary matching SKILL.md expectations
    return weather_data

if __name__ == "__main__":
    print("=======================================================")
    print("✅ WEATHER SKILL EXECUTOR: Running Self-Test")
    print("=======================================================")

    # Test Case 1: Default Hourly (Paris) - Should match the prototype test case 1 structure
    test_case_1 = execute_weather_skill(
        latitude=48.86, 
        longitude=2.35, 
        variables_to_fetch=['temperature_2m', 'precipitation_probability'] # Testing subset of defaults
    )

    print("\n\n--- Test Case 1 Result (Hourly Forecast) ---")
    print(json.dumps(test_case_1, indent=4))
    
    # Test Case 2: Daily Specific Range (London) - Should match prototype test case 2 structure
    test_case_2 = execute_weather_skill(
        latitude=51.50, 
        longitude=-0.12, 
        timeframe='daily',
        variables_to_fetch=['temperature_2m_max', 'precipitation_sum'],
        start_date='2026-05-01',
        end_date='2026-05-10'
    )

    print("\n\n--- Test Case 2 Result (Daily Forecast) ---")
    print(json.dumps(test_case_2, indent=4))

    # Test Case 3: Current Conditions Only (Tokyo) - Should match prototype test case 3 structure
    test_case_3 = execute_weather_skill(
        latitude=35.68, 
        longitude=139.69, 
        timeframe='current',
        variables_to_fetch=['temperature_2m', 'wind_speed_10m']
    )

    print("\n\n--- Test Case 3 Result (Current Conditions) ---")
    print(json.dumps(test_case_3, indent=4))