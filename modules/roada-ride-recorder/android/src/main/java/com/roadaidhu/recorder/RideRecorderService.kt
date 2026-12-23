package com.roadaidhu.recorder
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.util.ArrayDeque
import kotlin.math.*

class RideRecorderService : Service(), SensorEventListener, LocationListener {
  companion object {
    const val START="roada.START_RIDE"; const val STOP="roada.STOP_RIDE"; const val PAUSE="roada.PAUSE_RIDE"; const val RESUME="roada.RESUME_RIDE"
    private const val CHANNEL="roada-recording"; private const val NOTICE=38211
    private const val MAX_RIDE=4*60*60*1000L; private const val MAX_ROUTE=4000; private const val MAX_IMPACTS=3000
  }
  private data class Motion(val t:Long,val v:Double,val h:Double,val gyro:Double?)
  private val window=ArrayDeque<Motion>()
  private lateinit var thread:HandlerThread;private lateinit var worker:Handler
  private lateinit var sensors:SensorManager;private lateinit var locations:LocationManager
  private var wake:PowerManager.WakeLock?=null
  private var launched=false; private var active=false; private var row:JSONObject?=null
  private var id="";private var sensitivity="standard";private var saveRoute=false
  private var stableMount=false;private var setupKey:String?=null
  private var paused=false;private val stops=JSONArray();private var points=0
  private var warmupMono=0L;private var calibrationSamples=0;private var calibrationGyro:Double?=null;private var calibrationMotionSq=0.0
  private fun calibrationComplete()=stableMount&&calibrationSamples>=50&&calibrationGyro!=null&&calibrationGyro!!<=1.5&&sqrt(calibrationMotionSq/calibrationSamples)<=1.5
  private val route=JSONArray();private val impacts=JSONArray();private var routeTruncated=false
  private var lastLocation:Location?=null;private var previousFix:Location?=null;private var lastRoute:Location?=null;private var distance=0.0
  private var startedMs=0L;private var startedMono=0L;private var previousMono=0L;private var lastImpactMono=0L
  private var lastDisplay=0L;private var filtered=0.0
  private var baseline=0.0;private var jerkBaseline=0.0;private var gravity:FloatArray?=null;private var gravityMono=0L
  private var rotation:Double?=null;private var rotationMono=0L
  private var count=0;private var total=0;private var samples=0;private var dropped=0;private var gpsRejected=0
  private val main=Handler(Looper.getMainLooper())
  override fun onBind(intent:Intent?):IBinder?=null
  override fun onCreate(){super.onCreate();thread=HandlerThread("roada-ride-worker");thread.start();worker=Handler(thread.looper);sensors=getSystemService(Context.SENSOR_SERVICE) as SensorManager;locations=getSystemService(Context.LOCATION_SERVICE) as LocationManager}
  override fun onStartCommand(intent:Intent?,flags:Int,startId:Int):Int {
    if(intent?.action==PAUSE){ if(launched)worker.post{pause(intent.getStringExtra("reason")?:"other")};return START_NOT_STICKY }
    if(intent?.action==RESUME){ if(launched)worker.post{resume(if(intent.hasExtra("expense"))intent.getDoubleExtra("expense",0.0) else null)};return START_NOT_STICKY }
    if(intent?.action==STOP){if(launched)worker.post{finish(null,if(intent.hasExtra("expense"))intent.getDoubleExtra("expense",0.0) else null)} else stopSelf(startId);return START_NOT_STICKY}
    if(intent?.action!=START){stopSelf(startId);return START_NOT_STICKY}
    if(launched)return START_NOT_STICKY
    if(!RideStore.starting){stopSelf(startId);return START_NOT_STICKY}
    launched=true
    val i=intent
    try{val n=notice();if(Build.VERSION.SDK_INT>=29)startForeground(NOTICE,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION) else startForeground(NOTICE,n)}catch(e:Exception){RideStore.reset(e.message?:"Foreground service denied");stopSelf(startId);return START_NOT_STICKY}
    worker.post { begin(i) }
    return START_NOT_STICKY
  }
  @Suppress("DEPRECATION") private fun notice():Notification{
    val nm=getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(NotificationChannel(CHANNEL,"Ride recording / பயணப் பதிவு",NotificationManager.IMPORTANCE_LOW))
    if(Build.VERSION.SDK_INT>=26)check(nm.getNotificationChannel(CHANNEL)?.importance!=NotificationManager.IMPORTANCE_NONE){"Enable the Ride recording notification channel"}
    val stop=PendingIntent.getService(this,1,Intent(this,RideRecorderService::class.java).setAction(STOP),PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val b=if(Build.VERSION.SDK_INT>=26)Notification.Builder(this,CHANNEL) else Notification.Builder(this).setPriority(Notification.PRIORITY_LOW)
    b.setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle(if(paused)"ROADA IDHU? • Paused ride" else "ROADA IDHU? • Recording ride").setContentText(if(paused)"Jolt detection paused. Open app to resume or stop." else "Sensors + GPS running. Stop when finished.").setOngoing(true).setOnlyAlertOnce(true).addAction(android.R.drawable.ic_media_pause,"Stop ride / நிறுத்து",stop)
    packageManager.getLaunchIntentForPackage(packageName)?.let{b.setContentIntent(PendingIntent.getActivity(this,2,it,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))}
    return b.build()
  }
  @SuppressLint("MissingPermission") private fun begin(intent:Intent){
    try{
      id=requireNotNull(intent.getStringExtra("id"));sensitivity=intent.getStringExtra("sensitivity")?:"standard";saveRoute=intent.getBooleanExtra("recordRoute",false);stableMount=intent.getBooleanExtra("stableMount",false);setupKey=intent.getStringExtra("setupKey")
      val g=sensors.getDefaultSensor(Sensor.TYPE_GRAVITY)?:error("Gravity sensor unavailable")
      val a=sensors.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION)?:error("Linear acceleration sensor unavailable")
      check(locations.isProviderEnabled(LocationManager.GPS_PROVIDER)){"Turn GPS on to record"}
      startedMs=System.currentTimeMillis();startedMono=SystemClock.elapsedRealtimeNanos();warmupMono=startedMono
      row=JSONObject().put("id",id).put("start",startedMs).put("end",startedMs).put("distance",0).put("impacts",impacts).put("demo",false).put("pricingVersion","v4").put("stops",stops).put("state","active").put("sensitivity",sensitivity).put("stableMount",stableMount).put("setupKey",setupKey?:JSONObject.NULL).put("recordRoute",saveRoute)
      val meta=JSONObject(intent.getStringExtra("metadata")?:"{}");if(meta.has("vehicleProfile"))row!!.put("vehicleProfile",meta.get("vehicleProfile"));row!!.put("tariff",meta.opt("tariff")?:JSONObject.NULL)
      if(saveRoute)row!!.put("route",route)
      RideStore.write(this,row!!)
      wake=(getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"RoadaIdhu:UserRide").apply{setReferenceCounted(false);acquire(MAX_RIDE+30_000L)}
      check(sensors.registerListener(this,g,20_000,worker)){"Gravity listener unavailable"}
      check(sensors.registerListener(this,a,20_000,worker)){"Motion listener unavailable"}
      sensors.getDefaultSensor(Sensor.TYPE_GYROSCOPE)?.let{sensors.registerListener(this,it,20_000,worker)}
      locations.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000L,0f,this,thread.looper)
      active=true;RideStore.recording=true;RideStore.starting=false;publish()
      worker.postDelayed(tick,5000L)
    }catch(e:Exception){finish(e.message?:"Could not start native recording")}
  }
  private val tick=object:Runnable{override fun run(){if(!active)return;try{if(SystemClock.elapsedRealtimeNanos()-startedMono>=MAX_RIDE*1_000_000L){finish("Four-hour safety limit reached");return};checkpoint();publish();worker.postDelayed(this,5000L)}catch(e:Exception){finish(e.message?:"Recording storage error")}}}
  private fun epoch(t:Long)=startedMs+((t-startedMono).coerceAtLeast(0L)/1_000_000L)
  private fun movingFix(l:Location?,t:Long):Boolean=l!=null&&l.hasAccuracy()&&l.accuracy.isFinite()&&l.accuracy>0&&l.accuracy<=25&&l.hasSpeed()&&l.speed.isFinite()&&l.speed>=1.5&&t>=l.elapsedRealtimeNanos&&t-l.elapsedRealtimeNanos<=5_000_000_000L
  override fun onLocationChanged(location:Location){if(!active)return;try{
    val t=SystemClock.elapsedRealtimeNanos();if(!location.latitude.isFinite()||!location.longitude.isFinite()||abs(location.latitude)>90||abs(location.longitude)>180){lastLocation=null;return}
    val l=Location(location);val p=lastLocation
    if(p!=null&&l.elapsedRealtimeNanos<=p.elapsedRealtimeNanos)return
    previousFix=p;lastLocation=l
    if(paused){publish();return}
    if(!movingFix(l,t)){publish();return}
    if(p!=null&&movingFix(p,l.elapsedRealtimeNanos)){val d=p.distanceTo(l).toDouble();if(d>=3&&d<200)distance+=d}
    if(saveRoute){val q=lastRoute;if(q==null||q.distanceTo(l)>=3||l.elapsedRealtimeNanos-q.elapsedRealtimeNanos>=3_000_000_000L){if(route.length()<MAX_ROUTE){route.put(JSONObject().put("t",epoch(l.elapsedRealtimeNanos)).put("latitude",l.latitude).put("longitude",l.longitude).put("accuracy",l.accuracy.toDouble()).put("speed",l.speed.toDouble()));lastRoute=l}else routeTruncated=true}}
    publish()
  }catch(e:Exception){finish(e.message?:"Location error")}}
  @Deprecated("legacy callback") override fun onStatusChanged(provider:String?,status:Int,extras:Bundle?){}
  override fun onProviderEnabled(provider:String){}
  override fun onProviderDisabled(provider:String){if(active)finish("GPS disabled")}
  override fun onAccuracyChanged(sensor:Sensor?,accuracy:Int){}
  override fun onSensorChanged(event:SensorEvent){if(!active||paused)return;try{
    val t=event.timestamp;if(t<startedMono)return
    when(event.sensor.type){
      Sensor.TYPE_GRAVITY->{gravity=event.values.copyOf();gravityMono=t;return}
      Sensor.TYPE_GYROSCOPE->{val v=event.values;rotation=sqrt(v.take(3).sumOf{it.toDouble()*it});rotationMono=t;return}
      Sensor.TYPE_LINEAR_ACCELERATION->{}
      else->return
    }
    val g=gravity;if(g==null||abs(t-gravityMono)>250_000_000L){dropped++;return}
    val v=event.values;val gl=sqrt(g.take(3).sumOf{it.toDouble()*it});if(!gl.isFinite()||gl<6||gl>13){dropped++;return}
    val vert=(v[0].toDouble()*g[0]+v[1].toDouble()*g[1]+v[2].toDouble()*g[2])/gl
    val mag=sqrt(v.take(3).sumOf{it.toDouble()*it});if(!vert.isFinite()||!mag.isFinite()){dropped++;return};samples++
    val horizontal=sqrt(max(0.0,mag*mag-vert*vert));val gyro=if(rotation!=null&&abs(t-rotationMono)<=250_000_000L&&rotation!!.isFinite())rotation else null
    if(t-warmupMono<3_000_000_000L){calibrationSamples++;calibrationMotionSq+=mag*mag;if(gyro!=null)calibrationGyro=max(calibrationGyro?:0.0,gyro)}
    if(previousMono!=0L&&t<previousMono){dropped++;return};val dt=(t-previousMono)/1e9;previousMono=t
    if(dt<=0||dt>.15){filtered=vert;window.clear();dropped++;return}
    window.addLast(Motion(t,abs(vert),horizontal,gyro));while(window.isNotEmpty()&&(t-window.first.t>1_000_000_000L||window.size>100))window.removeFirst()
    val before=filtered;filtered=.35*vert+.65*before;val jerk=(filtered-before)/dt;val av=abs(filtered);val j=abs(jerk)
    val sensitive=sensitivity=="sensitive";val at=max(if(sensitive)4.5 else 6.5,baseline*(if(sensitive)4 else 5));val jt=max(if(sensitive)35.0 else 55.0,jerkBaseline*(if(sensitive)4 else 5))
    if(t-warmupMono<3_000_000_000L||(av<at&&j<jt)){baseline=.98*baseline+.02*av;jerkBaseline=.98*jerkBaseline+.02*j}
    if(t-warmupMono>=3_000_000_000L&&(lastImpactMono==0L||t-lastImpactMono>=650_000_000L)&&av>=at&&j>=jt){
      val l=lastLocation
      if(!movingFix(l,t)){gpsRejected++}else if(l!=null){
        lastImpactMono=t;val score=min(100,(25*av/at+20*j/jt).roundToInt());val severity=if(score<55)"minor" else if(score<78)"major" else "severe"
        val dominance=if(mag>0.01)(abs(vert)/mag).coerceIn(0.0,1.0) else 0.0
        val impact=JSONObject().put("t",epoch(t)).put("severity",severity).put("score",score).put("acceleration",filtered).put("jerk",jerk).put("latitude",l.latitude).put("longitude",l.longitude).put("accuracy",l.accuracy.toDouble()).put("confirmed",false).put("horizontalAcceleration",horizontal).put("verticalDominance",dominance).put("speed",l.speed.toDouble()).put("gpsAgeMs",(t-l.elapsedRealtimeNanos)/1_000_000L).put("cause","unknown")
        if(gyro!=null)impact.put("rotationRate",gyro)
        val n=window.size
        if(n>=5){
          val w=window.toList();val span=(t-w.first().t)/1e6
          val peak=w.maxOf{it.v};val vr=sqrt(w.sumOf{it.v*it.v}/n);val hr=sqrt(w.sumOf{it.h*it.h}/n)
          val pulse=w.count{it.v>=4.5}.toDouble()*span/n
          val evidence=JSONObject().put("verticalPeak",peak).put("verticalRms",vr).put("horizontalRms",hr).put("pulseMs",pulse).put("windowMs",span).put("samples",n).put("stableMount",stableMount&&calibrationComplete()).put("gpsValid",l.accuracy<=12)
          if(w.all{it.gyro!=null})evidence.put("peakGyroRadS",w.maxOf{it.gyro!!})
          val pf=previousFix
          if(pf!=null&&movingFix(pf,l.elapsedRealtimeNanos)){
            evidence.put("speedDeltaMs",l.speed.toDouble()-pf.speed.toDouble())
            if(l.hasBearing()&&pf.hasBearing())evidence.put("bearingDeltaDeg",abs(((l.bearing-pf.bearing+540)%360)-180).toDouble())
          }
          impact.put("motionWindow",evidence)
        }
        impacts.put(impact);count++;points+=if(score<55)1 else if(score<65)2 else if(score<78)3 else 5
        checkpoint();publish();if(impacts.length()>=MAX_IMPACTS){finish("Impact storage safety limit reached");return}
      }
    }
    if(t-lastDisplay>=250_000_000L){lastDisplay=t;publish()}
  }catch(e:Exception){finish(e.message?:"Sensor error")}}
  private fun gpsSpeedKmh():Double?{
    val l=lastLocation?:return null;val t=SystemClock.elapsedRealtimeNanos()
    return if(l.hasAccuracy()&&l.accuracy.isFinite()&&l.accuracy>0&&l.accuracy<=25&&l.hasSpeed()&&l.speed.isFinite()&&l.speed>=0&&t>=l.elapsedRealtimeNanos&&t-l.elapsedRealtimeNanos<=5_000_000_000L)l.speed.toDouble()*3.6 else null
  }
  private fun mapPosition():JSONObject?{
    val l=lastLocation?:return null;val t=SystemClock.elapsedRealtimeNanos()
    return if(l.hasAccuracy()&&l.accuracy.isFinite()&&l.accuracy>0&&l.accuracy<=25&&t>=l.elapsedRealtimeNanos&&t-l.elapsedRealtimeNanos<=5_000_000_000L&&l.latitude.isFinite()&&l.longitude.isFinite())JSONObject().put("latitude",l.latitude).put("longitude",l.longitude).put("accuracy",l.accuracy.toDouble()) else null
  }
  private fun calibration():JSONObject=JSONObject().put("samples",calibrationSamples).put("peakGyro",calibrationGyro?:JSONObject.NULL).put("motionRms",if(calibrationSamples>0)sqrt(calibrationMotionSq/calibrationSamples) else JSONObject.NULL).put("complete",calibrationComplete())
  private fun pause(reason:String){if(!active||paused||stops.length()>=100)return;try{
    check(reason in listOf("normal","traffic","fuel","puncture","breakdown","incident","rest","other","prefer-not")){"Invalid stop reason"}
    paused=true;stops.put(JSONObject().put("reason",reason).put("startedAt",epoch(SystemClock.elapsedRealtimeNanos())));checkpoint();publish();main.post{runCatching{getSystemService(NotificationManager::class.java).notify(NOTICE,notice())}}
  }catch(e:Exception){finish(e.message?:"Pause error")}}
  private fun closeStop(expense:Double?){if(!paused||stops.length()==0)return;val s=stops.getJSONObject(stops.length()-1);s.put("endedAt",epoch(SystemClock.elapsedRealtimeNanos()));if(expense!=null&&expense.isFinite()&&expense>=0&&expense<=10000000)s.put("expense",expense)}
  private fun resume(expense:Double?){if(!active||!paused)return;try{
    closeStop(expense);paused=false;lastLocation=null;previousFix=null;lastRoute=null;gravity=null;rotation=null;window.clear();previousMono=0L;lastImpactMono=0L;baseline=0.0;jerkBaseline=0.0;warmupMono=SystemClock.elapsedRealtimeNanos();calibrationSamples=0;calibrationGyro=null;calibrationMotionSq=0.0;checkpoint();publish();main.post{runCatching{getSystemService(NotificationManager::class.java).notify(NOTICE,notice())}}
  }catch(e:Exception){finish(e.message?:"Resume error")}}
  private fun previewImpacts():JSONArray {val out=JSONArray();for(i in max(0,impacts.length()-60) until impacts.length()){val p=impacts.getJSONObject(i);out.put(JSONObject().put("latitude",p.optDouble("latitude")).put("longitude",p.optDouble("longitude")).put("score",p.optInt("score")).put("cause",p.optString("cause")))};return out}
  private fun publish(){RideStore.status=JSONObject().put("recording",active).put("starting",false).put("rideId",id).put("distance",distance).put("count",count).put("total",total).put("weightedPoints",points).put("paused",paused).put("calibration",calibration()).put("vehicleProfile",row?.opt("vehicleProfile")?:JSONObject.NULL).put("tariff",row?.opt("tariff")?:JSONObject.NULL).put("samples",samples).put("dropped",dropped).put("gpsRejected",gpsRejected).put("gps",movingFix(lastLocation,SystemClock.elapsedRealtimeNanos())).put("routePoints",route.length()).put("speedKmh",gpsSpeedKmh()?:JSONObject.NULL).put("position",mapPosition()?:JSONObject.NULL).put("previewImpacts",previewImpacts()).toString()}
  private fun checkpoint(){val r=row?:return;val now=SystemClock.elapsedRealtimeNanos();r.put("end",epoch(now)).put("distance",distance).put("routeTruncated",routeTruncated).put("samples",samples).put("dropped",dropped).put("gpsRejected",gpsRejected).put("calibration",calibration());RideStore.write(this,r)}
  private fun cleanup(){worker.removeCallbacks(tick);runCatching{sensors.unregisterListener(this)};runCatching{locations.removeUpdates(this)};runCatching{wake?.let{if(it.isHeld)it.release()}};wake=null}
  @Suppress("DEPRECATION") private fun finish(reason:String?,expense:Double?=null){
    closeStop(expense);paused=false;active=false;cleanup();var err=reason
    try{row?.let{it.put("state",if(reason==null)"completed" else "interrupted").put("interrupted",reason!=null);if(reason!=null)it.put("interruptionReason",reason);checkpoint()}}catch(e:Exception){err=e.message?:"Unable to finalize; recover last checkpoint"}
    RideStore.reset(err)
    main.post{if(Build.VERSION.SDK_INT>=24)stopForeground(STOP_FOREGROUND_REMOVE) else stopForeground(true);stopSelf()}
  }
  override fun onDestroy(){worker.post{if(active){closeStop(null);paused=false;active=false;cleanup();runCatching{row?.put("state","interrupted")?.put("interrupted",true)?.put("interruptionReason","Android stopped the recorder");checkpoint()};RideStore.reset("Android stopped the recorder")}else cleanup();thread.quitSafely()};super.onDestroy()}
}
