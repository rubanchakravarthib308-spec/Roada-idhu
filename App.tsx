import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { Detector, demoRide, distanceMeters, protestTotal, report, validFix, verticalAcceleration } from './src/detector';
import type { Fix, Impact, Ride, Sensitivity } from './src/detector';

const STORAGE = 'tn-road-impact:rides:v1';
type Phase = 'idle' | 'starting' | 'recording' | 'saving';
type Session = { id: string; start: number; detector: Detector; location: Fix | null; distance: number;
  impacts: Impact[]; subscriptions: Array<{remove():void}>; lastDisplay: number; sampleCount: number; dropped: number; sensitivity: Sensitivity };
const colors = { bg:'#F4F4ED', ink:'#152C2B', soft:'#527267', accent:'#BFE45F', card:'#FFFFFF', muted:'#E5E8DE' };
const en = {
  title:'ROADA IDHU?', subtitle:'Voice of the road', language:'தமிழ்', intro:'Every jolt tells a story.',
  safety:'Passenger-operated only. Start and stop safely when parked. Never aim for potholes. Keep the phone securely mounted and still; holding it may absorb jolts. Recording stops if the app goes inactive.',
  standard:'Standard sensitivity', sensitive:'Higher sensitivity (trial)', sensitivityHint:'Higher sensitivity may flag more bumps and false positives. Select before starting.', awake:'Screen stays awake during recording. Manual lock or leaving the app ends and saves the ride.',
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
  safety:'பயணி மட்டுமே இயக்கவும். வாகனத்தை நிறுத்தி தொடங்கவும், முடிக்கவும். குழிகளை நோக்கிச் செல்ல வேண்டாம். கைப்பேசியை அசையாமல் பாதுகாப்பாகப் பொருத்தவும். செயலியை விட்டு வெளியேறினால் பதிவு நிற்கும்.',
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
const labels = { minor:['Minor','சிறிய'],major:['Major','பெரிய'],severe:['Severe','கடுமையான'] };
const readFix = (f: Location.LocationObject): Fix => ({t:f.timestamp,latitude:f.coords.latitude,longitude:f.coords.longitude,
  accuracy:f.coords.accuracy ?? Infinity,speed:f.coords.speed == null || f.coords.speed < 0 ? null : f.coords.speed});

function Button({label,onPress,secondary=false,disabled=false}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.secondary,disabled&&{opacity:.5},pressed&&{opacity:.8}]}>
    <Text style={s.buttonText}>{label}</Text></Pressable>;
}
function RideKeepAwake() {
  useKeepAwake('roada-active-ride', {suppressDeactivateWarnings:true});
  return null;
}
export default function App() {
  const [tamil,setTamil] = useState(true);
  const [sensitivity,setSensitivity] = useState<Sensitivity>('standard');
  const t = tamil ? ta : en;
  const [phase,setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const [rides,setRides] = useState<Ride[]>([]);
  const historyRef = useRef<Ride[]>([]);
  const [loaded,setLoaded] = useState(false);
  const [current,setCurrent] = useState<Ride|null>(null);
  const [metrics,setMetrics] = useState({distance:0,count:0,total:0,gps:false,samples:0});
  const session = useRef<Session|null>(null);
  const mounted = useRef(true);
  const persist = async (next: Ride[]) => {
    await AsyncStorage.setItem(STORAGE,JSON.stringify(next));
    historyRef.current=next; if(mounted.current)setRides(next);
  };
  const changePhase = (p:Phase)=>{phaseRef.current=p;if(mounted.current)setPhase(p);};
  useEffect(()=>{
    mounted.current=true;
    AsyncStorage.getItem(STORAGE).then(data=>{
      if(!mounted.current)return;
      if(data){const parsed:unknown=JSON.parse(data);
        if(!Array.isArray(parsed))throw Error('Invalid ride storage');
        historyRef.current=parsed as Ride[];setRides(historyRef.current);}
      setLoaded(true);
    }).catch(()=>Alert.alert('Storage',en.storageError));
    return ()=>{mounted.current=false;session.current?.subscriptions.forEach(sub=>sub.remove());session.current=null;};
  },[]);
  const finish = async () => {
    const x=session.current;
    if(!x || phaseRef.current!=='recording')return;
    changePhase('saving');session.current=null;x.subscriptions.forEach(sub=>sub.remove());
    const ride:Ride={id:x.id,start:x.start,end:Date.now(),distance:x.distance,impacts:[...x.impacts],demo:false,sensitivity:x.sensitivity};
    if(mounted.current)setCurrent(ride);
    try{await persist([ride,...historyRef.current].slice(0,50));}
    catch{Alert.alert('Storage',t.storageError);}
    finally{changePhase('idle');}
  };
  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{if(state!=='active'&&phaseRef.current==='recording')void finish();});
    return ()=>sub.remove();
  },[tamil]);
  const start = async () => {
    if(!loaded || phaseRef.current!=='idle')return;
    changePhase('starting');setCurrent(null);
    let x: Session|null=null;
    try {
      if(!await DeviceMotion.isAvailableAsync())throw Error(t.unavailable);
      const motion=await DeviceMotion.requestPermissionsAsync();
      const location=await Location.requestForegroundPermissionsAsync();
      if(!motion.granted || !location.granted)throw Error(t.denied);
      if(AppState.currentState!=='active')throw Error(t.fail);
      const now=Date.now();
      x={id:'ride-'+now,start:now,detector:new Detector(sensitivity),location:null,distance:0,
        impacts:[],subscriptions:[],lastDisplay:0,sampleCount:0,dropped:0,sensitivity};
      const active=x;session.current=active;
      const gpsSub=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,distanceInterval:3,timeInterval:1000},f=>{
        if(session.current!==active)return;
        const prior=active.location,next=readFix(f),now=Date.now();
        if(!validFix(next,now))return;
        if(prior && next.t>prior.t && next.t-prior.t<10000 && (next.speed??0)>=1.5) {
          const meters=distanceMeters(prior,next);
          if(meters>=3 && meters<200)active.distance+=meters;
        }
        active.location=next;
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
        if(event)active.impacts.push(event);
        if(event || now-active.lastDisplay>=250){active.lastDisplay=now;
          setMetrics({distance:active.distance,count:active.impacts.length,total:protestTotal(active.impacts),
            gps:validFix(active.location,now)&&(active.location.speed??0)>=1.5,samples:active.sampleCount});}
      });
      active.subscriptions.push(motionSub);setMetrics({distance:0,count:0,total:0,gps:false,samples:0});changePhase('recording');
    }catch(error){x?.subscriptions.forEach(sub=>sub.remove());session.current=null;changePhase('idle');
      Alert.alert(t.fail,error instanceof Error?error.message:t.fail);}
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
  const value=(ride:Ride)=>'₹'+protestTotal(ride.impacts);
  const lang=tamil?1:0;
  return <SafeAreaView style={s.safe}>
    <StatusBar style="dark"/>
    {phase==='recording' && <RideKeepAwake/>}
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.top}><View><Text style={s.brand}>{t.title}</Text><Text style={s.sub}>{t.subtitle}</Text></View>
      <Pressable accessibilityRole="button" onPress={()=>setTamil(!tamil)} style={s.lang}><Text style={s.strong}>{t.language}</Text></Pressable></View>
      {phase!=='idle'?<View style={s.hero}><Text style={s.kicker}>{t.live}</Text>
        <Text style={s.head}>{phase==='starting'?t.starting:phase==='saving'?t.saving:t.recording}</Text>
        <Text style={s.big}>{metrics.count}</Text><Text style={s.onDark}>{t.status}</Text>
        <Text style={s.onDark}>{(metrics.distance/1000).toFixed(2)} km · ₹{metrics.total}</Text>
        <Text style={s.subDark}>{metrics.gps?t.ready:t.noGps} · {metrics.samples} samples</Text>
        <Text style={s.subDark}>{sensitivity==='sensitive'?t.sensitive:t.standard}</Text>
        {phase==='recording'&&<Text style={s.subDark}>{t.awake}</Text>}
        <Button label={t.stop} disabled={phase!=='recording'} onPress={()=>void finish()}/>
      </View>:current?<View style={s.card}><Button label={t.back} secondary onPress={()=>setCurrent(null)}/>
        {current.demo&&<Text style={s.badge}>{t.sample}</Text>}
        <Text style={s.heading}>{new Date(current.start).toLocaleDateString(tamil?'ta-IN':'en-IN')}</Text>
        <Text style={s.amount}>{value(current)}</Text><Text style={s.sub}>{t.score} · {current.impacts.length} {t.status}</Text>
        <Text style={s.small}>{t.warning}</Text><Text style={s.small}>{t.review}</Text>
        {!current.demo&&<Text style={s.small}>{current.sensitivity==='sensitive'?t.sensitive:t.standard}</Text>}
        <Button label={t.share} onPress={()=>void share(current,false)}/>
        {!current.demo&&<Button label={t.shareLocation} secondary onPress={()=>Alert.alert(t.shareLocation,t.gpsWarning,[{text:t.cancel,style:'cancel'},{text:t.proceed,onPress:()=>void share(current,true)}])}/>}
        <Text style={s.heading}>{t.location}</Text>
        {current.impacts.map((i,index)=><View key={index} style={s.impact}>
          <Text style={s.strong}>{index+1}. {labels[i.severity][lang]} · {i.score}/100</Text>
          <Text style={s.small}>{i.latitude.toFixed(5)}, {i.longitude.toFixed(5)} · ±{Math.round(i.accuracy)} m</Text>
          {!current.demo&&<Button label={i.confirmed?t.undo:t.confirm} secondary onPress={()=>void updateImpact(index)}/>}
        </View>)}
      </View>:<>
      <View style={s.hero}><Text style={s.kicker}>TAMIL NADU · v0.2</Text><Text style={s.head}>{t.intro}</Text><Text style={s.onDark}>{t.privacy}</Text>
        <Button label={sensitivity==='standard'?'✓ '+t.standard:t.standard} secondary={sensitivity!=='standard'} onPress={()=>setSensitivity('standard')}/>
        <Button label={sensitivity==='sensitive'?'✓ '+t.sensitive:t.sensitive} secondary={sensitivity!=='sensitive'} onPress={()=>setSensitivity('sensitive')}/>
        <Text style={s.subDark}>{t.sensitivityHint}</Text>
        <Button disabled={!loaded} label={t.start} onPress={()=>void start()}/>
        <Button label={t.demo} secondary onPress={()=>setCurrent(demoRide())}/></View>
      <View style={s.card}><Text style={s.heading}>{t.history}</Text>
        {rides.length===0&&<Text style={s.small}>{t.empty}</Text>}
        {rides.map(r=><View key={r.id} style={s.impact}><Text style={s.strong}>{new Date(r.start).toLocaleString(tamil?'ta-IN':'en-IN')}</Text>
          <Text style={s.small}>{r.impacts.length} · {(r.distance/1000).toFixed(2)} km · {value(r)}</Text>
          <View style={s.row}><Button label={t.show} secondary onPress={()=>setCurrent(r)}/><Button label={t.remove} secondary onPress={()=>remove(r)}/></View>
        </View>)}
      </View></>}
      <View style={s.card}><Text style={s.small}>{t.safety}</Text><Text style={s.small}>{t.warning}</Text>
        <Button label={t.official} secondary disabled={phase!=='idle'} onPress={()=>void Linking.openURL('https://cmhelpline.tnega.org/portal/en/home').catch(()=>Alert.alert(t.fail))}/>
        <Text style={s.small}>{t.govt}</Text></View>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:colors.bg},page:{padding:22,paddingTop:36,gap:16,paddingBottom:40},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 brand:{fontSize:26,color:colors.ink,fontWeight:'900'},sub:{color:colors.soft,fontSize:14,marginTop:4},lang:{borderRadius:25,paddingHorizontal:16,paddingVertical:12,backgroundColor:colors.muted},
 hero:{backgroundColor:colors.ink,borderRadius:24,padding:22,gap:14},kicker:{color:colors.accent,fontSize:12,fontWeight:'800',letterSpacing:2},
 head:{fontSize:32,fontWeight:'800',color:'white',lineHeight:43},big:{fontSize:58,fontWeight:'900',color:colors.accent},onDark:{fontSize:16,color:'white',lineHeight:25},
 subDark:{color:'#C8D6CF',fontSize:13},button:{backgroundColor:colors.accent,borderRadius:13,padding:14,alignItems:'center',minHeight:48},
 secondary:{backgroundColor:colors.muted},buttonText:{fontSize:15,fontWeight:'800',color:colors.ink,textAlign:'center'},card:{backgroundColor:colors.card,padding:20,borderRadius:18,gap:12},
 heading:{color:colors.ink,fontSize:20,fontWeight:'800'},strong:{color:colors.ink,fontWeight:'700',fontSize:14},small:{color:colors.soft,fontSize:14,lineHeight:23},
 badge:{alignSelf:'flex-start',padding:8,backgroundColor:colors.accent,color:colors.ink,fontWeight:'800'},amount:{fontSize:44,fontWeight:'900',color:colors.ink},
 impact:{borderTopColor:colors.muted,borderTopWidth:1,paddingVertical:12,gap:9},row:{flexDirection:'row',gap:10,flexWrap:'wrap'},
});
