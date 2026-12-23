import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
/** Automation deliberately deferred: this screen has no network, auth, queue or upload code. */
export function BetaSyncPanel({tamil}:{tamil:boolean}){
 return <View style={s.wrap}><Text style={s.head}>{tamil?'தனிப்பட்ட தரவு':'Private data'}</Text><Text style={s.note}>{tamil?'பதிவுகள் இந்த சாதனத்தில் மட்டும். தானியங்கி பதிவேற்றம் இல்லை.':'Rides stay on this device. Automatic data collection is not enabled. Share a summary or diagnostics manually from ride history.'}</Text></View>;
}
const s=StyleSheet.create({wrap:{backgroundColor:'#f2f2f7',padding:12,borderRadius:14,gap:8},head:{fontSize:16,fontWeight:'800',color:'#1c1c1e'},note:{fontSize:12,color:'#636366',lineHeight:18}});
