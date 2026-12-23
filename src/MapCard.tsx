import React,{useEffect,useMemo,useRef} from 'react';
import {Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {WebView} from 'react-native-webview';
import {buildMapHtml} from './mapHtml';
import type {Fix,Impact} from './detector';
import type {FuelPoi} from './fuelPOIs';
export type MapImpact=Pick<Impact,'latitude'|'longitude'|'score'|'cause'>;

export type MapPoint={latitude:number;longitude:number;accuracy?:number};
type Props={enabled:boolean;position:MapPoint|null;route?:Fix[];impacts?:MapImpact[];repeatPins?:{latitude:number;longitude:number;rideCount:number}[];pois?:FuelPoi[];poiSource?:string;fuelLayer?:boolean;onFuelToggle?:()=>void;speed?:number|null;live?:boolean;tamil:boolean;onEnable:()=>void;onDisable:()=>void;busy?:boolean};
export function MapCard({enabled,position,route=[],impacts=[],repeatPins=[],pois=[],poiSource,fuelLayer=false,onFuelToggle,speed=null,live=false,tamil,onEnable,onDisable,busy=false}:Props){
 const web=useRef<WebView<{}>>(null);
 const html=useMemo(buildMapHtml,[]);
 const payload=useMemo(()=>JSON.stringify({
  position,route:route.length>1600?route.filter((_,n)=>n%Math.ceil(route.length/1600)===0||n===route.length-1):route,
  impacts:impacts.slice(0,500).map(i=>({latitude:i.latitude,longitude:i.longitude,cause:i.cause,score:i.score})),repeatPins:repeatPins.slice(0,100),pois:pois.slice(0,40),live
 }).replace(/</g,'\\u003c'),[position,route,impacts,repeatPins,pois,live]);
 const update=()=>web.current?.injectJavaScript('window.roadaUpdate&&window.roadaUpdate('+payload+');true;');
 useEffect(()=>{if(enabled)update();},[enabled,payload]);
 const hasPosition=!!position||route.length>0||impacts.length>0;
 return <View style={s.wrap}>
  <View style={s.map}>
   {enabled&&hasPosition?<WebView<{}> ref={web} source={{html}} style={s.web} onLoadEnd={update}
    userAgent="ROADA-IDHU/0.4.0 private beta (in.roadaidhu.app)" cacheEnabled cacheMode="LOAD_DEFAULT"
    javaScriptEnabled domStorageEnabled={false} allowFileAccess={false} allowUniversalAccessFromFileURLs={false}
    mixedContentMode="never" setSupportMultipleWindows={false} originWhitelist={['*']}
    onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url.startsWith('data:text/html')||r.url.startsWith('about:srcdoc')}
    scrollEnabled={false} bounces={false} pointerEvents={live?'none':'auto'}
    onError={()=>{}}/>:
    <View style={s.placeholder}>
      <View style={[s.street,{left:0,top:72,width:360,transform:[{rotate:'-13deg'}]}]}/><View style={[s.street,{left:-32,top:182,width:370,transform:[{rotate:'21deg'}]}]}/><View style={[s.street,{left:50,top:-20,width:260,transform:[{rotate:'77deg'}]}]}/>
      <View style={s.prompt}><View style={s.marker}><Text style={s.markerText}>⌖</Text></View><Text style={s.title}>{busy?(tamil?'இடத்தைக் கண்டறிகிறது…':'Locating…'):(tamil?'உங்கள் சாலை வரைபடம்':'Your road map')}</Text><Text style={s.note}>{tamil?'வரைபடத்தைத் திறக்க அனுமதி தேவை.':'Show your current area or saved route.'}</Text><Pressable disabled={busy||live} onPress={onEnable} style={s.primary}><Text style={s.primaryText}>{tamil?'வரைபடத்தைத் திற':'Enable online map'}</Text></Pressable></View>
    </View>}
   <View style={s.speed}><Text style={s.speedNumber}>{typeof speed==='number'&&Number.isFinite(speed)?Math.round(speed):'—'}</Text><Text style={s.speedUnit}>km/h</Text></View>
   {poiSource&&<Text style={s.attribution}>{poiSource}</Text>}
  {onFuelToggle&&(!live||fuelLayer)&&<Pressable accessibilityLabel="Fuel stations and EV chargers" accessibilityRole="button" accessibilityState={{disabled:live,selected:fuelLayer}} disabled={live} onPress={onFuelToggle} style={[s.fuel,fuelLayer&&s.fuelOn]}><Text style={{fontSize:18}}>⛽</Text></Pressable>}
   {enabled&&!live&&<Pressable onPress={onDisable} style={s.mapOff}><Text style={s.mapOffText}>{tamil?'வரைபடம் நிறுத்து':'Map off'}</Text></Pressable>}
  </View>
  {poiSource&&<Text style={s.attribution}>{poiSource}</Text>}
  {enabled&&<Pressable onPress={()=>void Linking.openURL('https://www.openstreetmap.org/copyright')}><Text style={s.attribution}>© OpenStreetMap contributors · Online map, approximate GPS</Text></Pressable>}
 </View>;
}
const s=StyleSheet.create({wrap:{backgroundColor:'#fff',borderRadius:24,overflow:'hidden'},map:{height:285,backgroundColor:'#e9f0ed',overflow:'hidden',position:'relative'},web:{flex:1,backgroundColor:'#e9f0ed'},placeholder:{flex:1,alignItems:'center',justifyContent:'center',overflow:'hidden'},street:{position:'absolute',height:16,borderRadius:8,backgroundColor:'#fff',borderWidth:1,borderColor:'#d7e3df'},prompt:{padding:16,borderRadius:18,backgroundColor:'#ffffffee',alignItems:'center',gap:5,width:'78%',elevation:1},marker:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:'#e3efff'},markerText:{fontSize:25,color:'#007aff',fontWeight:'700'},title:{fontSize:20,fontWeight:'800',color:'#1c1c1e'},note:{fontSize:12,textAlign:'center',color:'#6b7280'},primary:{backgroundColor:'#007aff',paddingHorizontal:14,paddingVertical:9,borderRadius:10,marginTop:5},primaryText:{color:'#fff',fontSize:14,fontWeight:'700'},speed:{position:'absolute',right:12,top:12,width:68,height:68,borderRadius:34,backgroundColor:'#fff',borderWidth:2,borderColor:'#007aff',justifyContent:'center',alignItems:'center',elevation:3},speedNumber:{fontSize:24,fontWeight:'800',color:'#16171b'},speedUnit:{fontSize:10,fontWeight:'700',color:'#666'},fuel:{position:'absolute',bottom:18,right:10,backgroundColor:'#ffffffee',padding:10,borderRadius:14,elevation:2},fuelOn:{backgroundColor:'#b2f4d8'},mapOff:{position:'absolute',bottom:18,left:10,backgroundColor:'#ffffffee',padding:8,borderRadius:9},mapOffText:{fontSize:12,fontWeight:'700',color:'#1c1c1e'},attribution:{fontSize:10,color:'#616775',paddingHorizontal:10,paddingVertical:5,textAlign:'right'}});
