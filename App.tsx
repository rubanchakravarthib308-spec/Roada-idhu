import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Keyboard, Linking, PermissionsAndroid, Platform, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { Detector, demoRide, diagnosticReport, distanceMeters, impactPrice, protestTotal, report, tariffBand, validFix, verticalAcceleration } from './src/detector';
import type { Fix, Impact, Ride, Sensitivity } from './src/detector';
import { nativeRecorder, type NativeStatus } from './src/nativeRecorder';
import { classifyImpact, compareRoutes, type CompareRide } from './src/evidence';
import { RouteTrace } from './src/RouteTrace';
import { startRideDecision } from './src/startGate';
import { MapCard, type MapPoint } from './src/MapCard';

const STORAGE = 'tn-road-impact:rides:v1';
const PROFILE_STORAGE='roada-vehicle-profile:v1';
type Phase = 'idle' | 'starting' | 'recording' | 'saving';
type Session = { id: string; start: number; detector: Detector; location: Fix | null; distance: number;
  impacts: Impact[]; subscriptions: Array<{remove():void}>; lastDisplay: number; sampleCount: number; dropped: number; sensitivity: Sensitivity; route?: Fix[]; routeTruncated?:boolean; setupKey?:string|null; stableMount:boolean };
const colors = { bg:'#F2F2F7', ink:'#1C1C1E', soft:'#636366', accent:'#007AFF', card:'#FFFFFF', muted:'#E5E5EA' };
const en = {
  title:'ROADA IDHU?', subtitle:'Voice of the road', language:'தமிழ்', intro:'Every jolt tells a story.',
  safety:'Passenger-operated only. Start and stop safely when parked. Never aim for potholes. Keep the phone securely mounted and still; holding it may absorb jolts. On Android, use the visible ride notification to stop. On iOS, leaving the app ends the ride.',
  standard:'Standard sensitivity', sensitive:'Higher sensitivity (trial)', sensitivityHint:'Higher sensitivity may flag more bumps and false positives. Select before starting.', awake:'Screen stays awake during recording on this device. Leaving the app or locking ends a foreground ride.',
  privacy:'Ride data is stored on-device, not uploaded by the app. No login or ads. Location sharing is optional.',
  start:'Start ride', stop:'Stop & save', demo:'Try sample ride', history:'Ride history', empty:'No saved rides yet.',
  recording:'Ride recording', starting:'Waiting for permissions…', saving:'Saving…', status:'Suspected jolts',
  distance:'Distance', score:'Satirical total', warning:'Suspected impacts, not verified potholes. This is not an official invoice or compensation claim.',
  sample:'SYNTHETIC SAMPLE', show:'Open ride', remove:'Delete', share:'Share summary', shareLocation:'Share with GPS',
  confirm:'Mark as user-verified', undo:'Undo verification', back:'Back', location:'GPS points', accuracy:'Accuracy',
  official:'Official complaint portal', govt:'External official service; no report is submitted by this app.',
  unavailable:'Motion sensors unavailable.', denied:'Location and motion permissions are required for recording.',
  storageError:'Could not save or load ride history. Try again.', fail:'Could not begin recording.',
  noGps:'Waiting for accurate moving GPS', ready:'GPS ready', live:'LIVE • EXPERIMENTAL', review:'Review each impact only after parking.',
  yes:'Delete ride', cancel:'Cancel', confirmDelete:'This removes the saved ride from this device.', gpsWarning:'Include exact impact coordinates in the share? The recipient may learn where you travelled.', proceed:'Share',
};
const ta: typeof en = {
  title:'ரோடா இது?', subtitle:'சாலையின் குரல்', language:'English', intro:'ஒவ்வொரு அதிர்வும் ஒரு கதை சொல்கிறது.',
  safety:'பயணி மட்டுமே இயக்கவும். வாகனத்தை நிறுத்தி தொடங்கவும், முடிக்கவும். குழிகளை நோக்கிச் செல்ல வேண்டாம். கைப்பேசியை அசையாமல் பாதுகாப்பாகப் பொருத்தவும். Android-ல் பயண அறிவிப்பைப் பயன்படுத்தி நிறுத்தவும்; iOS-ல் செயலியை விட்டு வெளியேறினால் பதிவு நிற்கும்.',
  standard:'இயல்பான உணர்திறன்', sensitive:'அதிக உணர்திறன் (சோதனை)', sensitivityHint:'அதிக உணர்திறன் கூடுதல் அதிர்வுகளையும் தவறாகப் பதிவு செய்யலாம். தொடங்கும் முன் தேர்வு செய்யவும்.', awake:'பதிவின்போது திரை அணையாது. கைமுறையாகத் திரையைப் பூட்டினாலோ செயலியை விட்டு வெளியேறினாலோ பயணம் சேமிக்கப்படும்.',
  privacy:'பயணத் தரவு கைப்பேசியில் சேமிக்கப்படும்; செயலி அதை இணையத்தில் பதிவேற்றாது. கணக்கு, விளம்பரம் இல்லை. இடப் பகிர்வு விருப்பத்திற்குரியது.',
  start:'பயணத்தைத் தொடங்கு', stop:'நிறுத்தி சேமி', demo:'மாதிரி பயணம்', history:'பயண வரலாறு', empty:'சேமித்த பயணம் இல்லை.',
  recording:'பயணம் பதிவு செய்யப்படுகிறது', starting:'அனுமதிகளுக்காக காத்திருக்கிறது…', saving:'சேமிக்கிறது…', status:'சந்தேக அதிர்வுகள்',
  distance:'தூரம்', score:'நகைச்சுவைத் தொகை', warning:'பதிவான அதிர்வுகள் உறுதியான குழிகள் அல்ல. இது அரசு ரசீதோ இழப்பீட்டு கோரிக்கையோ அல்ல.',
  sample:'செயற்கை மாதிரி', show:'பயணத்தைத் திற', remove:'நீக்கு', share:'சுருக்கத்தைப் பகிர்', shareLocation:'GPS உடன் பகிர்',
  confirm:'பயனர் உறுதிப்படுத்தினார்', undo:'உறுதியை ரத்து செய்', back:'பின்செல்', location:'GPS இடங்கள்', accuracy:'துல்லியம்',
  official:'அரசு புகார் இணையதளம்', govt:'இது அரசு இணையதள இணைப்பு மட்டுமே. செயலி புகாரை அனுப்பாது.',
  unavailable:'இயக்க உணரிகள் கிடைக்கவில்லை.', denied:'இடம் மற்றும் இயக்க அனுமதி தேவை.',
  storageError:'பயண வரலாற்றை சேமிக்கவோ திறக்கவோ முடியவில்லை.', fail:'பதிவை தொடங்க முடியவில்லை.',
  noGps:'சரியான GPS மற்றும் இயக்கத்திற்காக காத்திருக்கிறது', ready:'GPS தயார்', live:'நேரடி • சோதனை', review:'வாகனத்தை நிறுத்திய பின் ஒவ்வொரு அதிர்வையும் சரிபார்க்கவும்.',
  yes:'பயணத்தை நீக்கு', cancel:'ரத்து', confirmDelete:'இந்தப் பயணம் கைப்பேசியிலிருந்து நீக்கப்படும்.', gpsWarning:'சரியான இடங்களைப் பகிரவா? பெறுநருக்கு உங்கள் பயண இடம் தெரியலாம்.', proceed:'பகிர்',
};
const labels = { minor:['Minor','சிறிய'],major:['Major','பெரிய'],mid:['Mid','நடுத்தரம்'],high:['High','அதிகம்'],severe:['Severe','கடுமையான'] };
const readFix = (f: Location.LocationObject): Fix => ({t:f.timestamp,latitude:f.coords.latitude,longitude:f.coords.longitude,
  accuracy:f.coords.accuracy ?? Infinity,speed:f.coords.speed == null || f.coords.speed < 0 ? null : f.coords.speed});

