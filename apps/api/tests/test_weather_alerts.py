from datetime import datetime, timezone, timedelta
from app.weather_alerts import hazards

def test_weather_hazards():
    now=datetime(2026,12,14,0,tzinfo=timezone.utc)
    data={'meta':{'mode':'LIVE','is_simulated':False,'freshness':'fresh','retrieved_at':now.isoformat()},
          'hourly':[{'time':(now+timedelta(hours=i)).isoformat(),'rain_mm':6} for i in range(6)],
          'conditions':{'time':now.isoformat(),'wind_kmh':45,'temperature_c':39}}
    assert {x[0] for x in hazards(data,now)}=={'heavy_rain','strong_wind','heat'}
    data['hourly'].pop()
    assert 'heavy_rain' not in {x[0] for x in hazards(data,now)}
    data['meta']['is_simulated']=True
    assert hazards(data,now)==[]
