"""SYNOP code-table text, units and observation-time regression checks."""
import datetime as dt
import runpy
from pathlib import Path

api=runpy.run_path(str(Path(__file__).with_name('ingest-observed-surface.py')))
phase=api['phase']
for text,expected in [
    ('RAIN_NOT_FREEZING',3),('DRIZZLE_NOT_FREEZING',2),
    ('FREEZING_RAIN',5),('FREEZING_DRIZZLE',4),
    ('HEAVY_SNOW',7),('RAIN_AND_SNOW',6),('SNOW_PELLETS',8),('ICE_PELLETS',11),
    ('RAIN_IN_THE_PRECEDING_HOUR',None),('SNOW_NOT_AT_TIME_OF_OBSERVATION',None),
    ('RAIN_IN_THE_PAST_HOUR',None),('SNOW_IN_THE_VICINITY',None),
    ('NO_SIGNIFICANT_WEATHER',None),('UNKNOWN',None),
]:
    assert phase(text)==expected,(text,phase(text),expected)

now=int(dt.datetime(2026,11,24,20,40,tzinfo=dt.timezone.utc).timestamp())
values={'year':2026,'month':11,'day':24,'hour':20,'minute':30,
        'stationOrSiteName':'Teststation','wigosLocalIdentifierCharacter':'test-id',
        'presentWeather':'HEAVY_SNOW','airTemperature':272.15,
        'dewpointTemperature':270.15,'windSpeed':5,'horizontalVisibility':80}
units={'airTemperature':'K','dewpointTemperature':'K','windSpeed':'m/s','horizontalVisibility':'m'}
feature={'geometry':{'coordinates':[10.27,47.4,806]},'properties':{
    key:{'shortname':key,'value':value,'unit':units.get(key,'')} for key,value in values.items()
}}
doc={'features':[feature]}
row=api['decode'](doc,now)[0]
assert row['values']['temp2']==-1 and row['values']['wind']==18
assert row['values']['phase']==7 and row['values']['strong']==1
assert row['values']['visibility']==80
feature['properties']['presentWeather']['value']='RAIN_NOT_FREEZING'
assert api['decode'](doc,now)[0]['values']['phase']==3
feature['properties']['presentWeather']['value']='SNOW_NOT_AT_TIME_OF_OBSERVATION'
assert 'phase' not in api['decode'](doc,now)[0]['values']
for raw,expect_fog,expect_rime in [
    ('FOG, DEPOSITING RIME',True,True),
    ('FOG_OR_ICE_FOG_DEPOSITING_RIME',True,True),
    ('FOG, NOT DEPOSITING RIME',True,False),
    ('FOG',True,False),
    ('FOG, DEPOSITING RIME IN THE PAST HOUR',False,False),
    ('FREEZING FOG IN THE VICINITY',False,False),
]:
    feature['properties']['presentWeather']['value']=raw
    observed=api['decode'](doc,now)[0]['values']
    assert bool(observed.get('fog'))==expect_fog,(raw,observed)
    assert bool(observed.get('fogRime'))==expect_rime,(raw,observed)
feature['properties']['airTemperature']['value']=True
assert 'temp2' not in api['decode'](doc,now)[0]['values']
feature['properties']['hour']['value']=23
assert api['decode'](doc,now)==[]
# The reference Feldberg SYNOP bulletin reports 13 cm as 0.13 m.
feature['properties']['hour']['value']=20
feature['properties']['totalSnowDepth']={'shortname':'totalSnowDepth','unit':'m','value':.13}
assert api['decode'](doc,now)[0]['values']['snowDepth']==13
feature['properties']['totalSnowDepth']['value']=0
assert api['decode'](doc,now)[0]['values']['snowDepth']==0
for invalid in [None,-.02,9999,True]:
    feature['properties']['totalSnowDepth']['value']=invalid
    assert 'snowDepth' not in api['decode'](doc,now)[0]['values'],invalid
feature['properties']['totalSnowDepth'].update(unit='cm',value=13)
assert 'snowDepth' not in api['decode'](doc,now)[0]['values']
utc=lambda h,m:dt.datetime(2026,12,2,h,m,tzinfo=dt.timezone.utc).timestamp()
assert api['retain_report'](utc(5,55),utc(20,0))  # MW_271, report valid 06:00 UTC
assert api['retain_report'](utc(4,55),utc(20,0))  # 05 UTC observation in summer
assert not api['retain_report'](utc(6,27),utc(20,0))
assert not api['retain_report'](utc(5,55),utc(4,0))
print('PASS: SYNOP phase, units, future rejection and snow-depth decoding/retention')
