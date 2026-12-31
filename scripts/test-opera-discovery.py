"""Replay official OPERA hourly source listings around the 2026-12-31 outage.

The listings were captured after recovery; LastModified gates each object
to the original failed import time. No network or data publication in CI.
"""
import datetime as dt
import gzip
import base64
import importlib.util
from pathlib import Path
import urllib.parse
import xml.etree.ElementTree as ET
from unittest.mock import patch

here = Path(__file__).parent
spec = importlib.util.spec_from_file_location('opera', here/'ingest-opera-radar.py')
opera = importlib.util.module_from_spec(spec)
spec.loader.exec_module(opera)
fixtures = here/'fixtures/opera-discovery-20261231'
UTC = dt.timezone.utc

def utc(day, hour, minute, second=0):
    return dt.datetime(2026,12,30 if day==30 else 31,hour,minute,second,tzinfo=UTC)

def actual_listing(url, now):
    query = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
    prefix = query['prefix'][0]
    bucket = url.split('?')[0]
    assert query == {'list-type':['2'],'prefix':[prefix]}
    index = opera.BUCKETS.index(bucket)
    day = '2026-12-30' if '20261230' in prefix else '2026-12-31'
    hour = prefix[-2:]
    root = ET.fromstring(gzip.decompress(base64.b64decode((fixtures/f'list-{index}-{day}-{hour}.xml.gz.b64').read_text().strip(),validate=True)))
    assert root.findtext('{*}IsTruncated')=='false'
    for item in root.findall('{*}Contents'):
        published = dt.datetime.fromisoformat(item.findtext('{*}LastModified').replace('Z','+00:00'))
        if published > now:
            root.remove(item)
    return ET.tostring(root)

expected_key='2026/12/30/OPERA/COMP/OPERA@20261230T2345@0@RATE.h5'
for bucket in opera.BUCKETS:
    for now in (utc(31,0,6,5),utc(31,0,11,23)):
        with patch.object(opera,'get',side_effect=lambda u: actual_listing(u,now)) as get:
            assert opera.candidates(bucket,now)[0]==(utc(30,23,45),expected_key)
            assert get.call_count==2
            assert len({call.args[0] for call in get.call_args_list})==2
    now=utc(31,0,17,45)
    with patch.object(opera,'get',side_effect=lambda u: actual_listing(u,now)):
        assert opera.candidates(bucket,now)[0][0]==utc(31,0,0)

bucket=opera.BUCKETS[0]; now=utc(31,0,6,5)
def xml(keys=(),truncated='false',token=''):
    r=ET.Element('ListBucketResult')
    ET.SubElement(r,'IsTruncated').text=truncated
    if token: ET.SubElement(r,'NextContinuationToken').text=token
    for key in keys: ET.SubElement(ET.SubElement(r,'Contents'),'Key').text=key
    return ET.tostring(r)

def key(time):
    return time.strftime('%Y/%m/%d/OPERA/COMP/OPERA@%Y%m%dT%H%M@0@RATE.h5')

# Partial failed latest hour does not mask an independent valid older hour.
with patch.object(opera,'get',side_effect=[OSError('source failure'),xml([expected_key])]):
    assert opera.candidates(bucket,now)==[(utc(30,23,45),expected_key)]
# No silently partial listing, repeated tokens or unbounded requests.
for pages in ([xml([expected_key],'true')], [xml([expected_key],'true','dup'),xml([], 'true','dup')],
              [xml([expected_key],'true','a'),xml([],'true','b'),xml([],'true','c')]):
    with patch.object(opera,'get',side_effect=pages) as get:
        try: opera.listing_keys(bucket,'unused')
        except ValueError: pass
        else: raise AssertionError('partial listing accepted')
        assert get.call_count==len(pages)
with patch.object(opera,'get',side_effect=[xml([]),xml([expected_key],'true','next/+='),
                                           xml([expected_key,key(utc(30,23,30))])]) as get:
    assert opera.candidates(bucket,now)==[(utc(30,23,45),expected_key)]
    assert urllib.parse.parse_qs(urllib.parse.urlsplit(get.call_args.args[0]).query)['continuation-token']==['next/+=']
# Same UTC hour: one request, exact 35-minute bound, no future/malformed/non-RATE.
now=utc(31,0,50)
with patch.object(opera,'get',return_value=xml([key(utc(31,0,15)),key(utc(31,0,14)),key(utc(31,0,55)),
    '2026/12/31/OPERA/COMP/OPERA@20261231T0BAD@0@RATE.h5',
    key(utc(31,0,30)).replace('RATE','DBZH')])) as get:
    assert opera.candidates(bucket,now)==[(utc(31,0,15),key(utc(31,0,15)))]
    assert get.call_count==1
print('OPERA: four causal source-outage replays, recovery, bounded pages, malformed/future/old, independent hourly failure and dedup pass')
