"""Independent DWD SYNOP observations, including previous hourly observations.

Never turn a forecast into a measurement. The client computes a local field
from several nearby, elevation-compatible observations; source times remain
available. DWD's GeoJSON contains decoded BUFR fields with explicit units.
"""
import concurrent.futures as cf
import base64
import datetime as dt
import gzip
import json
import math
import re
import urllib.request
from pathlib import Path

ROOT = 'https://opendata.dwd.de/weather/weather_reports/synoptic/germany/geojson/'
UTC = dt.timezone.utc

def read(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'WetterApp/1.0'}), timeout=25) as r:
        return r.read()

def number(fields, key, unit, transform=lambda v:v, limits=(-math.inf,math.inf)):
    field=fields.get(key,{})
    v=field.get('value')
    if field.get('unit')!=unit or not isinstance(v,(float,int)) or isinstance(v,bool):return None
    v=transform(v)
    return round(v,2) if math.isfinite(v) and limits[0]<=v<=limits[1] else None

def phase(value):
    s=re.sub(r'[_-]+',' ',str(value or '').upper())
    if any(w in s for w in ('PAST HOUR','PRECEDING HOUR','RECENT','NOT AT','NOT NOW','NO SIGNIFICANT','NO PRECIPITATION','NO WEATHER','NOT AVAILABLE','UNKNOWN','VICINITY')):return None
    freezing='FREEZING' in s and 'NOT FREEZING' not in s and 'NON FREEZING' not in s
    if freezing and 'DRIZZLE' in s:return 4
    if freezing and 'RAIN' in s:return 5
    if 'SNOW' in s and ('RAIN' in s or 'DRIZZLE' in s):return 6
    if 'HAIL' in s and 'SNOW' not in s:return 9
    if 'GRAUPEL' in s or 'SNOW PELLET' in s:return 8
    if 'ICE PELLET' in s:return 11
    if 'SNOW' in s:return 7
    if 'DRIZZLE' in s:return 2
    if 'RAIN' in s:return 3
    return None

def freezing_report_period(properties):
    # A single SYNOP present-weather descriptor is a station report. The
    # automatic 10-minute variant exposes ten one-minute weather descriptors
    # under an explicit -10 min group, not ten observations at the report time.
    vals=[v for _,v in properties if isinstance(v,dict)]
    marks=[i for i,v in enumerate(vals) if v.get('shortname')=='presentWeather']
    is_freezing=lambda v:phase(v.get('value')) in (4,5)
    rule=lambda v,name,x: v.get('shortname')==name and v.get('unit')=='min' and v.get('value')==x
    if len(marks)==1:
        i=marks[0]
        if is_freezing(vals[i]):return 10 if i>0 and rule(vals[i-1],'timePeriod',-10) else 0
        return None
    if len(marks)!=11:return None
    i=marks[0]
    if i<=0 or marks[1:]!=list(range(i+4,i+14)):return None
    if not (rule(vals[i-1],'timePeriod',-10) and rule(vals[i+1],'timeIncrement',-10) and
            rule(vals[i+2],'timePeriod',-1) and rule(vals[i+3],'timeIncrement',1)):return None
    return 10 if any(is_freezing(vals[j]) for j in marks) else None

def gust_evidence(properties, selected):
    """Only explicit adjacent BUFR period/direction/speed groups qualify.
    The preceding ordinary-wind averaging period is NOT a gust period."""
    vals=[v for _,v in properties if isinstance(v,dict)]
    evidence={};hourly=[]
    for i,v in enumerate(vals):
        if i<2 or v.get('shortname')!='maximumWindGustSpeed':continue
        period,direction=vals[i-2:i]
        minutes=period.get('value')
        if period.get('shortname')!='timePeriod' or period.get('unit')!='min' or type(minutes) is not int or minutes not in (-10,-30,-60) or direction.get('shortname')!='maximumWindGustDirection' or direction.get('unit')!='deg':continue
        speed=number({'gust':v},'gust','m/s',lambda x:x*3.6,(0,300))
        if speed is None:continue
        if v is selected:evidence['durationMinutes']=-minutes
        if minutes==-60:hourly.append(speed)
    if len(set(hourly))==1 and hourly:evidence['hourlyKmh']=hourly[0]
    return evidence

