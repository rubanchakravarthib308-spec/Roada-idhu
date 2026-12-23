package com.roadaidhu.recorder
import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.AtomicFile
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.functions.Queues
import org.json.JSONObject
import java.io.File

internal object RideStore {
  @Volatile var starting = false
  @Volatile var recording = false
  @Volatile var status = "{\"recording\":false,\"starting\":false}"
  private fun file(c:Context) = AtomicFile(File(c.filesDir,"roada-native-session-v1.json"))
  @Synchronized fun read(c:Context):JSONObject? = try { JSONObject(String(file(c).readFully(), Charsets.UTF_8)) } catch(e:java.io.FileNotFoundException){ null }
  @Synchronized fun write(c:Context, v:JSONObject){ val a=file(c); val f=a.startWrite();try{ f.write(v.toString().toByteArray(Charsets.UTF_8));a.finishWrite(f) }catch(e:Exception){a.failWrite(f);throw e} }
  @Synchronized fun reserve(c:Context){ check(!starting&&!recording){"A ride is already running"};check(read(c)==null){"Recover the previous recording before starting a ride"};starting=true;status="{\"recording\":false,\"starting\":true}" }
  @Synchronized fun completed(c:Context):String? {
    if(starting||recording)return null
    val r=read(c)?:return null
    if(r.optString("state")=="active") {
      r.put("state","interrupted").put("interrupted",true).put("interruptionReason","Recording interrupted by Android; last saved data recovered")
      r.optJSONArray("stops")?.let{if(it.length()>0){val stop=it.optJSONObject(it.length()-1);if(stop!=null&&!stop.has("endedAt"))stop.put("endedAt",r.optLong("end",stop.optLong("startedAt")))}}
      write(c,r)
    }
    return r.toString()
  }
  @Synchronized fun ack(c:Context,id:String){ check(!starting&&!recording){"Ride still recording"}; val r=read(c)?:return; check(r.optString("id")==id&&r.optString("state")!="active"){"Ride not completed or id mismatch"}; file(c).delete() }
  @Synchronized fun reset(error:String?=null){starting=false;recording=false;status=JSONObject().put("recording",false).put("starting",false).also{ if(error!=null)it.put("error",error) }.toString()}
}
class RoadaRideRecorderModule : Module() {
  private fun context(): Context = appContext.reactContext?.applicationContext ?: error("Android context unavailable")
  override fun definition()=ModuleDefinition {
    Name("RoadaRideRecorder")
    AsyncFunction("startRide") { id:String,sensitivity:String,recordRoute:Boolean,stableMount:Boolean,setupKey:String?,metadata:String ->
      require(metadata.length<=4096);require(id.isNotBlank()&&id.length<=128); require(setupKey==null||setupKey.length<=128);require(sensitivity=="standard"||sensitivity=="sensitive")
      val a=appContext.currentActivity?:error("Open ROADA IDHU before starting the ride")
      // Window focus is not Activity visibility: permission dialogs, keyboard,
      // and vendor overlays can make a visible/resumed Activity unfocused.
      // Require a live resumed Activity; Android also enforces FGS start rules.
      val lifecycle=(a as? LifecycleOwner)?.lifecycle
      check(!a.isFinishing&&!a.isDestroyed&&lifecycle?.currentState?.isAtLeast(Lifecycle.State.RESUMED)==true){
        "Open ROADA IDHU fully, then tap Start ride again"
      }
      val c=context()
      check(c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED){"Precise location permission required"}
      if(Build.VERSION.SDK_INT>=33)check(c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED){"Allow notifications for visible recording and Stop action"}
      if(Build.VERSION.SDK_INT>=24)check(c.getSystemService(NotificationManager::class.java).areNotificationsEnabled()){"Enable notifications to record while using other apps"}
      RideStore.reserve(c)
      try { val i=Intent(c,RideRecorderService::class.java).setAction(RideRecorderService.START).putExtra("id",id).putExtra("sensitivity",sensitivity).putExtra("recordRoute",recordRoute).putExtra("stableMount",stableMount).putExtra("setupKey",setupKey).putExtra("metadata",metadata)
        if(Build.VERSION.SDK_INT>=26)c.startForegroundService(i) else c.startService(i)
      }catch(e:Exception){RideStore.reset(e.message?:"Could not start ride");throw e}
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("getStatus"){ RideStore.status }
    AsyncFunction("stopRide"){ expense:Double? -> val c=context(); if(RideStore.recording||RideStore.starting){val i=Intent(c,RideRecorderService::class.java).setAction(RideRecorderService.STOP);if(expense!=null)i.putExtra("expense",expense);c.startService(i)};Unit }.runOnQueue(Queues.MAIN)
    AsyncFunction("pauseRide"){ reason:String -> val c=context();if(RideStore.recording)c.startService(Intent(c,RideRecorderService::class.java).setAction(RideRecorderService.PAUSE).putExtra("reason",reason));Unit }.runOnQueue(Queues.MAIN)
    AsyncFunction("resumeRide"){ expense:Double? -> val c=context();if(RideStore.recording){val i=Intent(c,RideRecorderService::class.java).setAction(RideRecorderService.RESUME);if(expense!=null)i.putExtra("expense",expense);c.startService(i)};Unit }.runOnQueue(Queues.MAIN)
    AsyncFunction("readCompletedRide"){ RideStore.completed(context()) }
    AsyncFunction("ackCompletedRide"){ id:String -> RideStore.ack(context(),id);Unit }
  }
}
