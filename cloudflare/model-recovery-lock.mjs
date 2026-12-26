// One high-water mark per dispatchable workflow, not one row per cron tick.
// A single SQLite write is atomic across Cloudflare isolates and deployments.
const reserveSQL=`INSERT INTO model_recovery_slots (workflow, slot_ms) VALUES (?, ?)
ON CONFLICT(workflow) DO UPDATE SET slot_ms=excluded.slot_ms
WHERE excluded.slot_ms>model_recovery_slots.slot_ms`;

export async function reserveRecoverySlot(db,workflow,slot){
 if(typeof db?.prepare!=='function'||!Number.isSafeInteger(slot)||slot<0)return null;
 try{
  const result=await db.prepare(reserveSQL).bind(workflow,slot).run();
  if(result?.success!==true)return null;
  if(result.meta?.changes===1)return true;
  if(result.meta?.changes===0)return false;
  return null;
 }catch{return null;}
}

export async function readRecoverySlot(db,workflow){if(typeof db?.prepare!=='function')throw Error('recovery lock unavailable'); const row=await db.prepare('SELECT slot_ms FROM model_recovery_slots WHERE workflow=?').bind(workflow).first();if(row===null)return null;if(!Number.isSafeInteger(row?.slot_ms)||row.slot_ms<0)throw Error('invalid recovery slot');return row.slot_ms;}
