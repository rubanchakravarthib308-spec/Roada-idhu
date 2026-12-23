/** Permissions are requested in response to an explicit user action. After
 * a newly displayed dialog, require a fresh tap rather than auto-starting a
 * foreground service during the transition. Native Android validates the
 * Activity lifecycle and actual permissions independently. */
export function startRideDecision(permissionChanged:boolean, appState:string|null):'start'|'retap'|'not-active' {
  if(permissionChanged)return 'retap';
  return appState==='active'?'start':'not-active';
}
