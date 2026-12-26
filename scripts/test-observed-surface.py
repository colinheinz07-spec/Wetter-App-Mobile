"""SYNOP code-table text, units and observation-time regression checks."""
import datetime as dt
import json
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
        'presentWeather':'HEAVY_SNOW','heightOfSensorAboveLocalGroundOrDeckOfMarinePlatform':2.0,'airTemperature':272.15,
        'dewpointTemperature':270.15,'windSpeed':5,'horizontalVisibility':80}
units={'airTemperature':'K','dewpointTemperature':'K','windSpeed':'m/s','horizontalVisibility':'m','heightOfSensorAboveLocalGroundOrDeckOfMarinePlatform':'m'}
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
# Original BUFR descriptors for real, co-located but physically distinct
# thermometer groups. The report containing only 5 cm temperature was last.
replay=json.loads(Path(__file__).with_name('fixtures').joinpath('observed-temperature-heights-20261203.json').read_text())
at=int(dt.datetime.fromisoformat('2026-12-03T09:05:00+00:00').timestamp())
garmisch=api['decode'](replay['data'],at)
assert len(garmisch)==1 and garmisch[0]['id']=='10963',garmisch
assert garmisch[0]['values']['temp2']==-4.8,garmisch
assert garmisch[0]['values']['dew'] is not None and garmisch[0]['values']['rh2'] is not None
only_ground=api['decode']({'features':replay['data']['features'][1:]},at)
assert all('temp2' not in r['values'] for r in only_ground),only_ground
for report in replay['data']['features']:
    report['properties']=dict(reversed(list(report['properties'].items())))
assert api['decode'](replay['data'],at)==garmisch,'GeoJSON key order is not BUFR sequence'
# Only metadata changes; checking schema and original measured values guards
# older consumers and accidental replacement of the actual 2 m reading.
annotated=api['observation_packet'](garmisch,at,None)
assert annotated.pop('temperatureSensorHeightM')==2
assert annotated==dict(schema=1,product='DWD-SYNOP-observations',generated=at,rows=garmisch,grid=None)
print('PASS: SYNOP phase, units, future rejection and snow-depth decoding/retention')

# These are original DWD SYNOP features from 05 Dec, not weather fixtures
# fabricated for the UI. The 10-minute variant carries a replicated group
# and must not silently convert its first non-null minute into an instant.
import gzip
station_fixture=Path(__file__).with_name('fixtures')/'a18-station-freezing-source.json.gz'
with gzip.open(station_fixture,'rt',encoding='utf-8') as f:
    station_cases=json.load(f)
assert len(station_cases['cases'])==13
for c in station_cases['cases']+station_cases['controls']:
    expected=c['row']
    actual=api['decode']({'features':[c['feature']]},c['generated'])[0]
    assert actual['id']==expected['id'] and actual['time']==expected['time'],actual
    assert actual['values'].get('freezingPrecipitationReportMinutes')==expected['values'].get('freezingPrecipitationReportMinutes'),actual
case=next(c for c in station_cases['cases'] if c['row']['name']=='Trollenhagen')
props=case['feature']['properties']
for d in props.values():
    if isinstance(d,dict) and d.get('shortname')=='timeIncrement' and d.get('value')==-10:
        d['unit']='h'  # malformed interval must never fall back to individual present-weather descriptors
assert 'freezingPrecipitationReportMinutes' not in api['decode']({'features':[case['feature']]},case['generated'])[0]['values']
print('PASS: 13 original freezing station reports including explicit ten-minute groups, no blind promotion of malformed periods')

# Use the original DWD Garmisch measurement and a simulated duplicate delivery
# of that measurement; it must not create another independent site.
g = garmisch[0]
sites = api['current_field_sites']
alias = dict(g, id='alternate-source-id')
assert sites([g, alias], at, 'temp2') == [g]
assert sites([g, dict(alias, time=g['time']+60)], at, 'temp2')[0]['id'] == 'alternate-source-id'
assert len(sites([g, dict(alias, height=g['height']+35)], at, 'temp2')) == 2
assert not sites([g, alias], at+90*60, 'temp2')
print('PASS: identical physical station aliases do not increase effective German station coverage')

# Original DWD MW_081 26 Dec 00:01 UTC report descriptor sequences;
# Bad Lauchstaedt 2.4m/s (10 min), 2.6m/s (60 min), 2.6m/s (30 min).
# Schleswig ordinary-wind -10 period is not a gust duration.
def prop(name,value,unit=None):
    return {'shortname':name,'value':value,**({'unit':unit} if unit else {})}
def feat(name,ident,lon,lat,height,seq):
    prefix=[prop(k,v) for k,v in [('year',2026),('month',12),('day',26),('hour',0),('minute',0),('stationOrSiteName',name),('wigosLocalIdentifierCharacter',ident)]]
    return {'geometry':{'coordinates':[lon,lat,height]},'properties':{'data_%03d'%i:v for i,v in enumerate(prefix+seq)}}
def group(minutes,speed):
    return [prop('timePeriod',-minutes,'min'),prop('maximumWindGustDirection',None,'deg'),prop('maximumWindGustSpeed',speed,'m/s')]
primary=feat('Lauchstaedt, Bad','test-bad-lauchstaedt',11.87858,51.39092,117.4,group(10,2.4)+group(60,2.6)+group(30,2.6))
ambiguous=feat('Schleswig','test-schleswig',9.54867,54.52754,42.7,[prop('timePeriod',-10,'min'),prop('timeSignificance',None),prop('windSpeed',3.7,'m/s'),prop('windDirection',230,'deg'),prop('timeSignificance',None),prop('maximumWindGustSpeed',6.0,'m/s')])
at=int(dt.datetime(2026,12,26,0,1,tzinfo=dt.timezone.utc).timestamp())
got=decode({'features':[primary,ambiguous]},at) if 'decode' in globals() else api['decode']({'features':[primary,ambiguous]},at)
assert got[0]['values']['gust']==8.64 and got[0]['gustEvidence']=={'durationMinutes':10,'hourlyKmh':9.36},got
assert got[1]['values']['gust']==21.6 and 'gustEvidence' not in got[1],got
for f in [primary,ambiguous]:f['properties']=dict(reversed(list(f['properties'].items())))
again=decode({'features':[primary,ambiguous]},at) if 'decode' in globals() else api['decode']({'features':[primary,ambiguous]},at)
assert again==got
merge=merge_observation_row if 'merge_observation_row' in globals() else api['merge_observation_row']
row={**got[0],'values':dict(got[0]['values'])};merge(row,{'temp2':3},None);assert row['gustEvidence']==got[0]['gustEvidence']
merge(row,{'gust':7},None);assert 'gustEvidence' not in row and row['values']['gust']==7
print('PASS DWD original explicit gust windows, unchanged primary speed, unknown ordinary-wind group, metadata correction')