def wind_sensor_evidence(properties, fields, gust):
    """Height of the exact selected wind/gust descriptors, not station elevation.
    Only the two observed contiguous BUFR wind groups establish height;
    a later/reset height, a temperature height or an unrelated field never does.
    The simplified group supplies gust height but no gust reporting period.
    """
    vals=[v for _,v in properties if isinstance(v,dict)]
    key='heightOfSensorAboveLocalGroundOrDeckOfMarinePlatform'
    short=lambda v:v.get('shortname')
    h_by_descriptor={}
    for i,v in enumerate(vals):
        if short(v)!=key:continue
        h=number({key:v},key,'m',limits=(.1,100))
        if h is None:continue
        tail=[short(q) for q in vals[i+1:i+6]]
        if tail==['instrumentationForWindMeasurement','timeSignificance','timePeriod','windDirection','windSpeed']:
            if vals[i+3].get('unit')!='min' or vals[i+3].get('value')!=-10 or not str(vals[i+2].get('value','')).startswith('TIME AVERAGED'):continue
            for q in vals[i+4:i+6]:h_by_descriptor[id(q)]=h
            j=i+6
            if j<len(vals) and short(vals[j])=='timeSignificance':j+=1
            while j+2<len(vals) and [short(q) for q in vals[j:j+3]]==['timePeriod','maximumWindGustDirection','maximumWindGustSpeed']:
                if vals[j].get('unit')=='min' and vals[j].get('value') in (-10,-30,-60):h_by_descriptor[id(vals[j+2])]=h
                j+=3
        elif tail[:4]==['timePeriod','timeSignificance','windSpeed','windDirection']:
            if vals[i+1].get('unit')!='min' or vals[i+1].get('value')!=-10 or not str(vals[i+2].get('value','')).startswith('TIME AVERAGED'):continue
            for q in vals[i+3:i+5]:h_by_descriptor[id(q)]=h
            if i+6<len(vals) and [short(q) for q in vals[i+5:i+7]]==['timeSignificance','maximumWindGustSpeed']:
                h_by_descriptor[id(vals[i+6])]=h
    out={}
    for dst,src in (('wind','windSpeed'),('winddir','windDirection'),('gust','maximumWindGustSpeed')):
        h=h_by_descriptor.get(id(fields.get(src)))
        if h is not None:out[dst]=h
    if 'hourlyKmh' in gust:
        # The existing hourly value may be shared by multiple explicit
        # periods; require every contributing 60-minute descriptor to
        # prove one and the same sensor height.
        heights=[]
        for i,v in enumerate(vals):
            if i<2 or short(v)!='maximumWindGustSpeed':continue
            period,direction=vals[i-2:i]
            if short(period)!='timePeriod' or period.get('unit')!='min' or period.get('value')!=-60 or short(direction)!='maximumWindGustDirection' or direction.get('unit')!='deg':continue
            if number({'gust':v},'gust','m/s',lambda x:x*3.6,(0,300))==gust['hourlyKmh']:
                heights.append(h_by_descriptor.get(id(v)))
        if heights and None not in heights and len(set(heights))==1:out['gustHourly']=heights[0]
    return out


def merge_observation_row(row, values, evidence=None, wind_heights=None):
    if 'gust' in values:
        row.pop('gustEvidence',None)
        if evidence:row['gustEvidence']=evidence
    heights=dict(row.get('windSensorHeightsM',{}))
    for k in ('wind','winddir','gust'):
        if k not in values:continue
        for field in (('gust','gustHourly') if k=='gust' else (k,)):
            heights.pop(field,None)
            if wind_heights and field in wind_heights:heights[field]=wind_heights[field]
    if heights:row['windSensorHeightsM']=heights
    else:row.pop('windSensorHeightsM',None)
    row['values'].update(values)

