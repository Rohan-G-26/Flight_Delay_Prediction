import os
import pandas as pd
import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from ml.predict import predict_delay

router = APIRouter()

# Data Cache
_df = None

def get_data():
    global _df
    if _df is None:
        csv_path = 'datasets/flight_data.csv'
        if not os.path.exists(csv_path):
            raise HTTPException(status_code=500, detail="Historical flight dataset not found. Please train model and generate data.")
        _df = pd.read_csv(csv_path)
    return _df

class PredictionInput(BaseModel):
    airline: str
    origin: str
    destination: str
    month: int
    day_of_week: int
    scheduled_dept_hour: int
    distance: int
    weather_temp: float
    weather_wind_speed: float
    weather_visibility: float
    weather_precipitation: float

@router.get("/health")
def health_check():
    # Verify model is available
    model_exists = os.path.exists('trained_models/model.joblib')
    return {
        "status": "healthy",
        "model_loaded": model_exists
    }

@router.get("/dashboard-stats")
def get_dashboard_stats():
    try:
        df = get_data()
    except Exception as e:
        return {"error": str(e)}

    total_flights = len(df)
    delayed_flights = df['delayed'].sum()
    delay_rate = float(df['delayed'].mean() * 100)
    ontime_rate = 100.0 - delay_rate
    
    # Average delay duration of delayed flights
    avg_delay_duration = float(df[df['dep_delay'] > 0]['dep_delay'].mean())
    if np.isnan(avg_delay_duration):
        avg_delay_duration = 0.0

    # 1. Most Delayed Airlines
    airline_stats = df.groupby('airline').agg(
        total=('delayed', 'count'),
        delayed=('delayed', 'sum'),
        delay_rate=('delayed', 'mean'),
        avg_delay=('dep_delay', 'mean')
    ).reset_index()
    airline_stats['delay_rate'] = (airline_stats['delay_rate'] * 100).round(1)
    airline_stats['avg_delay'] = airline_stats['avg_delay'].round(1)
    airline_stats = airline_stats.sort_values(by='delay_rate', ascending=False).to_dict('records')

    # 2. Most Delayed Destination Airports
    dest_stats = df.groupby('destination').agg(
        total=('delayed', 'count'),
        delayed=('delayed', 'sum'),
        delay_rate=('delayed', 'mean'),
        avg_delay=('dep_delay', 'mean')
    ).reset_index()
    dest_stats['delay_rate'] = (dest_stats['delay_rate'] * 100).round(1)
    dest_stats['avg_delay'] = dest_stats['avg_delay'].round(1)
    dest_stats = dest_stats.sort_values(by='delay_rate', ascending=False).to_dict('records')

    # 3. Monthly delay trends
    monthly_stats = df.groupby('month').agg(
        delay_rate=('delayed', 'mean'),
        avg_delay=('dep_delay', 'mean')
    ).reset_index()
    monthly_stats['delay_rate'] = (monthly_stats['delay_rate'] * 100).round(1)
    monthly_stats['avg_delay'] = monthly_stats['avg_delay'].round(1)
    monthly_stats = monthly_stats.sort_values(by='month').to_dict('records')

    # 4. Weekday delay trends (1=Mon, 7=Sun)
    weekday_names = {1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun"}
    weekday_stats = df.groupby('day_of_week').agg(
        delay_rate=('delayed', 'mean'),
        avg_delay=('dep_delay', 'mean')
    ).reset_index()
    weekday_stats['name'] = weekday_stats['day_of_week'].map(weekday_names)
    weekday_stats['delay_rate'] = (weekday_stats['delay_rate'] * 100).round(1)
    weekday_stats['avg_delay'] = weekday_stats['avg_delay'].round(1)
    weekday_stats = weekday_stats.sort_values(by='day_of_week').to_dict('records')

    # 5. Departure hour trends
    hour_stats = df.groupby('scheduled_dept_hour').agg(
        delay_rate=('delayed', 'mean'),
        avg_delay=('dep_delay', 'mean')
    ).reset_index()
    hour_stats['delay_rate'] = (hour_stats['delay_rate'] * 100).round(1)
    hour_stats['avg_delay'] = hour_stats['avg_delay'].round(1)
    hour_stats = hour_stats.sort_values(by='scheduled_dept_hour').to_dict('records')

    # 6. Top Causes of Delays (sums of delays for delayed flights)
    delayed_subset = df[df['delayed'] == 1]
    causes = {
        'Carrier Delay': float(delayed_subset['carrier_delay'].sum()),
        'Weather Delay': float(delayed_subset['weather_delay'].sum()),
        'NAS Congestion': float(delayed_subset['nas_delay'].sum()),
        'Late Aircraft': float(delayed_subset['late_aircraft_delay'].sum()),
        'Security': float(delayed_subset['security_delay'].sum())
    }
    
    # Normalize causes to percentages
    total_cause_minutes = sum(causes.values()) or 1.0
    causes_percentages = {k: round((v / total_cause_minutes) * 100, 1) for k, v in causes.items()}

    return {
        "summary": {
            "total_flights": total_flights,
            "delayed_flights": int(delayed_flights),
            "delay_rate": round(delay_rate, 1),
            "ontime_rate": round(ontime_rate, 1),
            "avg_delay_duration": round(avg_delay_duration, 1)
        },
        "airlines": airline_stats,
        "destinations": dest_stats,
        "trends": {
            "monthly": monthly_stats,
            "weekday": weekday_stats,
            "hourly": hour_stats
        },
        "causes": causes,
        "causes_percentages": causes_percentages
    }

@router.post("/predict")
def predict_flight_delay(data: PredictionInput):
    try:
        result = predict_delay(data.model_dump())
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

@router.get("/insights")
def get_insights():
    try:
        df = get_data()
    except Exception as e:
        return {"error": str(e)}

    # Calculate smart travel recommendations based on historical data
    
    # 1. Best time of day to travel
    hourly_delays = df.groupby('scheduled_dept_hour')['delayed'].mean()
    best_hour = int(hourly_delays.idxmin())
    best_hour_rate = float(hourly_delays.min() * 100)
    
    # 2. Best airlines
    airline_delays = df.groupby('airline')['delayed'].mean()
    best_airline = airline_delays.idxmin()
    best_airline_rate = float(airline_delays.min() * 100)
    worst_airline = airline_delays.idxmax()
    worst_airline_rate = float(airline_delays.max() * 100)
    
    # 3. Months with lowest delay probability
    monthly_delays = df.groupby('month')['delayed'].mean()
    best_month = int(monthly_delays.idxmin())
    best_month_rate = float(monthly_delays.min() * 100)
    worst_month = int(monthly_delays.idxmax())
    worst_month_rate = float(monthly_delays.max() * 100)
    
    # 4. Airports with highest/lowest delay frequency (origin)
    origin_delays = df.groupby('origin')['delayed'].mean()
    worst_origin = origin_delays.idxmax()
    worst_origin_rate = float(origin_delays.max() * 100)
    best_origin = origin_delays.idxmin()
    best_origin_rate = float(origin_delays.min() * 100)

    month_names = {
        1: "January", 2: "February", 3: "March", 4: "April", 5: "May", 6: "June",
        7: "July", 8: "August", 9: "September", 10: "October", 11: "November", 12: "December"
    }

    # Format advice
    best_time_str = f"{best_hour:02d}:00 AM" if best_hour < 12 else f"{best_hour-12:02d}:00 PM"
    if best_hour == 0:
        best_time_str = "12:00 AM"
    elif best_hour == 12:
        best_time_str = "12:00 PM"

    recommendations = [
        {
            "id": "time",
            "title": "Optimal Flight Timings",
            "text": f"Early morning flights scheduled around {best_time_str} are highly recommended. Delay probability is at its lowest ({best_hour_rate:.1f}%), as airport congestion and late-aircraft cascades have not yet built up.",
            "type": "success"
        },
        {
            "id": "airline",
            "title": "Airline Performance",
            "text": f"Fly with {best_airline} (average delay rate of {best_airline_rate:.1f}%) or avoid {worst_airline} (average delay rate of {worst_airline_rate:.1f}%) if you have flexible routing, as historical carrier operational data suggests significant reliability discrepancies.",
            "type": "info"
        },
        {
            "id": "season",
            "title": "Seasonal Travel Windows",
            "text": f"{month_names.get(best_month)} is statistically the most reliable month for travel, with only {best_month_rate:.1f}% delay probability. Conversely, {month_names.get(worst_month)} suffers from seasonal weather issues or vacation surges, raising risk to {worst_month_rate:.1f}%.",
            "type": "warning"
        },
        {
            "id": "airport",
            "title": "Congestion Nodes",
            "text": f"Departures from {worst_origin} experience the highest congestion delay frequencies ({worst_origin_rate:.1f}%). When connecting or booking, buffer extra layover time if routes pass through {worst_origin} or choose {best_origin} ({best_origin_rate:.1f}%) for smoother operations.",
            "type": "danger"
        }
    ]

    return {
        "best_hour": best_hour,
        "best_hour_rate": round(best_hour_rate, 1),
        "best_airline": best_airline,
        "best_airline_rate": round(best_airline_rate, 1),
        "best_month": month_names.get(best_month),
        "best_month_rate": round(best_month_rate, 1),
        "worst_airport": worst_origin,
        "worst_airport_rate": round(worst_origin_rate, 1),
        "recommendations": recommendations
    }