function Button({label,onPress,secondary=false,disabled=false}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.secondary,disabled&&{opacity:.5},pressed&&{opacity:.8}]}>
    <Text style={[s.buttonText,secondary&&{color:colors.ink}]}>{label}</Text></Pressable>;
}
function RideKeepAwake() {
  useKeepAwake('roada-active-ride', {suppressDeactivateWarnings:true});
  return null;
}
export default function App() {
  const [tamil,setTamil] = useState(true);
  const [sensitivity,setSensitivity] = useState<Sensitivity>('standard');
  const [recordRoute,setRecordRoute]=useState(false);
  const [stableMount,setStableMount]=useState(false);
  const [setup,setSetup]=useState('');
  const [vehicleType,setVehicleType]=useState<'car'|'bike'|'other'>('car');
  const [profileLoaded,setProfileLoaded]=useState(false);
  const [tab,setTab]=useState<'ride'|'history'>('ride');
  const [mapEnabled,setMapEnabled]=useState(false);
  const [mapBusy,setMapBusy]=useState(false);
  const [mapPosition,setMapPosition]=useState<MapPoint|null>(null);
  const mapAllowed=useRef(false);

  const [nativeMode,setNativeMode]=useState(false);
  const [nativePending,setNativePending]=useState(false);
  const nativeBusy=useRef(false);const nativeTransition=useRef(false);const lastNativeError=useRef('');const foreground=useRef(AppState.currentState==='active');
  const t = tamil ? ta : en;
  const [phase,setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const [rides,setRides] = useState<Ride[]>([]);
  const historyRef = useRef<Ride[]>([]);
  const [loaded,setLoaded] = useState(false);
  const [current,setCurrent] = useState<Ride|null>(null);
  const [metrics,setMetrics] = useState({distance:0,count:0,total:0,gps:false,samples:0,routePoints:0,speedKmh:null as number|null});
  const session = useRef<Session|null>(null);
  const mounted = useRef(true);
  const persist = async (next: Ride[]) => {
    await AsyncStorage.setItem(STORAGE,JSON.stringify(next));
    historyRef.current=next; if(mounted.current)setRides(next);
  };
  const changePhase = (p:Phase)=>{phaseRef.current=p;if(mounted.current)setPhase(p);};
  useEffect(()=>{
    mounted.current=true;
    AsyncStorage.getItem(PROFILE_STORAGE).then(raw=>{
      if(raw&&mounted.current){const v=JSON.parse(raw);if(typeof v.label==='string')setSetup(v.label.slice(0,80));if(['car','bike','other'].includes(v.type))setVehicleType(v.type);}
    }).catch(()=>{}).finally(()=>{if(mounted.current)setProfileLoaded(true)});
    AsyncStorage.getItem(STORAGE).then(data=>{
      if(!mounted.current)return;
      if(data){const parsed:unknown=JSON.parse(data);
        if(!Array.isArray(parsed))throw Error('Invalid ride storage');
        historyRef.current=parsed as Ride[];setRides(historyRef.current);}
      setLoaded(true);
    }).catch(()=>Alert.alert('Storage',en.storageError));
    return ()=>{mounted.current=false;session.current?.subscriptions.forEach(sub=>sub.remove());session.current=null;};
  },[]);
  useEffect(()=>{if(profileLoaded){const timer=setTimeout(()=>void AsyncStorage.setItem(PROFILE_STORAGE,JSON.stringify({label:setup.slice(0,80),type:vehicleType})).catch(()=>{}),300);return()=>clearTimeout(timer);}},[setup,vehicleType,profileLoaded]);
  const finish = async () => {
    if(nativeMode&&nativeRecorder){try{changePhase('saving');await nativeRecorder.stopRide();}catch(e){changePhase('recording');Alert.alert(t.fail,String(e));}return;}
    const x=session.current;
    if(!x || phaseRef.current!=='recording')return;
    changePhase('saving');session.current=null;x.subscriptions.forEach(sub=>sub.remove());
    const ride:Ride={id:x.id,start:x.start,end:Date.now(),distance:x.distance,impacts:[...x.impacts],demo:false,sensitivity:x.sensitivity,pricingVersion:'v3',route:x.route,routeTruncated:x.routeTruncated,setupKey:x.setupKey,stableMount:x.stableMount};
    if(mounted.current)setCurrent(ride);setTab('history');
    try{await persist([ride,...historyRef.current].slice(0,50));}
    catch{Alert.alert('Storage',t.storageError);}
    finally{changePhase('idle');}
  };
  // Native recorder owns background sampling. JS polls only when visible; completed
  // ride is imported exactly once and acknowledged only after a durable local save.
  const syncNative=async()=>{
    if(!nativeRecorder||!loaded||nativeBusy.current||nativeTransition.current||!foreground.current)return;
    nativeBusy.current=true;
    try{
      const status=JSON.parse(await nativeRecorder.getStatus()) as NativeStatus;
      if(status.recording||status.starting){
        setNativeMode(true);setNativePending(true);
        if(phaseRef.current!=='saving')changePhase(status.recording?'recording':'starting');
        if(mapAllowed.current&&status.position)setMapPosition(status.position);
        setMetrics({distance:status.distance??0,count:status.count??0,total:status.total??0,gps:status.gps??false,samples:status.samples??0,routePoints:status.routePoints??0,speedKmh:typeof status.speedKmh==='number'&&Number.isFinite(status.speedKmh)&&status.speedKmh>=0?status.speedKmh:null});
        return;
      }
      const raw=await nativeRecorder.readCompletedRide();
      if(raw){
        setNativeMode(true);setNativePending(true);changePhase('saving');
        const item=JSON.parse(raw) as Ride;
        if(!item.id||!Array.isArray(item.impacts))throw Error('Invalid recovered ride');
        const existing=historyRef.current.find(r=>r.id===item.id);
        const ride=existing??{...item,impacts:item.impacts.map(i=>{
          const e=i.motionWindow;
          const decision=e&&Number.isFinite(e.speedDeltaMs)&&Number.isFinite(e.bearingDeltaDeg)?classifyImpact(e):{cause:'unknown' as const,reason:'insufficient evidence'};
          return {...i,cause:decision.cause,causeReason:decision.reason};
        })};
        if(!existing)await persist([ride,...historyRef.current].slice(0,50));
        await nativeRecorder.ackCompletedRide(item.id);setCurrent(ride);setTab('history');setNativePending(false);changePhase('idle');
      }else if(!session.current){setNativePending(false);if(phaseRef.current!=='idle')changePhase('idle');}
      if(status.error&&status.error!==lastNativeError.current){lastNativeError.current=status.error;Alert.alert(t.fail,status.error);}
    }catch(e){setNativePending(true);changePhase('saving');const msg=String(e);if(lastNativeError.current!==msg){lastNativeError.current=msg;Alert.alert(t.storageError,msg);}}
    finally{nativeBusy.current=false;}
  };
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      foreground.current=state==='active';
      if(state!=='active'&&phaseRef.current==='recording'&&session.current)void finish();
      if(state==='active')void syncNative();
    });
    const interval=setInterval(()=>void syncNative(),700);
    if(loaded)void syncNative();
    return ()=>{sub.remove();clearInterval(interval)};
  },[loaded,tamil,nativeMode]);
  const start = async () => {
    if(!loaded || nativePending || nativeBusy.current || phaseRef.current!=='idle')return;
    Keyboard.dismiss();changePhase('starting');setCurrent(null);
    let x: Session|null=null;
    nativeTransition.current=true;
    try {
      const setupKey=stableMount&&setup.trim()?vehicleType+'|'+setup.trim().slice(0,80).toLowerCase()+'|mounted|'+sensitivity:null;
      if(nativeRecorder){
        let permissionChanged=false;
        let location=await Location.getForegroundPermissionsAsync();
        if(!location.granted){
          permissionChanged=true;
          location=await Location.requestForegroundPermissionsAsync();
        }
        if(!location.granted)throw Error(t.denied);
        if(location.android?.accuracy==='coarse')throw Error(tamil?'துல்லியமான இட அனுமதி தேவை.':'Enable precise location for ride recording.');
        if(Platform.OS==='android'&&Number(Platform.Version)>=33){
          const perm=PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
          if(!await PermissionsAndroid.check(perm)){
            permissionChanged=true;
            const result=await PermissionsAndroid.request(perm);
            if(result!==PermissionsAndroid.RESULTS.GRANTED)throw Error(tamil?'பதிவு அறிவிப்புக்கு அனுமதி தேவை.':'Notification permission is required for visible background recording.');
          }
        }
        // Never launch the service in a permission-dialog transition. One
        // explicit second tap after initial grants is safer than auto-start.
        const decision=startRideDecision(permissionChanged,AppState.currentState??null);
        if(decision==='retap'){
          changePhase('idle');setNativePending(false);
          Alert.alert(tamil?'அனுமதிகள் தயார்':'Permissions ready',tamil?'சரி அழுத்தி பயணத்தை மீண்டும் தொடங்கவும்.':'Tap OK, then Start ride again.');
          return;
        }
        if(decision==='not-active')throw Error(tamil?'செயலியைத் திறந்து மீண்டும் தொடங்கவும்.':'Open ROADA IDHU, then tap Start ride again.');
        lastNativeError.current='';setNativeMode(true);setNativePending(true);
        await nativeRecorder.startRide('ride-'+Date.now(),sensitivity,recordRoute,stableMount,setupKey);
        return;
      }
      setNativeMode(false);
      if(!await DeviceMotion.isAvailableAsync())throw Error(t.unavailable);
      const motion=await DeviceMotion.requestPermissionsAsync();
      const location=await Location.requestForegroundPermissionsAsync();
      if(!motion.granted || !location.granted)throw Error(t.denied);
      if(AppState.currentState!=='active')throw Error(t.fail);
      const now=Date.now();
      x={id:'ride-'+now,start:now,detector:new Detector(sensitivity),location:null,distance:0,
        impacts:[],subscriptions:[],lastDisplay:0,sampleCount:0,dropped:0,sensitivity,route:recordRoute?[]:undefined,setupKey,stableMount};
      const active=x;session.current=active;
      const gpsSub=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,distanceInterval:3,timeInterval:1000},f=>{
        if(session.current!==active)return;
        const prior=active.location,next=readFix(f),now=Date.now();
        if(!validFix(next,now)){active.location=null;return;}
        if(mapAllowed.current)setMapPosition({latitude:next.latitude,longitude:next.longitude,accuracy:next.accuracy});
        if(prior && validFix(prior,next.t) && next.t>prior.t && (prior.speed??0)>=1.5 && (next.speed??0)>=1.5) {
          const meters=distanceMeters(prior,next);
          if(meters>=3 && meters<200)active.distance+=meters;
        }
        active.location=next;
        if(active.route&&(next.speed??0)>=1.5){if(active.route.length<4000)active.route.push(next);else active.routeTruncated=true;}
      });
      if(!mounted.current || session.current!==active || AppState.currentState!=='active'){gpsSub.remove();throw Error(t.fail);}
      active.subscriptions.push(gpsSub);
      DeviceMotion.setUpdateInterval(20);
      const motionSub=DeviceMotion.addListener(sample=>{
        if(session.current!==active || phaseRef.current!=='recording')return;
        const now=Date.now();
        const vertical=sample.acceleration?verticalAcceleration(sample.acceleration,sample.accelerationIncludingGravity):null;
        if(vertical===null){active.dropped++;return;}
        active.sampleCount++;
        const event=active.detector.process(now,vertical,active.location);
        if(event)active.impacts.push({...event,cause:'unknown'});
        if(event || now-active.lastDisplay>=250){active.lastDisplay=now;
          setMetrics({distance:active.distance,count:active.impacts.length,total:protestTotal(active.impacts,'v3'),
            gps:validFix(active.location,now)&&(active.location.speed??0)>=1.5,samples:active.sampleCount,routePoints:active.route?.length??0,speedKmh:validFix(active.location,now)&&typeof active.location.speed==='number'&&active.location.speed>=0?active.location.speed*3.6:null});}
      });
      active.subscriptions.push(motionSub);setMetrics({distance:0,count:0,total:0,gps:false,samples:0,routePoints:0,speedKmh:null as number|null});changePhase('recording');
    }catch(error){x?.subscriptions.forEach(sub=>sub.remove());session.current=null;changePhase('idle');
      setNativePending(false);Alert.alert(t.fail,error instanceof Error?error.message:t.fail);}
    finally{nativeTransition.current=false;}
  };
  const share = async (ride:Ride, locations:boolean)=> {
    try{await Share.share({message:report(ride,tamil,locations)});}
    catch{Alert.alert(t.fail);}
  };
  const updateImpact = async (index:number)=>{
    if(!current || current.demo || phaseRef.current!=='idle')return;
    const next={...current,impacts:current.impacts.map((i,idx)=>idx===index?{...i,confirmed:!i.confirmed}:i)};
    try{await persist(historyRef.current.map(r=>r.id===next.id?next:r));setCurrent(next);}
    catch{Alert.alert('Storage',t.storageError);}
  };
  const remove = (ride:Ride)=>Alert.alert(t.yes,t.confirmDelete,[
    {text:t.cancel,style:'cancel'},{text:t.remove,style:'destructive',onPress:()=>void persist(historyRef.current.filter(r=>r.id!==ride.id))
      .then(()=>{if(current?.id===ride.id)setCurrent(null);}).catch(()=>Alert.alert('Storage',t.storageError))}]);
  const disableMap=()=>{mapAllowed.current=false;setMapEnabled(false);setMapPosition(null);};
  const enableMap=()=>{
    Alert.alert(tamil?'இணைய வரைபடம்':'Online map',tamil?'உங்கள் வரைபடப் பகுதி OpenStreetMap-க்கு அனுப்பப்படும். பயணப் பாதை சாதனத்தில் இருக்கும்.':'Map tiles request your visible area from OpenStreetMap. Exact saved routes and impact overlays stay on your device. You can turn the map off anytime.',[
      {text:t.cancel,style:'cancel'},
      {text:tamil?'திற':'Enable',onPress:()=>void (async()=>{
        if(current?.route?.length||current?.impacts.length){mapAllowed.current=true;setMapEnabled(true);return;}
        setMapBusy(true);
        try{
          let permission=await Location.getForegroundPermissionsAsync();
          if(!permission.granted)permission=await Location.requestForegroundPermissionsAsync();
          if(!permission.granted)throw Error(t.denied);
          mapAllowed.current=true;setMapEnabled(true);
          // One location read for the map; this does not start a ride.
          const cached=await Location.getLastKnownPositionAsync({maxAge:60000,requiredAccuracy:100});
          const fix=cached??await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),new Promise<never>((_,reject)=>setTimeout(()=>reject(Error('Location is still unavailable; try again outdoors.')),15000))]);
          if(!mapAllowed.current)return;
          setMapPosition({latitude:fix.coords.latitude,longitude:fix.coords.longitude,accuracy:fix.coords.accuracy??undefined});
        }catch(e){disableMap();Alert.alert(t.fail,e instanceof Error?e.message:String(e));}
        finally{setMapBusy(false);}
      })()}
    ]);
  };
  const markCause=(index:number,userCause:Impact['userCause'])=>{
    if(!current||current.demo||phaseRef.current!=='idle')return;
    const next={...current,impacts:current.impacts.map((i,j)=>index===j?{...i,userCause}:i)};
    void persist(historyRef.current.map(r=>r.id===next.id?next:r)).then(()=>setCurrent(next)).catch(()=>Alert.alert(t.storageError));
  };
  const observedChoices:[Impact['userCause'],string][]=[['road',tamil?'சாலை குறை':'Road defect'],['speed-breaker',tamil?'வேகத்தடை':'Speed breaker'],['manoeuvre',tamil?'வாகன இயக்கம்':'Manoeuvre'],['unknown',tamil?'தெரியவில்லை':'Unknown']];
  const causeLabel=(i:Impact)=>i.cause==='road-like'?(tamil?'சாலை போன்ற அதிர்வு':'Road-like impact'):i.cause==='manoeuvre-like'?(tamil?'வாகன இயக்கம் இருக்கலாம்':'Possible manoeuvre'):(tamil?'காரணம் தெரியவில்லை':'Cause unknown');
  const mapPoint=(i:Impact)=>Alert.alert(tamil?'வரைபடத்தில் திறக்கவா?':'Open external map?',tamil?'இந்த இடத்தை OpenStreetMap-க்கு அனுப்பும்.':'This opens the exact impact location in OpenStreetMap. No whole route is shared.',[
    {text:t.cancel,style:'cancel'},{text:tamil?'திற':'Open',onPress:()=>void Linking.openURL('https://www.openstreetmap.org/?mlat='+i.latitude.toFixed(5)+'&mlon='+i.longitude.toFixed(5)+'#map=18/'+i.latitude.toFixed(5)+'/'+i.longitude.toFixed(5)).catch(()=>Alert.alert(t.fail))}]);
  const toCompare=(r:Ride):CompareRide=>({id:r.id,demo:r.demo,distanceM:r.distance,setupKey:r.setupKey,track:r.routeTruncated?undefined:r.route,impacts:r.impacts,interrupted:r.interrupted});
  const comparable=React.useMemo(()=>{if(!current?.route||current.demo||current.interrupted||current.routeTruncated||!current.setupKey)return null;
    for(const prior of rides.filter(r=>r.id!==current.id&&r.end<current.start&&r.setupKey===current.setupKey).slice(0,12)){const result=compareRoutes(toCompare(prior),toCompare(current));if(result.comparable)return {prior,result};}return null;},[current,rides]);
  const value=(ride:Ride)=>'₹'+protestTotal(ride.impacts,ride.pricingVersion);
  const lang=tamil?1:0;
  return <SafeAreaView style={s.safe}>
    <StatusBar style="dark"/>
    {phase==='recording' && <RideKeepAwake/>}
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.top}><View><Text style={s.brand}>{t.title}</Text><Text style={s.sub}>{t.subtitle} · v0.3.1</Text></View>
      <Pressable accessibilityRole="button" onPress={()=>setTamil(!tamil)} style={s.lang}><Text style={s.strong}>{t.language}</Text></Pressable></View>
      {phase==='idle'&&<View style={s.segment}><Pressable onPress={()=>{setTab('ride');setCurrent(null)}} style={[s.seg,tab==='ride'&&s.segActive]}><Text style={s.strong}>{tamil?'பயணம்':'Ride'}</Text></Pressable><Pressable onPress={()=>{setTab('history');setCurrent(null)}} style={[s.seg,tab==='history'&&s.segActive]}><Text style={s.strong}>{t.history}</Text></Pressable></View>}
      {(phase!=='idle'||(tab==='ride'&&!current))&&<MapCard enabled={mapEnabled} position={mapPosition} speed={phase==='recording'?metrics.speedKmh:null} tamil={tamil} live={phase==='recording'} onEnable={enableMap} onDisable={disableMap} busy={mapBusy}/>}
      {phase!=='idle'?<View style={s.hero}><Text style={s.kicker}>{t.live}</Text>
        <Text style={s.head}>{phase==='starting'?t.starting:phase==='saving'?t.saving:t.recording}</Text>
        <Text style={s.big}>{metrics.count}</Text><Text style={s.onDark}>{t.status}</Text>
        <Text style={s.onDark}>{(metrics.distance/1000).toFixed(2)} km · ₹{metrics.total}</Text>
        <Text style={s.subDark}>{metrics.gps?t.ready:t.noGps} · {metrics.samples} samples</Text>
        <Text style={s.subDark}>{sensitivity==='sensitive'?t.sensitive:t.standard}</Text>
        {phase==='recording'&&<Text style={s.subDark}>{nativeMode?(tamil?'Android அறிவிப்புடன் பின்னணியில் பதிவு.':'Android recording runs with a visible notification even in other apps.'):t.awake}</Text>}
        <Text style={s.subDark}>{tamil?'வழித்தடப் புள்ளிகள்':'Route points'}: {metrics.routePoints}</Text>
        <Button label={t.stop} disabled={phase!=='recording'} onPress={()=>void finish()}/>
      </View>:current?<View style={s.card}><Button label={t.back} secondary onPress={()=>setCurrent(null)}/>
        {current.demo&&<Text style={s.badge}>{t.sample}</Text>}
        <Text style={s.heading}>{new Date(current.start).toLocaleDateString(tamil?'ta-IN':'en-IN')}</Text>
        <Text style={s.amount}>{value(current)}</Text><Text style={s.sub}>{t.score} · {current.impacts.length} {t.status}</Text>
        <Text style={s.small}>{t.warning}</Text><Text style={s.small}>{current.pricingVersion==='v3'?'v0.3: ₹5 / ₹10 / ₹15 / ₹25':'v0.1/0.2: ₹10 / ₹50 / ₹200'}</Text><Text style={s.small}>{t.review}</Text>
        {!current.demo&&<Text style={s.small}>{current.sensitivity==='sensitive'?t.sensitive:t.standard}</Text>}
        <Button label={t.share} onPress={()=>void share(current,false)}/>
        {!current.demo&&<Button label={tamil?'உணரித் தரவுச் சுருக்கம்':'Share sensor diagnostics (no GPS)'} secondary onPress={()=>void Share.share({message:diagnosticReport(current)}).catch(()=>Alert.alert(t.fail))}/>}
        {!current.demo&&<Button label={t.shareLocation} secondary onPress={()=>Alert.alert(t.shareLocation,t.gpsWarning,[{text:t.cancel,style:'cancel'},{text:t.proceed,onPress:()=>void share(current,true)}])}/>}
        {current.interrupted&&<Text style={s.small}>{tamil?'பதிவு இடையில் நிறுத்தப்பட்டது.':'Interrupted ride: last saved checkpoint recovered.'}</Text>}
        <View style={s.statRow}><View style={s.stat}><Text style={s.statValue}>{(current.distance/1000).toFixed(2)}</Text><Text style={s.small}>km</Text></View><View style={s.stat}><Text style={s.statValue}>{current.impacts.filter(i=>i.cause==='road-like').length}</Text><Text style={s.small}>{tamil?'சாலை போன்றவை':'Road-like'}</Text></View><View style={s.stat}><Text style={s.statValue}>{current.impacts.filter(i=>!i.cause||i.cause==='unknown').length}</Text><Text style={s.small}>{tamil?'தெரியவில்லை':'Unknown'}</Text></View></View>
        <Text style={s.heading}>{tamil?'பதிவு செய்த பாதை':'Saved route'}</Text>
        {!current.demo&&(current.route?.length||current.impacts.length)?<MapCard enabled={mapEnabled} position={null} route={current.route} impacts={current.impacts} tamil={tamil} onEnable={enableMap} onDisable={disableMap} busy={mapBusy}/>:null}
        {current.route&&current.route.length>1&&!mapEnabled?<RouteTrace route={current.route} impacts={current.impacts} tamil={tamil}/>:!current.route?.length?<Text style={s.small}>{tamil?'வழித்தடம் சேமிக்கப்படவில்லை.':'No route saved (older ride or opt-out).'}</Text>:null}
        {current.routeTruncated&&<Text style={s.small}>{tamil?'வழித்தட வரம்பு அடைந்தது.':'Route reached storage limit; excluded from comparison.'}</Text>}
        <Text style={s.heading}>{tamil?'முந்தைய பயண ஒப்பீடு':'Repeat route comparison'}</Text>
        {comparable?<><Text style={s.small}>{new Date(comparable.prior.start).toLocaleDateString()} · {Math.round(comparable.result.coverageB*100)}% matched</Text><Text style={s.statValue}>{comparable.result.roadLikePerKmA.toFixed(1)} → {comparable.result.roadLikePerKmB.toFixed(1)}</Text><Text style={s.small}>{tamil?'கி.மீ. ஒன்றுக்கு சந்தேக சாலை அதிர்வுகள்':'Suspected road-like events/km, not confirmed road condition. Zero does not prove smooth roads.'}</Text></>:<Text style={s.small}>{tamil?'அதே பாதையிலும் அதே வாகனத்திலும் இரண்டு முழு பதிவுகள் தேவை.':'Need two completed comparable routes: same setup, direction, speed and reliable GPS.'}</Text>}
        <Text style={s.heading}>{t.location}</Text>
        <Text style={s.small}>{tamil?'கைப்பேசி தரவால் வாகனக் கோளாறை உறுதி செய்ய முடியாது.':'No vehicle-fault diagnosis. Repeated vibrations on different roads may warrant checking the mount, tyres or suspension.'}</Text>
        {current.impacts.map((i,index)=><View key={index} style={s.impact}>
          <Text style={s.strong}>{index+1}. {labels[current.pricingVersion==='v3'?tariffBand(i.score):i.severity][lang]} · {i.score}/100 · ₹{impactPrice(i,current.pricingVersion)}</Text>
          <Text style={s.strong}>{causeLabel(i)}</Text>
          <Text style={s.small}>{tamil?'GPS வேகம்':'GPS speed'}: {typeof i.speed==='number'&&Number.isFinite(i.speed)?(i.speed*3.6).toFixed(1)+' km/h':(tamil?'பதிவு இல்லை':'not recorded')}{typeof i.gpsAgeMs==='number'?' · '+(i.gpsAgeMs/1000).toFixed(1)+' s old':''}</Text>
          <Text style={s.small}>{i.latitude.toFixed(5)}, {i.longitude.toFixed(5)} · ±{Math.round(i.accuracy)} m</Text>
          {i.userCause&&<Text style={s.small}>{tamil?'உங்கள் பார்வை':'Your observation'}: {i.userCause}</Text>}
          {!current.demo&&<><Text style={s.small}>{tamil?'உங்கள் பார்வை (நிறுத்திய பின்)':'Your observed cause (after parking)'}</Text><View style={s.row}>{observedChoices.map(([k,label])=><Pressable key={k} onPress={()=>markCause(index,k)} style={[s.chip,i.userCause===k&&s.chipSelected]}><Text style={[s.strong,i.userCause===k&&{color:'white'}]}>{label}</Text></Pressable>)}</View></>}
          {!current.demo&&<Button label={tamil?'வரைபடத்தில் திற':'Open in OpenStreetMap'} secondary onPress={()=>mapPoint(i)}/>}
          {!current.demo&&<Button label={i.confirmed?t.undo:t.confirm} secondary onPress={()=>void updateImpact(index)}/>}
        </View>)}
      </View>:<>
      {tab==='ride'&&<View style={s.hero}><View style={s.cardHeader}><View style={s.flex}><Text style={s.kicker}>{tamil?'பயண கட்டுப்பாடு':'RIDE CONTROL'}</Text><Text style={s.controlTitle}>{tamil?'பயணத்தைத் தொடங்கு':'Ready to ride?'}</Text></View><View style={s.localBadge}><Text style={s.localBadgeText}>{tamil?'தனிப்பட்டது':'PRIVATE'}</Text></View></View><Button disabled={!loaded||nativePending} label={t.start} onPress={()=>void start()}/><View style={s.segment}>
        <Pressable accessibilityRole="button" onPress={()=>setSensitivity('standard')} style={[s.seg,sensitivity==='standard'&&s.segActive]}><Text style={s.strong}>{tamil?'இயல்பு':'Standard'}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>setSensitivity('sensitive')} style={[s.seg,sensitivity==='sensitive'&&s.segActive]}><Text style={s.strong}>{tamil?'அதிகம்':'Higher (trial)'}</Text></Pressable></View>
        <Text style={s.subDark}>{t.sensitivityHint}</Text>
        <View style={s.toggle}><View style={s.flex}><Text style={s.strong}>{tamil?'வழித்தடத்தைச் சேமி':'Remember this route'}</Text><Text style={s.small}>{tamil?'சரியான GPS பாதை இந்த சாதனத்தில் மட்டுமே.':'Stores exact GPS path on this device for repeat comparisons.'}</Text></View><Switch accessibilityLabel="Remember route" value={recordRoute} onValueChange={setRecordRoute}/></View>
        <View style={s.toggle}><View style={s.flex}><Text style={s.strong}>{tamil?'பாதுகாப்பாகப் பொருத்திய கைப்பேசி':'Phone securely mounted'}</Text><Text style={s.small}>{tamil?'கையில் இருந்தால் காரணம் தெரியாது.':'Handheld motion will remain unknown.'}</Text></View><Switch accessibilityLabel="Phone securely mounted" value={stableMount} onValueChange={setStableMount}/></View>
        <View style={s.profile}><Text style={s.strong}>{tamil?'வாகனம்':'Vehicle profile'}</Text><View style={s.row}>
        {[['car',tamil?'கார்':'Car'],['bike',tamil?'பைக்':'Bike'],['other',tamil?'மற்றவை':'Other']].map(([k,label])=><Pressable key={k} style={[s.chip,vehicleType===k&&s.chipSelected]} onPress={()=>setVehicleType(k as 'car'|'bike'|'other')}><Text style={[s.strong,vehicleType===k&&{color:'white'}]}>{label}</Text></Pressable>)}</View>
        <TextInput accessibilityLabel="Vehicle and mount label" placeholder={tamil?'வாகனம் / பொருத்தும் இடம்':'Vehicle + mount label (e.g. Car 1)'} value={setup} maxLength={80} onChangeText={setSetup} style={s.input}/>
        <Text style={s.small}>{tamil?'சாதனத்தில் மட்டும் சேமிக்கப்படும்.':'Saved only on this phone. Same label for the same vehicle and mount; no registration number required.'}</Text></View>
        <Text style={s.small}>{nativeRecorder?(tamil?'Android பின்னணி பதிவு அறிவிப்புடன்.':'Android notification allows background recording; up to 4 hours.'):(tamil?'iOS / முன்னணி பதிவு மட்டும்.':'Foreground-only on this device.')}</Text>
        <Button label={t.demo} secondary onPress={()=>setCurrent({...demoRide(),pricingVersion:'v3'})}/></View>}
      {tab==='history'&&<View style={s.card}><Text style={s.heading}>{t.history}</Text>
        {rides.length===0&&<Text style={s.small}>{t.empty}</Text>}
        {rides.map(r=><View key={r.id} style={s.impact}><Text style={s.strong}>{new Date(r.start).toLocaleString(tamil?'ta-IN':'en-IN')}</Text>
          <Text style={s.small}>{r.impacts.length} · {(r.distance/1000).toFixed(2)} km · {value(r)}</Text>
          <View style={s.row}><Button label={t.show} secondary onPress={()=>setCurrent(r)}/><Button label={t.remove} secondary onPress={()=>remove(r)}/></View>
        </View>)}
      </View>}</>}
      <View style={s.card}><Text style={s.small}>{t.safety}</Text><Text style={s.small}>{t.warning}</Text><Text style={s.small}>{t.privacy}</Text>
        <Button label={t.official} secondary disabled={phase!=='idle'} onPress={()=>void Linking.openURL('https://cmhelpline.tnega.org/portal/en/home').catch(()=>Alert.alert(t.fail))}/>
        <Text style={s.small}>{t.govt}</Text></View>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.bg},page:{padding:16,paddingTop:32,gap:12,paddingBottom:40},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 brand:{fontSize:28,color:colors.ink,fontWeight:'800',letterSpacing:-1},sub:{color:colors.soft,fontSize:14,marginTop:4},lang:{borderRadius:25,paddingHorizontal:16,paddingVertical:12,backgroundColor:colors.muted},
 hero:{backgroundColor:colors.card,borderRadius:22,padding:16,gap:10},kicker:{color:colors.accent,fontSize:12,fontWeight:'700',letterSpacing:1},
 head:{fontSize:32,fontWeight:'800',color:colors.ink,lineHeight:40,letterSpacing:-1},big:{fontSize:58,fontWeight:'800',color:colors.accent},onDark:{fontSize:16,color:colors.ink,lineHeight:25},
 subDark:{color:colors.soft,fontSize:13},button:{backgroundColor:colors.accent,borderRadius:13,padding:14,alignItems:'center',minHeight:48},
 secondary:{backgroundColor:colors.muted},buttonText:{fontSize:15,fontWeight:'700',color:'#FFFFFF',textAlign:'center'},card:{backgroundColor:colors.card,padding:20,borderRadius:18,gap:12},
 heading:{color:colors.ink,fontSize:20,fontWeight:'800'},strong:{color:colors.ink,fontWeight:'700',fontSize:14},small:{color:colors.soft,fontSize:14,lineHeight:23},
 badge:{alignSelf:'flex-start',padding:8,backgroundColor:colors.accent,color:'#FFFFFF',fontWeight:'800'},amount:{fontSize:44,fontWeight:'900',color:colors.ink},
 liveHeader:{flexDirection:'row',alignItems:'center',gap:8},speedCircle:{width:76,height:76,borderRadius:38,borderWidth:3,borderColor:colors.accent,backgroundColor:'#F2F8FF',alignItems:'center',justifyContent:'center'},speedValue:{fontSize:26,fontWeight:'800',color:colors.ink},speedUnit:{fontSize:11,color:colors.soft,fontWeight:'600'},
 profile:{backgroundColor:colors.bg,borderRadius:14,padding:12,gap:8},cardHeader:{flexDirection:'row',alignItems:'center',gap:10},controlTitle:{fontSize:22,fontWeight:'800',color:colors.ink,letterSpacing:-.5},localBadge:{backgroundColor:'#E5F5EC',borderRadius:10,padding:7},localBadgeText:{fontSize:10,fontWeight:'800',color:'#237B45'},
 chip:{backgroundColor:colors.bg,paddingVertical:9,paddingHorizontal:10,borderRadius:12},chipSelected:{backgroundColor:colors.accent},segment:{flexDirection:'row',backgroundColor:colors.muted,borderRadius:12,padding:4},seg:{flex:1,padding:10,alignItems:'center'},segActive:{backgroundColor:'white',borderRadius:9,elevation:2},
 toggle:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.muted},flex:{flex:1},input:{backgroundColor:colors.bg,color:colors.ink,padding:12,borderRadius:12,fontSize:15},statRow:{flexDirection:'row',gap:6},stat:{flex:1,backgroundColor:colors.bg,borderRadius:12,padding:10},statValue:{fontSize:22,fontWeight:'800',color:colors.accent},
 impact:{borderTopColor:colors.muted,borderTopWidth:1,paddingVertical:12,gap:9},row:{flexDirection:'row',gap:10,flexWrap:'wrap'},
});
