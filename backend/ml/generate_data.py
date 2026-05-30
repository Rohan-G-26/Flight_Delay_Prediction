import os
import pandas as pd
import numpy as np

# Set random seed for reproducibility
np.random.seed(42)

def generate_flight_dataset(num_flights=10000):
    print(f"Generating {num_flights} simulated flight records...")

    airlines = ['WN', 'AA', 'DL', 'UA', 'B6', 'AS', 'NK', 'F9']
    airports = ['ATL', 'ORD', 'DFW', 'DEN', 'LAX', 'JFK', 'SFO', 'SEA']
    
    # Base delay probabilities for airlines
    airline_delay_rates = {
        'WN': 0.22, 'AA': 0.20, 'DL': 0.12, 'UA': 0.16,
        'B6': 0.25, 'AS': 0.11, 'NK': 0.32, 'F9': 0.29
    }
    
    # Base delay probability addition for airports (congestion)
    airport_delay_rates = {
        'ATL': 0.05, 'ORD': 0.12, 'DFW': 0.07, 'DEN': 0.04,
        'LAX': 0.06, 'JFK': 0.14, 'SFO': 0.09, 'SEA': 0.03
    }
    
    records = []
    
    for i in range(num_flights):
        # 1. Choose Airline & Route
        airline = np.random.choice(airlines)
        origin = np.random.choice(airports)
        # Destination must be different from origin
        dest_choices = [a for a in airports if a != origin]
        destination = np.random.choice(dest_choices)
        
        # 2. Date & Time variables
        month = np.random.randint(1, 13)
        day_of_week = np.random.randint(1, 8) # 1=Mon, 7=Sun
        
        # Peak departure times are afternoon/evening
        # We model hour using a custom beta distribution to peak around 17:00 (5 PM)
        scheduled_dept_hour = int(np.clip(np.random.beta(3, 2) * 24, 0, 23))
        
        # 3. Distance (modeled loosely on real airport coordinates)
        distance = int(np.random.normal(1200, 600))
        distance = max(150, min(distance, 2800))
        
        # 4. Weather factors (highly correlated with month)
        # Winter months: colder, higher wind, lower visibility, higher precipitation
        # Summer months: hot, occasional heavy rain/thunderstorms
        if month in [12, 1, 2]: # Winter
            temp = float(np.random.normal(32, 15)) # Fahrenheit
            wind_speed = float(np.clip(np.random.exponential(15), 0, 50))
            precip = float(np.random.choice([0.0, 0.05, 0.2, 0.5], p=[0.7, 0.15, 0.1, 0.05]))
            visibility = float(np.clip(np.random.normal(8, 3), 0.1, 10.0))
        elif month in [6, 7, 8]: # Summer
            temp = float(np.random.normal(82, 10))
            wind_speed = float(np.clip(np.random.exponential(8), 0, 40))
            precip = float(np.random.choice([0.0, 0.1, 0.4, 1.2], p=[0.75, 0.15, 0.07, 0.03]))
            visibility = float(np.clip(np.random.normal(9.5, 1), 1.0, 10.0))
        else: # Spring/Fall
            temp = float(np.random.normal(58, 12))
            wind_speed = float(np.clip(np.random.exponential(10), 0, 40))
            precip = float(np.random.choice([0.0, 0.05, 0.2], p=[0.85, 0.12, 0.03]))
            visibility = float(np.clip(np.random.normal(9.8, 0.5), 2.0, 10.0))
            
        # 5. Calculate Delay Risk Score
        risk_score = 0.0
        
        # Airline factor
        risk_score += airline_delay_rates[airline]
        
        # Airport congestion factor (Origin & Destination)
        risk_score += airport_delay_rates[origin]
        risk_score += airport_delay_rates[destination] * 0.5
        
        # Month factor (Holiday peaks in Dec/Jan, summer travel in July/Aug)
        if month in [12, 7]:
            risk_score += 0.12
        elif month in [1, 8]:
            risk_score += 0.08
        elif month in [4, 5, 9, 10]:
            risk_score -= 0.05
            
        # Day of week factor (Fri/Sun busiest, Tue/Wed lightest)
        if day_of_week == 5: # Friday
            risk_score += 0.07
        elif day_of_week == 7: # Sunday
            risk_score += 0.05
        elif day_of_week in [2, 3]: # Tue, Wed
            risk_score -= 0.04
            
        # Hour of day factor (morning is low risk, late afternoon is high risk)
        if 6 <= scheduled_dept_hour <= 10:
            risk_score -= 0.12
        elif 16 <= scheduled_dept_hour <= 20:
            risk_score += 0.16
        elif 21 <= scheduled_dept_hour <= 23:
            risk_score += 0.10
            
        # Weather factor contributions
        if wind_speed > 22:
            risk_score += 0.12
        if visibility < 4.0:
            risk_score += 0.25
        if precip > 0.25:
            risk_score += 0.20
            
        # Distance factor (slightly higher chance for long flights due to flight path restrictions)
        if distance > 2000:
            risk_score += 0.03
            
        # Add random noise representing unpredictable daily network operations
        noise = np.random.normal(0, 0.12)
        final_score = risk_score + noise
        
        # Binary target: Is flight delayed? (Let's define target threshold)
        delayed = 1 if final_score > 0.33 else 0
        
        # If delayed, calculate delay minutes and break them down by category
        if delayed == 1:
            # Delay minutes range from 15 to 240
            total_delay = int(np.clip(final_score * 120 + np.random.randint(-15, 45), 15, 300))
            
            # Break down delay causes
            # 1. Carrier delay (staffing, mechanical)
            # 2. Weather delay (extreme weather)
            # 3. NAS delay (national airspace congestion)
            # 4. Security delay (rare)
            # 5. Late aircraft delay (cascading delays)
            
            carrier_w = airline_delay_rates[airline] * 1.5
            weather_w = (wind_speed / 20.0 + (10.0 - visibility) / 5.0 + precip * 2.0) if (wind_speed > 15 or visibility < 8 or precip > 0.05) else 0.0
            nas_w = (airport_delay_rates[origin] + airport_delay_rates[destination]) * 1.8
            late_aircraft_w = 0.4 if scheduled_dept_hour >= 14 else 0.1
            security_w = 0.005 # very low
            
            total_w = carrier_w + weather_w + nas_w + late_aircraft_w + security_w + 1e-5
            
            carrier_delay = int((carrier_w / total_w) * total_delay)
            weather_delay = int((weather_w / total_w) * total_delay)
            nas_delay = int((nas_w / total_w) * total_delay)
            late_aircraft_delay = int((late_aircraft_w / total_w) * total_delay)
            security_delay = total_delay - (carrier_delay + weather_delay + nas_delay + late_aircraft_delay)
            if security_delay < 0:
                security_delay = 0
                
            dep_delay = total_delay
            # Arrival delay is departure delay with some airtime recovery/loss
            arr_delay = dep_delay + np.random.randint(-12, 18)
        else:
            dep_delay = int(np.random.choice([np.random.randint(-10, 5), np.random.randint(5, 14)], p=[0.85, 0.15]))
            arr_delay = dep_delay + np.random.randint(-8, 8)
            carrier_delay = 0
            weather_delay = 0
            nas_delay = 0
            security_delay = 0
            late_aircraft_delay = 0
            
        records.append({
            'flight_id': f"{airline}-{np.random.randint(100, 9999)}",
            'airline': airline,
            'origin': origin,
            'destination': destination,
            'month': month,
            'day_of_week': day_of_week,
            'scheduled_dept_hour': scheduled_dept_hour,
            'distance': distance,
            'weather_temp': round(temp, 1),
            'weather_wind_speed': round(wind_speed, 1),
            'weather_visibility': round(visibility, 1),
            'weather_precipitation': round(precip, 2),
            'dep_delay': dep_delay,
            'arr_delay': arr_delay,
            'carrier_delay': carrier_delay,
            'weather_delay': weather_delay,
            'nas_delay': nas_delay,
            'security_delay': security_delay,
            'late_aircraft_delay': late_aircraft_delay,
            'delayed': delayed
        })
        
    df = pd.DataFrame(records)
    
    # Save dataset to csv
    os.makedirs('datasets', exist_ok=True)
    df.to_csv('datasets/flight_data.csv', index=False)
    print("Dataset generated successfully at datasets/flight_data.csv!")
    print(f"Delay Rate: {df['delayed'].mean() * 100:.2f}%")
    print(f"Average Departure Delay: {df['dep_delay'].mean():.2f} minutes")

if __name__ == '__main__':
    generate_flight_dataset(12000)