# Gauge water equivalent is an independent observation, not a phase or a
# rate. Only native, explicit, non-overlapping report groups are extracted.
# Negative trace/missing values remain unavailable for numerical comparison.
PRECIP_AGE = 95*60
GAUGE_MAX_ROWS = 18000
GAUGE_DECODED_LIMIT = 79*1024*1024
GAUGE_GZIP_LIMIT = 12*1024*1024-65536


def precipitation_intervals(properties, time):
    vals=[v for _,v in properties if isinstance(v,dict)]
    short=lambda v:v.get('shortname')
    amount='totalPrecipitationOrTotalWaterEquivalent'
    height='heightOfSensorAboveLocalGroundOrDeckOfMarinePlatform'
    exact=lambda v,k,u,x:short(v)==k and v.get('unit')==u and type(v.get('value')) is int and v['value']==x
    evidence={}
    for i,v in enumerate(vals):
        if i<2 or short(v)!=amount or v.get('unit')!='kg m-2':continue
        value=v.get('value')
        if type(value) not in (int,float) or not math.isfinite(value):continue
        a,b=vals[i-2:i];duration=None;extra={}
        if exact(a,'timePeriod','min',-60) and short(b)=='methodOfPrecipitationMeasurement' and b.get('value')=='WEIGHING METHOD':
            duration=60;extra={'method':'weighing'}
        elif short(a)==height and exact(b,'timePeriod','min',-10):
            sensor=number({height:a},height,'m',limits=(.1,100))
            tail=vals[i+1:i+15]
            # Exact aggregate + explicitly replicated ten 1-minute values;
            # never add the ten values a second time or reinterpret the offset.
            if sensor is None or len(tail)!=14 or short(tail[0])!='durationOfPrecipitation' or tail[0].get('unit')!='min' or not exact(tail[1],'timeIncrement','min',-10) or not exact(tail[2],'timePeriod','min',-1) or not exact(tail[3],'timeIncrement','min',1) or any(short(x)!=amount or x.get('unit')!='kg m-2' for x in tail[4:]):continue
            duration=10;extra={'sensorHeightM':sensor}
        if duration is None:continue
        item=None if value<0 else dict(start=time-duration*60,end=time,durationMinutes=duration,amountMm=value,**extra)
        if duration not in evidence:evidence[duration]=item
        elif evidence[duration]!=item:evidence[duration]=None
    return evidence


def merge_gauge_evidence(target, items):
    # One physical site, report time and interval; conflicting deliveries
    # invalidate the evidence rather than treating a correction as an increment.
    for key,item in items.items():
        if key not in target:target[key]=item
        else:
            old=target[key]
            if old is None or item is None:target[key]=None;continue
            physical=lambda v:{k:x for k,x in v.items() if k not in ('sourceFile','retrievedAt')}
            if physical(old)!=physical(item):target[key]=None
            elif 'retrievedAt' in old and 'retrievedAt' in item and (item['retrievedAt'],item['sourceFile'])<(old['retrievedAt'],old['sourceFile']):target[key]=item


def gauge_records(evidence):
    return [v for k,v in sorted(evidence.items()) if v is not None]


