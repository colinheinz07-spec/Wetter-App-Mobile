// WetterNah approved SVG package 1.0-reference; original code IDs unchanged.
(function(root){
// Candidate port of WetterNah_Symbolpaket.zip renderer.py. Existing codes
// remain the integration keys; approved asset IDs are presentation only.
'use strict';
const registry=Object.freeze({"clear":{"label":"Wolkenlos","kind":"clear","level":1,"warning":false},"fair":{"label":"Heiter","kind":"cloud","level":1,"warning":false},"partly":{"label":"Leicht bewölkt","kind":"cloud","level":1,"warning":false},"cloudy":{"label":"Wolkig","kind":"cloud","level":1,"warning":false},"mostly":{"label":"Stark bewölkt","kind":"cloud","level":1,"warning":false},"overcast":{"label":"Bedeckt","kind":"cloud","level":1,"warning":false},"rain_1":{"label":"Leichter Regen","kind":"rain","level":1,"warning":false},"rain_2":{"label":"Mäßiger Regen","kind":"rain","level":2,"warning":false},"rain_3":{"label":"Kräftiger Regen","kind":"rain","level":3,"warning":false},"rain_4":{"label":"Starker Regen","kind":"rain","level":4,"warning":false},"rain_5":{"label":"Ergiebiger Regen","kind":"rain","level":5,"warning":false},"drizzle_1":{"label":"Leichter Nieselregen","kind":"drizzle","level":1,"warning":false},"drizzle_2":{"label":"Mäßiger Nieselregen","kind":"drizzle","level":2,"warning":false},"drizzle_3":{"label":"Starker Nieselregen","kind":"drizzle","level":3,"warning":false},"snow_1":{"label":"Leichter Schneefall","kind":"snow","level":1,"warning":false},"snow_2":{"label":"Mäßiger Schneefall","kind":"snow","level":2,"warning":false},"snow_3":{"label":"Kräftiger Schneefall","kind":"snow","level":3,"warning":false},"snow_4":{"label":"Starker Schneefall","kind":"snow","level":4,"warning":false},"snow_5":{"label":"Sehr starker Schneefall","kind":"snow","level":5,"warning":false},"sleet_1":{"label":"Leichter Schneeregen","kind":"sleet","level":1,"warning":false},"sleet_2":{"label":"Mäßiger Schneeregen","kind":"sleet","level":2,"warning":false},"sleet_3":{"label":"Kräftiger Schneeregen","kind":"sleet","level":3,"warning":false},"sleet_4":{"label":"Starker Schneeregen","kind":"sleet","level":4,"warning":false},"rainshower_1":{"label":"Leichte Regenschauer","kind":"rain","level":1,"warning":false},"rainshower_2":{"label":"Mäßige Regenschauer","kind":"rain","level":2,"warning":false},"rainshower_3":{"label":"Kräftige Regenschauer","kind":"rain","level":3,"warning":false},"rainshower_4":{"label":"Starke Regenschauer","kind":"rain","level":4,"warning":false},"snowshower_1":{"label":"Leichte Schneeschauer","kind":"snow","level":1,"warning":false},"snowshower_2":{"label":"Mäßige Schneeschauer","kind":"snow","level":2,"warning":false},"snowshower_3":{"label":"Kräftige Schneeschauer","kind":"snow","level":3,"warning":false},"snowshower_4":{"label":"Starke Schneeschauer","kind":"snow","level":4,"warning":false},"sleetshower_1":{"label":"Leichte Schneeregenschauer","kind":"sleet","level":1,"warning":false},"sleetshower_2":{"label":"Mäßige Schneeregenschauer","kind":"sleet","level":2,"warning":false},"sleetshower_3":{"label":"Kräftige Schneeregenschauer","kind":"sleet","level":3,"warning":false},"sleetshower_4":{"label":"Starke Schneeregenschauer","kind":"sleet","level":4,"warning":false},"thunder_1":{"label":"Gewitter","kind":"thunder","level":1,"warning":false},"thunder_2":{"label":"Kräftige Gewitter","kind":"thunder","level":2,"warning":false},"thunder_3":{"label":"Schwere Gewitter","kind":"thunder","level":3,"warning":true},"thunder_4":{"label":"Sehr schwere Gewitter","kind":"thunder","level":4,"warning":true},"thunder_5":{"label":"Extreme Gewitter","kind":"thunder","level":5,"warning":true},"thundershower_1":{"label":"Gewitterschauer","kind":"thunder","level":1,"warning":false},"thundershower_2":{"label":"Kräftige Gewitterschauer","kind":"thunder","level":2,"warning":false},"thundershower_3":{"label":"Schwere Gewitterschauer","kind":"thunder","level":3,"warning":true},"thundershower_4":{"label":"Sehr schwere Gewitterschauer","kind":"thunder","level":4,"warning":true},"thundershower_5":{"label":"Extreme Gewitterschauer","kind":"thunder","level":5,"warning":true},"haze":{"label":"Dunst","kind":"haze","level":1,"warning":false},"fair_haze":{"label":"Heiter und dunstig","kind":"haze","level":1,"warning":false},"cloudy_haze":{"label":"Wolkig und dunstig","kind":"haze","level":1,"warning":false},"fog":{"label":"Nebel","kind":"fog","level":1,"warning":false},"densefog":{"label":"Dichter Nebel","kind":"fog","level":2,"warning":false},"sunfog":{"label":"Sonne und Nebel","kind":"fog","level":1,"warning":false},"cloudfog":{"label":"Wolkig mit Nebel","kind":"highfog","level":1,"warning":false},"highfog":{"label":"Hochnebel","kind":"highfog","level":2,"warning":false},"freezingfog":{"label":"Gefrierender Nebel","kind":"freezingfog","level":2,"warning":true},"freezingrain":{"label":"Gefrierender Regen","kind":"freezingrain","level":3,"warning":true},"freezingdrizzle":{"label":"Gefrierender Nieselregen","kind":"freezingdrizzle","level":2,"warning":true}});
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const finite=Number.isFinite;
const config=Object.freeze({minCloud:.48,maxCloud:1.05,clearD:37,coveredD:24,smallSun:1,largeSun:.72,amountDisplayRate:3});
// Meteorological phase/rate/level are input, never inferred from shape size.
function layout({sky='none',cloud=NaN,eventFraction=NaN,amount=NaN,hours=NaN,clearFraction=NaN,kind='cloud',cloudGrade=NaN}={}){
 const opens=(sky==='day'||sky==='night')&&!(finite(cloud)&&cloud>=98)&&!(finite(clearFraction)&&clearFraction<=0);
 const extent=finite(eventFraction)?clamp(eventFraction):NaN;
 const amountWeight=finite(amount)&&amount>=0&&finite(hours)&&hours>0?clamp(1-Math.exp(-amount/(hours*config.amountDisplayRate))):NaN;
 const evidence=[extent,amountWeight].filter(finite);
 let dominance=kind==='cloud'?clamp(finite(cloud)?cloud/100:finite(cloudGrade)?cloudGrade:.5):finite(extent)&&finite(amountWeight)?Math.max(extent,.30*extent+.70*amountWeight):Math.max(0,...evidence);
 if(kind!=='cloud'&&finite(clearFraction))dominance=Math.max(dominance,(1-clamp(clearFraction))*.8);
 if(kind!=='cloud'&&!evidence.length)dominance=finite(cloud)?clamp(cloud/100):.5;
 if(!opens)dominance=1;
 const size=config.minCloud+(config.maxCloud-config.minCloud)*dominance;
 const d=config.clearD+(config.coveredD-config.clearD)*dominance;
 return {body:opens?sky:'none',scale:size,x:opens?99-d/Math.SQRT2:80,y:opens?43+d/Math.SQRT2:60,sunScale:config.smallSun+(config.largeSun-config.smallSun)*dominance,dominance};
}
const cloudPath='M-39 25 C-65 25 -64 -10 -40 -12 C-35 -37 2 -38 12 -15 C40 -27 65 25 37 25Z';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>Math.round(x*100)/100;
function celestial(body,pure,scale){
 if(body==='none')return '';
 let content;if(body==='day')content='<circle r="28" fill="#ffce4d" stroke="#e9ad30" stroke-width="1"/>'+Array.from({length:8},(_,i)=>i*45).filter(a=>pure||![180,225].includes(a)).map(a=>`<path class="wx-sun-ray" data-angle="${a}" d="M0 -34 V-41" transform="rotate(${a})" stroke="#f4b936" stroke-width="3.5" stroke-linecap="round"/>`).join('');
 else content='<path d="M0 -31 A32 32 0 1 0 28 20 A30 30 0 0 1 0 -31Z" fill="#f8dfa0" stroke="#d7b972" stroke-width="1"/><path d="M29 -26 V-14 M23 -20 H35" stroke="#a9bfdc" stroke-width="2.5"/>';
 return `<g class="wx-${body==='day'?'sun':'moon'}" transform="translate(${pure?'80 65':'99 43'}) scale(${pure?1:num(scale)})">${content}</g>`;
}
function triangle(x,y,kind){return `<g class="wx-${kind}-warning" transform="translate(${num(x)} ${num(y)})"><polygon points="13,0 26,22.51666 0,22.51666" fill="white" stroke="#d52229" stroke-width="3" stroke-linejoin="round"/><path d="M13 7 V13" stroke="#151515" stroke-width="2.6" stroke-linecap="round"/><circle cx="13" cy="17.5" r="1.4" fill="#151515"/></g>`;}
const positions=n=>({1:[0],2:[-22,22],3:[-26,0,26],4:[-36,-12,12,36],5:[-40,-20,0,20,40]})[n]||[];
function drop(x,y,drizzle=false,scale=1){return `<g transform="translate(${num(x)} ${num(y)}) scale(${scale})">${drizzle?'<circle class="wx-drizzle" cy="-4" r="3" fill="#4eaaf0" stroke="#2376ad" stroke-width=".7"/><circle cy="6" r="3" fill="#4eaaf0" stroke="#2376ad" stroke-width=".7"/>':'<path class="wx-drop" d="M0 -8 Q-11 5 0 10 Q11 5 0 -8Z" fill="#4eaaf0" stroke="#2376ad" stroke-width=".7"/>'}</g>`;}
function flake(x,y,scale=1){return `<g class="wx-flake" transform="translate(${num(x)} ${num(y)}) scale(${scale})">${[0,60,120].map(a=>`<path d="M0 -10 V10 M-4 -6 L0 -3 L4 -6 M-4 6 L0 3 L4 6" transform="rotate(${a})" stroke="#4d86ad" stroke-width="3.6" fill="none"/><path d="M0 -10 V10 M-4 -6 L0 -3 L4 -6 M-4 6 L0 3 L4 6" transform="rotate(${a})" stroke="#8acbfa" stroke-width="1.8" fill="none"/>`).join('')}</g>`;}
function precip(kind,level,thunder=false){
 if(!['rain','drizzle','snow','sleet','freezingrain','freezingdrizzle'].includes(kind))return '';
 const count=clamp(Math.round(level),1,5),xs=positions(count),row=thunder?32:43;
 if(kind==='sleet'){
  const n=Math.min(4,count);
  // In a single thundercloud the central bolt owns x=-22..18; keep
  // drops left and flakes right even at tier 4 and within the viewBox.
  if(thunder)return Array.from({length:n},(_,i)=>drop(-39,30+i*13,false,.65)+flake(39,30+i*13,.65)).join('');
  const pts=n===1?[[0,43]]:Array.from({length:n},(_,i)=>[i%2===0?-10:10,37+Math.floor(i/2)*20]);
  return pts.map(([x,y])=>drop(x-25,y,false,n>=3?.78:1)).join('')+pts.map(([x,y])=>flake(x+25,y,n>=3?.75:1)).join('');
 }
 // A lightning stroke stays within the SAME cloud; rain is balanced around
 // it and is governed by supplied precip intensity, not storm L level.
 if(thunder)return xs.map((_,i)=>[i%2===0?-39:39,32+Math.floor(i/2)*17]).map(([x,y])=>kind==='snow'?flake(x,y,.76):drop(x,y,kind.includes('drizzle'),.78)).join('');
 return xs.map(x=>kind==='snow'?flake(x,row):drop(x,row,kind.includes('drizzle'))).join('');
}
function windsock(level,standalone=false){return `<g class="wx-windsock" data-wind-level="${level}" transform="${standalone?'translate(52 25) scale(2.2)':'translate(128 10) scale(.8)'}"><path d="M4 8V34" stroke="#62778c" stroke-width="2.6" stroke-linecap="round"/><path class="wx-windsock-flag" d="M5 9L25 14L20 23L5 18Z" fill="${level===1?'#ffffff':'#d51f32'}" stroke="${level===1?'#536579':'#8c1523'}" stroke-width="1.6"/></g>`;}
function compose(assetId,input={},label='',tooltip=''){
 const a=registry[assetId];if(!a)return '';
 const kind=a.kind,storm=kind==='thunder',fog=['haze','fog','highfog','freezingfog'].includes(kind),pure=kind==='clear';
 const sky=pure?(input.sky==='night'?'night':'day'):(assetId==='overcast'?'none':input.sky||'none');
 const forced=assetId==='overcast'?{...input,cloud:100}:input;
 const p=layout({...forced,kind,sky,cloudGrade:({fair:.2,partly:.45,cloudy:.65,mostly:.9})[assetId]});
 const warning=a.warning||storm&&Number.isInteger(input.stormLevel)&&input.stormLevel>=3;
 const weatherCloud=!pure&&!['fog','haze','freezingfog'].includes(kind);
 let body=celestial(pure?sky:p.body,pure,p.sunScale);
 if(weatherCloud){
  const color=storm?(a.level>=5?'#3d4c65':a.level>=3?'#596b85':'#8191a8'):assetId==='overcast'?'#8998ac':assetId==='mostly'?'#94a4b8':'#a8b7c9';
  body+=`<g class="wx-cloud-group" transform="translate(${num(p.x)} ${num(p.y)}) scale(${num(p.scale)})"><path class="wx-cloud" d="${cloudPath}" fill="${color}" stroke="#cbd8e7" stroke-width="1.2"/>`;
  if(storm)body+='<path class="wx-bolt" d="M-5 12 L-22 40 H-6 L-15 65 L18 33 H2 L10 12Z" fill="#ffce3d" stroke="#d29d2d" stroke-width=".8"/>';
  body+=precip(storm?input.precipKind:kind,storm?input.precipTier:a.level,storm)+'</g>';
 }
 if(fog){const lines=kind==='haze'?2:a.level>=2?5:3;const width=clamp(p.scale,.48,1.05)*80;body+=Array.from({length:lines},(_,i)=>`<path class="wx-fog" d="M${num(80-width/2+i%2*4)} ${65+i*10} H${num(80+width/2-i%2*4)}" stroke="#a4b3c4" stroke-width="4" stroke-linecap="round"/>`).join('');}
 if(warning){const tx=weatherCloud?Math.max(4,p.x-39*p.scale-19):12,ty=weatherCloud?Math.max(4,p.y-12*p.scale-19):42;body+=triangle(tx,ty,storm?'storm':'ice');}
 if(Number.isInteger(input.windLevel)&&input.windLevel>=1&&input.windLevel<=5)body+=windsock(input.windLevel);
 return `<svg class="weather-symbol" viewBox="0 0 160 145" role="img" aria-label="${escape(label||a.label)}" data-asset="${assetId}" xmlns="http://www.w3.org/2000/svg"><title>${escape(tooltip||label||a.label)}</title><g data-dominance="${num(p.dominance)}">${body}</g></svg>`;
}



// Legacy keys remain stable. These are _presentation_ defaults for old
// consumers without explicit phase/tier metadata, never new model codes.
const map={
 '01_sonnig':'clear','02_heiter':'fair','03_leicht_bewoelkt':'partly','04_wolkig':'cloudy','05_stark_bewoelkt':'mostly','06_bedeckt':'overcast','07_klare_nacht':'clear','08_nachts_leicht_bewoelkt':'fair','09_nachts_wolkig':'cloudy','10_nachts_bedeckt':'overcast',
 '11_regen_1':'rain_1','12_regen_2':'rain_1','13_regen_3':'rain_2','14_regen_4':'rain_4','15_regen_5':'rain_5','16_schauer_1':'rainshower_1','17_schauer_2':'rainshower_2','18_schauer_3':'rainshower_3','19_schauer_nacht':'rainshower_1',
 '20_schnee_1':'snow_1','21_schnee_2':'snow_1','22_schnee_3':'snow_2','23_schnee_4':'snow_4','24_schnee_5':'snow_5','25_schneeschauer_1':'snowshower_1','26_schneeschauer_2':'snowshower_3','27_schneeschauer_nacht':'snowshower_1',
 '28_schneeregen_1':'sleet_1','29_schneeregen_2':'sleet_2','30_schneeregen_3':'sleet_4','31_graupel':'overcast','32_hagel':'overcast','33_gefrierender_regen':'freezingrain','34_nur_gewitter':'thunder_1','35_gewitterregen':'thunder_1','36_starkes_gewitter':'thunder_1','37_sturm_symbol':null,'38_regen_sturm':'rain_2','39_schnee_sturm':'snow_3','40_gewitter_sturm':'thunder_1',
 '41_dunst':'haze','42_leichter_nebel':'fog','43_nebel':'fog','44_dichter_nebel':'densefog','45_sonne_nebel':'sunfog','46_mond_nebel':'sunfog','47_hochnebel':'highfog','48_nebel_regen':'rain_2','49_nebel_schnee':'snow_2',
 '50_schneegewitter':'thunder_1','51_schneegewitter_kraeftig':'thunder_1','52_schneegewitter_nacht':'thundershower_1','53_schneegewitter_schauer':'thundershower_1','54_gewitterregenschauer_tag':'thundershower_1','55_gewitterregenschauer_nacht':'thundershower_1','56_gewitter_nacht':'thunder_1','57_gewitter_schneeregen':'thunder_1',
 '58_schneeregenschauer_tag':'sleetshower_1','59_schneeregenschauer_nacht':'sleetshower_2','60_nebel_aufloesend':'sunfog','61_sonne_dichter_nebel':'sunfog','62_nebel_niesel':'drizzle_1','63_nebel_schnee_nacht':'snow_2','64_schneefall_nacht':'snow_1','65_regen_nacht':'rain_1','66_gefrierender_nebel':'freezingfog','67_schneegewitter_sturm':'thunder_1','68_schneeregen_sturm':'sleet_2','69_niederschlag_unbestimmt':null
};
function registeredAsset(w){
 if(!w||!Object.hasOwn(map,w.icon)||w.phaseUnavailable)return null;
 const base=map[w.icon],phase=w.phase==='mixed_interval'?w.representativePhase:w.phase;
 if(Number.isInteger(w.cloudGrade)&&w.cloudGrade>=0&&w.cloudGrade<=5&&base&&['clear','cloud'].includes(registry[base].kind))return ['clear','fair','partly','cloudy','mostly','overcast'][w.cloudGrade];
 if(base==='haze'&&Number.isFinite(w.graphic?.cloud)&&w.graphic.sky!=='none')return w.graphic.cloud<30?'fair_haze':w.graphic.cloud<85?'cloudy_haze':base;
 if(base==='fog'&&Number.isFinite(w.graphic?.cloud)&&w.graphic.sky!=='none')return w.graphic.cloud<30?'sunfog':w.graphic.cloud<85?'cloudfog':base;
 // A temporal switch may be rendered in the representative supported phase,
 // but must never become simultaneous sleet. No known representative ->
 // technical data status, not invented precipitation.
 if(w.phase==='mixed_interval'&&!['rain','snow','drizzle'].includes(phase))return null;
 const tier=Number.isInteger(w.representativeIntensity??w.intensity)?Math.max(1,Math.min(5,w.representativeIntensity??w.intensity)):null;
 const shower=w.showers??/schauer/.test(w.icon);
 if(['rain','snow','mixed','drizzle'].includes(phase)&&tier!==null){
  if(phase==='drizzle')return `drizzle_${Math.min(3,tier)}`;
  const kind=phase==='mixed'?'sleet':phase;
  return `${kind}${shower?'shower':''}_${Math.min(shower||kind==='sleet'?4:5,tier)}`;
 }
 if(phase==='freezing_drizzle')return 'freezingdrizzle';
 if(phase==='freezing')return 'freezingrain';
 if(base&&registry[base].kind==='thunder'&&Number.isInteger(w.stormLevel)&&w.stormLevel>=1&&w.stormLevel<=5)return `${shower?'thundershower':'thunder'}_${w.stormLevel}`;
 return base;
}



const labels=Object.freeze({"01_sonnig":"Sonnig","02_heiter":"Heiter","03_leicht_bewoelkt":"Leicht bewölkt","04_wolkig":"Wolkig","05_stark_bewoelkt":"Stark bewölkt","06_bedeckt":"Bedeckt","07_klare_nacht":"Klare Nacht","08_nachts_leicht_bewoelkt":"Leicht bewölkt (Nacht)","09_nachts_wolkig":"Wolkig (Nacht)","10_nachts_bedeckt":"Bedeckt (Nacht)","11_regen_1":"Einzelne Tropfen","12_regen_2":"Leichter Regen","13_regen_3":"Mäßiger Regen","14_regen_4":"Starker Regen","15_regen_5":"Ergiebiger Regen","16_schauer_1":"Leichter Schauer","17_schauer_2":"Mäßiger Schauer","18_schauer_3":"Kräftiger Schauer","19_schauer_nacht":"Regenschauer (Nacht)","20_schnee_1":"Einzelne Flocken","21_schnee_2":"Leichter Schneefall","22_schnee_3":"Mäßiger Schneefall","23_schnee_4":"Starker Schneefall","24_schnee_5":"Ergiebiger Schneefall","25_schneeschauer_1":"Leichter Schneeschauer","26_schneeschauer_2":"Kräftiger Schneeschauer","27_schneeschauer_nacht":"Schneeschauer (Nacht)","28_schneeregen_1":"Leichter Schneeregen","29_schneeregen_2":"Mäßiger Schneeregen","30_schneeregen_3":"Starker Schneeregen","31_graupel":"Graupel / Eiskörner","32_hagel":"Hagel","69_niederschlag_unbestimmt":"Phasendaten fehlen","33_gefrierender_regen":"Gefrierender Regen","34_nur_gewitter":"Gewitter","35_gewitterregen":"Gewitter mit Regen","36_starkes_gewitter":"Starkes Gewitter","37_sturm_symbol":"Sturm-Zusatzsymbol","38_regen_sturm":"Regen + Sturm","39_schnee_sturm":"Schnee + Sturm","40_gewitter_sturm":"Gewitter + Sturm","41_dunst":"Dunst","42_leichter_nebel":"Leichter Nebel","43_nebel":"Nebel","44_dichter_nebel":"Dichter Nebel","45_sonne_nebel":"Sonne + Nebel","46_mond_nebel":"Mond + Nebel","47_hochnebel":"Hochnebel","48_nebel_regen":"Nebel + Regen","49_nebel_schnee":"Nebel + Schnee","50_schneegewitter":"Schneegewitter","51_schneegewitter_kraeftig":"Kräftiges Schneegewitter","52_schneegewitter_nacht":"Schneegewitter (Nacht)","53_schneegewitter_schauer":"Schneegewitter-Schauer","54_gewitterregenschauer_tag":"Gewitterschauer (Tag)","55_gewitterregenschauer_nacht":"Gewitterschauer (Nacht)","56_gewitter_nacht":"Gewitter (Nacht)","57_gewitter_schneeregen":"Gewitter mit Schneeregen","58_schneeregenschauer_tag":"Schneeregenschauer (Tag)","59_schneeregenschauer_nacht":"Schneeregenschauer (Nacht)","60_nebel_aufloesend":"Auflösender Nebel","61_sonne_dichter_nebel":"Sonne mit dichtem Nebel","62_nebel_niesel":"Nebel mit Nieselregen","63_nebel_schnee_nacht":"Nebel und Schnee (Nacht)","64_schneefall_nacht":"Schneefall (Nacht)","65_regen_nacht":"Regen (Nacht)","66_gefrierender_nebel":"Gefrierender Nebel","67_schneegewitter_sturm":"Schneegewitter + Sturm","68_schneeregen_sturm":"Schneeregen + Sturm"});
function render(key,label='',tooltip='',windLevel,stormLevel=0,detail={}){
 if(!Object.hasOwn(map,key))return '';
 const w={...detail,icon:key,stormLevel:Number.isInteger(detail.stormLevel)?detail.stormLevel:stormLevel};
 const assets=registeredAsset(w),wind=windLevel===undefined?(/sturm/.test(key)?2:0):Number.isInteger(windLevel)&&windLevel>=1&&windLevel<=5?windLevel:0;
 if(!assets&&key==='69_niederschlag_unbestimmt'){
  // The legacy technical status code already exists. Reuse the approved
  // cloud shape; neutral grey interval marks are neither drops nor flakes.
  // Keep the 56 meteorological assets and every classification unchanged.
  const graphic=detail.graphic||{},p=layout({...graphic,kind:'unknown',sky:'none'});
  const marks='<path class="wx-precip-neutral" d="M-23 42v8 M0 42v8 M23 42v8" stroke="#a8b7c9" stroke-width="4" stroke-linecap="round"/>';
  const body=`<g class="wx-cloud-group" transform="translate(${num(p.x)} ${num(p.y)}) scale(${num(p.scale)})"><path class="wx-cloud" d="${cloudPath}" fill="#a8b7c9" stroke="#cbd8e7" stroke-width="1.2"/>${marks}</g>`+(wind?windsock(wind):'')+(stormLevel>=3?triangle(12,35,'storm'):'');
  return `<svg class="weather-symbol" viewBox="0 0 160 145" role="img" aria-label="${escape(label||'Niederschlag · Art nicht sicher bestimmbar')}" data-weather-icon="${key}" xmlns="http://www.w3.org/2000/svg"><title>${escape(tooltip||label||'Niederschlag · Art nicht sicher bestimmbar')}</title>${body}</svg>`;
 }
 if(!assets){if(!wind&&!(stormLevel>=3))return '';const body=(wind?windsock(wind,true):'')+(stormLevel>=3?triangle(12,35,'storm'):'');return `<svg class="weather-symbol" viewBox="0 0 160 145" role="img" aria-label="${escape(label||labels[key])}" data-weather-icon="${key}" xmlns="http://www.w3.org/2000/svg"><title>${escape(tooltip||label||labels[key])}</title>${body}</svg>`;}
 const graphic=detail.graphic||{},legacyNight=/nacht|mond/.test(key),dryAsset=registry[assets].kind==='clear'||registry[assets].kind==='cloud';
 const sky=registry[assets].kind==='clear'?graphic.astronomicalBody??graphic.sky??(legacyNight?'night':'day'):graphic.sky??(dryAsset&&assets!=='overcast'?(legacyNight?'night':'day'):'none');
 const fogKind=['fog','haze','highfog','freezingfog'].includes(registry[assets].kind),thunder=registry[assets].kind==='thunder';const svg=compose(assets,{...graphic,...(fogKind&&Number.isFinite(graphic.fogFraction)?{eventFraction:graphic.fogFraction}:thunder&&Number.isFinite(graphic.stormFraction)?{eventFraction:Math.max(Number.isFinite(graphic.eventFraction)?graphic.eventFraction:0,graphic.stormFraction)}:{}),sky,precipKind:detail.precipKind,precipTier:detail.precipTier,stormLevel:w.stormLevel,windLevel:wind},label||labels[key],tooltip||label||labels[key]);
 // A concrete storm warning may coincide with a different representative
 // condition. Retain the warning as a separate graphic marker, never claim
 // an unverified storm just to get a lightning symbol.
 const decorated=stormLevel>=3&&!/wx-(?:ice|storm)-warning/.test(svg)?svg.replace('</svg>',triangle(8,12,'storm')+'</svg>'):svg;
 return decorated.replace(' data-asset=',` data-weather-icon="${key}" data-asset=`);
}
root.WeatherIcons=Object.freeze({render,keys:Object.freeze(Object.keys(map)),assetKeys:Object.freeze(Object.keys(registry)),registeredAsset,layout,compose});

})(globalThis);
