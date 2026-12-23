import React,{useState} from 'react';
import {View,Text,StyleSheet} from 'react-native';
import type {Fix,Impact} from './detector';
export function RouteTrace({route,impacts,tamil}:{route:Fix[];impacts:Impact[];tamil:boolean}){
 const [width,setWidth]=useState(300);
 const height=190,margin=17;
 const valid=route.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude));
 if(valid.length<2)return <Text style={s.note}>{tamil?'போதுமான வழித்தடத் தரவு இல்லை.':'Not enough saved route points.'}</Text>;
 const points=valid.filter((_,i)=>i%Math.max(1,Math.ceil(valid.length/160))===0||i===valid.length-1);
 const lat=valid.map(p=>p.latitude),lon=valid.map(p=>p.longitude),minLat=Math.min(...lat),maxLat=Math.max(...lat),minLon=Math.min(...lon),maxLon=Math.max(...lon);
 const cos=Math.cos((minLat+maxLat)*Math.PI/360),sx=(maxLon-minLon)*cos,sy=maxLat-minLat;
 const scale=Math.min((width-2*margin)/Math.max(sx,1e-7),(height-2*margin)/Math.max(sy,1e-7));
 const project=(p:{latitude:number;longitude:number})=>({x:(width-sx*scale)/2+(p.longitude-minLon)*cos*scale,y:(height-sy*scale)/2+(maxLat-p.latitude)*scale});
 return <View><View onLayout={e=>setWidth(Math.max(80,e.nativeEvent.layout.width))} style={[s.map,{height}]}>
 {points.slice(1).map((p,i)=>{const a=project(points[i]),b=project(p),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy); // Never join time gaps as if observed.
 if(p.t-points[i].t>5000*Math.max(1,Math.ceil(valid.length/160)))return null;
 return <View key={i} style={{position:'absolute',height:3,width:l,left:(a.x+b.x-l)/2,top:(a.y+b.y)/2-1.5,backgroundColor:'#007AFF',borderRadius:2,transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>})}
 {impacts.slice(0,300).map((p,i)=>{const q=project(p);if(q.x<0||q.x>width||q.y<0||q.y>height)return null;return <View key={'j'+i} style={[s.dot,{left:q.x-5,top:q.y-5,backgroundColor:p.cause==='road-like'?'#FF453A':p.cause==='manoeuvre-like'?'#FF9F0A':'#8E8E93'}]}/>})}
 </View><Text style={s.note}>{tamil?'GPS வழித்தட வரைபடம்; சாலை வரைபடம் அல்ல.':'Private GPS trace, not a street basemap. Red: road-like • amber: manoeuvre • gray: unknown.'}</Text></View>;
}
const s=StyleSheet.create({map:{width:'100%',backgroundColor:'#F2F5F9',borderRadius:16,overflow:'hidden'},dot:{position:'absolute',width:10,height:10,borderRadius:5,borderWidth:1,borderColor:'white'},note:{color:'#6B7280',fontSize:12,lineHeight:18,marginTop:8}});