def decode(doc, now, precipitation=None):
    rows={}
    screen_fields={'airTemperature','dewpointTemperature','relativeHumidity'}
    height_key='heightOfSensorAboveLocalGroundOrDeckOfMarinePlatform'
    for f in doc.get('features',[]):
        try:
            lon,lat,h=f['geometry']['coordinates'][:3]
            if not (4<=lon<=17 and 46<=lat<=56 and -100<=h<=3200):continue
            fields={}
            # Temperature/humidity descriptors are repeated at distinct
            # sensor heights (e.g. 2 m and 5 cm in the same WIGOS report).
            # A ground-temperature-only delivery must never overwrite screen
            # temperature when duplicate station-and-time rows are combined.
            # Use the BUFR descriptor sequence, not JSON object's key order.
            properties=list(f['properties'].items())
            if any(re.fullmatch(r'data_\d+',k) for k,_ in properties):
                properties.sort(key=lambda item:int(item[0][5:]) if re.fullmatch(r'data_\d+',item[0]) else -1)
            screen=False
            for _,v in properties:
                if not isinstance(v,dict):continue
                k=v.get('shortname')
                if k==height_key:
                    screen=number({k:v},k,'m',limits=(2,2))==2
                elif k and v.get('value') is not None and (k not in screen_fields or screen):
                    fields.setdefault(k,v)
            field=lambda k:fields.get(k,{}).get('value')
            time=int(dt.datetime(*(int(field(k)) for k in ('year','month','day','hour','minute')),tzinfo=UTC).timestamp())
            if not now-30*3600<=time<=now:continue
            identity=str(field('wigosLocalIdentifierCharacter') or field('stationOrSiteName') or '').strip()
            if not identity:continue
            if precipitation is not None and time>=now-PRECIP_AGE and 'overflow' not in precipitation:
                try:
                    site=(round(lon,5),round(lat,5),round(h,1))
                    items=precipitation_intervals(properties,time)
                    merge_gauge_evidence(precipitation,{(*site,time,k):None if v is None else dict(lon=site[0],lat=site[1],height=site[2],**v) for k,v in items.items()})
                    if len(precipitation)>GAUGE_MAX_ROWS:precipitation.clear();precipitation['overflow']=None
                except Exception:
                    # Enrichment is optional; the existing observation is
                    # still decoded even if the additional evidence fails.
                    precipitation.clear();precipitation['overflow']=None
            values={
                'temp2':number(fields,'airTemperature','K',lambda v:v-273.15,(-65,55)),
                'dew':number(fields,'dewpointTemperature','K',lambda v:v-273.15,(-80,50)),
                'rh2':number(fields,'relativeHumidity','%',limits=(0,100)),
                'wind':number(fields,'windSpeed','m/s',lambda v:v*3.6,(0,220)),
                'winddir':number(fields,'windDirection','deg',limits=(0,360)),
                'slp':number(fields,'pressureReducedToMeanSeaLevel','Pa',lambda v:v/100,(850,1100)),
                'cloud':number(fields,'cloudCoverTotal','%',limits=(0,100)),
                'visibility':number(fields,'horizontalVisibility','m',limits=(0,150000)),
                'gust':number(fields,'maximumWindGustSpeed','m/s',lambda v:v*3.6,(0,300)),
                'snowDepth':number(fields,'totalSnowDepth','m',lambda v:v*100,(0,1500)),
            }
            report_period=freezing_report_period(properties)
            if report_period is not None:values['freezingPrecipitationReportMinutes']=report_period
            ph=phase(field('presentWeather'))
            if ph is not None:values['phase']=ph;values['strong']=int('HEAVY' in str(field('presentWeather')).upper())
            # BUFR symbolic present weather, not past weather or nearby fog.
            weather=re.sub(r'[_-]+',' ',str(field('presentWeather') or '').upper())
            if re.search(r'\bFOG\b',weather) and not any(s in weather for s in ('PAST','HOUR','DISTANCE','VICINITY','NOT AT','NO FOG','FOG FREE')):
                values['fog']=1
                # Only affirmative present-weather codes establish observed rime.
                # A negative air temperature is not evidence that rime formed.
                if re.search(r'\b(?:FOG(?: OR ICE FOG)?[, ]+(?:IS )?DEPOSITING RIME|FREEZING FOG)\b',weather):
                    values['fogRime']=1
            v={k:v for k,v in values.items() if v is not None}
            if not v:continue
            key=(identity,time); row=rows.setdefault(key,dict(id=identity,name=str(field('stationOrSiteName') or identity).strip(),lon=round(lon,5),lat=round(lat,5),height=round(h,1),time=time,values={}))
            gust=gust_evidence(properties,fields.get('maximumWindGustSpeed')) if 'gust' in v else {}
            heights=wind_sensor_evidence(properties,fields,gust)
            merge_observation_row(row,v,gust,heights)
        except (KeyError,TypeError,ValueError,OverflowError):continue
    return list(rows.values())

def current_field_sites(rows, now, field):
    """Treat exact coordinate/elevation aliases as one observation site."""
    by_id = {}
    for row in rows:
        if now - 75*60 <= row['time'] <= now and field in row['values']:
            old = by_id.get(row['id'])
            if old is None or row['time'] > old['time']:
                by_id[row['id']] = row
    by_site = {}
    for row in by_id.values():
        key = (row['lon'], row['lat'], row['height'])
        old = by_site.get(key)
        if old is None or row['time'] > old['time']:
            by_site[key] = row
    return list(by_site.values())


def spatial_grid(rows, now):
    import numpy as np
    from scipy.spatial import cKDTree
    grid=dict(west=5.5,south=47.,step=.02,nx=481,ny=411,scale=.1,missing=-32768)
    x,y=np.meshgrid(grid['west']+np.arange(grid['nx'])*grid['step'],grid['south']+np.arange(grid['ny'])*grid['step'])
    # ETOPO is only a coarse terrain check, not a high-resolution elevation model.
    src=Path('assets/geography.js').read_text();geo=json.loads(src[src.index('{'):src.rindex('}')+1])['terrain']
    z=np.frombuffer(base64.b64decode(geo['values']),dtype='<i2').reshape(geo['height'],geo['width'])
    ix=np.rint((x-geo['west'])/geo['step']).astype(int);iy=np.rint((geo['north']-y)/geo['step']).astype(int)
    height=z[iy,ix].ravel();pts=np.column_stack((x.ravel()*70,y.ravel()*111))
    fields={};times={};wind_heights={}
    for key,limit in [('temp2',45),('wind',45),('cloud',65)]:
        a=current_field_sites(rows, now, key);out=np.full(len(pts),-32768,dtype='<i2')
        if key=='wind':
            # Describe the actual available station pool, not each pixel.
            # Do not silently drop >40% of coverage or call mixed heights
            # 10 m. The existing model RUC +0 field remains the 10-m map.
            hs=[r.get('windSensorHeightsM',{}).get('wind') for r in a]
            known=[h for h in hs if h is not None]
            wind_heights=dict(stations=len(a),known=len(known))
            if known:wind_heights.update(minM=min(known),maxM=max(known))
        if len(a)>=2:
            d,i=cKDTree([(r['lon']*70,r['lat']*111) for r in a]).query(pts,k=min(12,len(a)))
            vals=np.array([r['values'][key] for r in a])[i];dh=np.abs(np.array([r['height'] for r in a])[i]-height[:,None]);valid=(d<=limit)
            if key!='cloud':valid&=dh<=250
            weights=np.where(valid,1/(4+d*d+(0 if key=='cloud' else (dh/35)**2)),0)
            good=(valid.sum(axis=1)>=2)&(np.where(valid,d,np.inf).min(axis=1)<=25)
            out[good]=np.rint((vals*weights).sum(axis=1)[good]/weights.sum(axis=1)[good]*10).astype('<i2')
            times[key]=min(r['time'] for r in a)
        fields[key]=base64.b64encode(out.tobytes()).decode()
    return dict(grid,fields=fields,times=times,windHeightProvenance=wind_heights)

def retain_report(delivery, now):
    if not now-30*3600<=delivery<=now:return False
    if delivery>=now-95*60 or int(delivery)%3600==0:return True
    # Snow-depth observations are often carried in the main morning reports
    # rather than the precisely hourly delivery files (e.g. 05:55 UTC for
    # a 06:00 UTC observation). Preserve these windows beyond the fast feed.
    t=dt.datetime.fromtimestamp(delivery,UTC)
    return (t.hour in (5,6) and t.minute<=15) or (t.hour in (4,5) and t.minute>=50)


def observation_packet(rows, now, grid, precipitation=None):
    # The field is additive provenance, not a meteorological reading. Set it
    # only in this producer, whose decoder requires the explicit BUFR 2 m
    # descriptor. Legacy surface consumers continue to read schema 1.
    packet=dict(schema=1,product='DWD-SYNOP-observations',generated=now,
                temperatureSensorHeightM=2,rows=rows,grid=grid)
    if precipitation is not None and 'overflow' not in precipitation and len(precipitation)<=GAUGE_MAX_ROWS:
        packet['stationPrecipitation']=dict(schema=1,product='DWD-SYNOP-station-water-equivalent',amountUnit='mm',quality='unverified-national-SYNOP',warningEligible=False,records=gauge_records(precipitation))
    return packet


def bounded_optional_precipitation(packet, decoded_limit=GAUGE_DECODED_LIMIT, gzip_limit=GAUGE_GZIP_LIMIT):
    # Fail open on optional metadata, retain original weather/archives. Probe
    # the real JSON/gzip format without retaining giant encoded buffers. The
    # existing station archive readers have 80MiB decoded and 12MiB gzip caps.
    if 'stationPrecipitation' not in packet:return packet,'absent'
    legacy={k:v for k,v in packet.items() if k!='stationPrecipitation'}
    if len(packet['rows'])>80000:return legacy,'omitted-count-limit'
    try:
        import zlib
        compressor=zlib.compressobj(9,zlib.DEFLATED,31);decoded=compressed=0;pending=bytearray()
        for part in json.JSONEncoder(separators=(',',':'),allow_nan=False).iterencode(packet):
            chunk=part.encode('utf-8');decoded+=len(chunk)
            if decoded>=decoded_limit:return legacy,'omitted-decoded-limit'
            pending.extend(chunk)
            if len(pending)>=65536:
                compressed+=len(compressor.compress(pending));pending.clear()
                if compressed>=gzip_limit:return legacy,'omitted-gzip-limit'
        compressed+=len(compressor.compress(pending))+len(compressor.flush())
        if compressed>=gzip_limit:return legacy,'omitted-gzip-limit'
        return packet,'included'
    except Exception:return legacy,'omitted-error'


def main():
    now=int(dt.datetime.now(UTC).timestamp())
    listing=read(ROOT).decode();files=[]
    for p in re.findall(r'href="([^"]+\.geojson\.gz)"',listing):
        m=re.search(r'_(\d{14})_',p)
        if not m:continue
        t=dt.datetime.strptime(m[1],'%Y%m%d%H%M%S').replace(tzinfo=UTC).timestamp()
        if retain_report(t,now):files.append((t,p))
    def get(item):
        try:
            raw=read(ROOT+item[1]);retrieved=int(dt.datetime.now(UTC).timestamp());evidence={}
            batch=decode(json.loads(gzip.decompress(raw)),now,precipitation=evidence)
            for v in evidence.values():
                if v is not None:v.update(sourceFile=item[1],retrievedAt=retrieved)
            return batch,evidence
        except Exception as e:print('SYNOP',item[1],str(e)[:100],flush=True);return [],{}
    rows={};precipitation={}
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        for batch,evidence in pool.map(get,files):
            if 'overflow' in evidence or len(precipitation)+len(evidence)>GAUGE_MAX_ROWS:
                precipitation.clear();precipitation['overflow']=None
            elif 'overflow' not in precipitation:merge_gauge_evidence(precipitation,evidence)
            for r in batch:
                key=(r['id'],r['time'])
                if key in rows:merge_observation_row(rows[key],r['values'],r.get('gustEvidence'),r.get('windSensorHeightsM'))
                else:rows[key]=r
    if not any(now-75*60<=r['time']<=now and 'temp2' in r['values'] for r in rows.values()):raise RuntimeError('No fresh SYNOP temperatures')
    # Publish hourly history and recent subhourly measurements; the date is
    # observation time, not BUFR delivery time. No model data in this packet.
    decoded=list(rows.values())
    data=observation_packet(decoded,now,spatial_grid(decoded,now),precipitation)
    data,gauge_status=bounded_optional_precipitation(data);print('SYNOP station precipitation evidence',gauge_status,flush=True)
    path=Path('data/surface-observations.json.gz');path.parent.mkdir(exist_ok=True)
    with gzip.open(path,'wt',encoding='utf-8') as f:json.dump(data,f,separators=(',',':'),allow_nan=False)
    print(len(rows),'observations',path.stat().st_size,'bytes',flush=True)

if __name__=='__main__':main()
