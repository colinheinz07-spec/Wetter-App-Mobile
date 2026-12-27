import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {DATA_REPO,DATA_WORKFLOW,modelControlRun,sourceTickPlan,hourlyPriorityPlan,afterClaimPlan,epsManifestDecision} from '../cloudflare/model-source-coordinator-plan.mjs';
const HOUR=3600000,TICK=300000,hour=Date.parse('2026-12-27T18:00:00Z'),old=hour-HOUR,source=hour+TICK;
const mk=(kind,slot,status='completed',conclusion='success',id=1)=>({id,display_title:'WetterNah model control '+kind+' '+new Date(slot).toISOString(),name:'WetterNah model control '+kind+' '+new Date(slot).toISOString(),event:'workflow_dispatch',head_branch:'main',created_at:new Date(slot+19000).toISOString(),repository:{full_name:DATA_REPO},head_repository:{full_name:DATA_REPO},status,conclusion});
const observed=mk('hourly',hour,'completed','success',52148982681);
observed.created_at='2026-12-27T18:00:19Z'; // actual public GitHub run observed Dec27
assert.deepEqual(modelControlRun(observed),{kind:'hourly',id:52148982681,status:'completed',conclusion:'success',slot:hour});
const args=(slot,history,extra={})=>({slot,now:slot+20000,history,historyScopeVerified:true,quota:4000,claimedThrough:null,ambiguousUntil:null,...extra});
const state=(fn,input,want)=>assert.equal(fn(input).state,want);
state(sourceTickPlan,args(source,[observed]),'candidate_source_dispatch');
state(sourceTickPlan,args(hour,[observed]),'hourly_owns_top_of_hour');
state(sourceTickPlan,args(source,[observed],{now:source+90000}),'invalid_or_expired_slot');
state(sourceTickPlan,args(source,[observed],{quota:100}),'quota_unavailable');
state(sourceTickPlan,args(source,[observed],{quota:null}),'quota_unavailable');
state(sourceTickPlan,args(source,[observed],{claimedThrough:source}),'already_claimed');
state(sourceTickPlan,args(source,[observed],{claimedThrough:null,ambiguousUntil:source+120000}),'ambiguous_post_backoff');
state(sourceTickPlan,args(source,[observed],{claimedThrough:undefined}),'claim_state_unknown');
state(sourceTickPlan,args(source,[observed],{ambiguityUntil:null,ambiguousUntil:undefined}),'ambiguity_state_unknown');
state(sourceTickPlan,args(source,[observed],{historyScopeVerified:false}),'history_unknown');
state(sourceTickPlan,args(source,[mk('hourly',hour,'pending',null)]),'mandatory_hourly_pending_or_running');
state(sourceTickPlan,args(source,[mk('hourly',hour,'in_progress',null)]),'mandatory_hourly_pending_or_running');
state(sourceTickPlan,args(source,[mk('hourly',hour,'completed','failure')]),'hourly_completion_not_proven');
state(sourceTickPlan,args(source,[mk('hourly',old)]),'hourly_completion_not_proven');
state(sourceTickPlan,args(source,[observed,mk('hourly',hour,'completed','success',2)]),'hourly_completion_not_proven');
state(sourceTickPlan,args(source,[observed,mk('source_probe',source,'completed','success',2)]),'source_slot_already_started');
state(sourceTickPlan,args(source+TICK,[observed,mk('source_probe',source,'pending',null,2)]),'source_already_pending_or_running');
const bad={...mk('source_probe',source,'pending',null,3),display_title:'unknown action'};
state(sourceTickPlan,args(source,[observed,bad]),'history_unknown');
state(sourceTickPlan,args(source,[observed,{...bad,status:'completed'}]),'candidate_source_dispatch');
state(sourceTickPlan,args(source,[observed,{...bad,event:'pull_request'}]),'candidate_source_dispatch');
state(hourlyPriorityPlan,args(hour,[mk('hourly',old)]),'candidate_hourly_dispatch');
// :55 source may still await a runner at :00; never silently skip the
// mandatory hour and never send a source replacement when hourly pending.
const stale=mk('source_probe',hour-TICK,'pending',null,9);
const first=hourlyPriorityPlan(args(hour,[stale,mk('hourly',old,'completed','success',10)]));
assert.equal(first.state,'candidate_hourly_enqueue_behind_older_source');
assert.equal(first.key,'central-hourly/'+DATA_REPO+'/'+DATA_WORKFLOW);
state(sourceTickPlan,args(hour+TICK,[stale,mk('hourly',hour,'pending',null,10)]),'mandatory_hourly_pending_or_running');
state(sourceTickPlan,args(hour+TICK,[stale,mk('hourly',hour,'in_progress',null,10)]),'mandatory_hourly_pending_or_running');
state(hourlyPriorityPlan,args(hour,[{...stale,display_title:'Unrecognized old source'}]),'history_unknown');
state(hourlyPriorityPlan,args(hour,[mk('hourly',old,'pending',null)]),'older_hourly_pending_or_running');
state(hourlyPriorityPlan,args(hour,[observed]),'hourly_slot_already_started');
assert.equal(afterClaimPlan(first,args(hour,[stale],{claimedThrough:hour}),true).state,'one_post_authorized');
assert.equal(afterClaimPlan(first,args(hour,[observed],{claimedThrough:hour}),true).state,'second_read_blocked');
assert.equal(afterClaimPlan(first,args(hour,[stale],{claimedThrough:hour+HOUR}),true).state,'claim_context_mismatch');
assert.equal(afterClaimPlan(first,args(hour,[stale],{claimedThrough:hour}),null).state,'claim_unavailable');
assert.equal(afterClaimPlan(first,args(hour,[stale],{claimedThrough:hour}),false).state,'already_claimed');
const next=sourceTickPlan(args(source,[observed]));
assert.equal(afterClaimPlan(next,args(source,[observed],{claimedThrough:source}),true).state,'one_post_authorized');
assert.equal(afterClaimPlan(next,args(source,[observed,mk('hourly',hour,'pending',null,2)],{claimedThrough:source}),true).state,'second_read_blocked');
assert.equal(afterClaimPlan(next,args(source,[observed],{claimedThrough:source,now:source+95000}),true).state,'second_read_blocked');
assert.equal(afterClaimPlan(next,args(source,[observed],{claimedThrough:source,quota:90}),true).state,'second_read_blocked');
// Exact public Mobile EPS producer metadata observed at 18:06Z.
// This is publication metadata, not a live provider request.
const fixture="{\"schema\":1,\"model\":\"ICON-D2-EPS\",\"quantity\":\"T_2M\",\"product\":\"uncalibrated-member-frequencies\",\"run\":\"2026-12-27T15:00:00+00:00\",\"members\":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],\"frames\":[{\"lead\":6,\"valid\":\"2026-12-27T21:00:00+00:00\",\"memberSha256\":[\"1c50583b74a3256b4b6f328d7a5282cba866e9acc1d5c6a3ba962050740dee30\",\"35bdbf151daf091df8fc463580936d3297b94e7998acb18abeb5f54781a9b1eb\",\"f6ab3ac8ee3b2c994f1cffbd710130730d204c947d0efb5c52fb9abf2b108e73\",\"3309b664df0db6123e49f129cccdf0dbd03b1e1f85c202f7081b2646eb53ab97\",\"41cd280bb86c17a87b951f1b38b920b0e802ae9142a0864f9ea53ffdf88328d2\",\"957757f4b23e108754d357194a9bcfd79d75fb5b8355c0e18c127717723ea4b4\",\"436950a23e344e07000fafbdb243fb63d21aecf89f31a904a4ff12230eb6ba0f\",\"356c0eaa35325ebe9959eed443c75cbd96e9e3e6d2fc76883ec61ff5389851e2\",\"5a7d0cfd944027810da9172553ed1e3316bf023d08f6d358f03118057d00d8c6\",\"bbb84b6c07384663babdb38928752f97b92d3f1bf9459d7deaa59c9a7551d83d\",\"371cb9723b49385130da2bebe06585ae910cfe4fc460718f00293aca65c4654f\",\"31eae5426be0932d2d41c3d6597a09f37ef4618619794780ce17314c27165886\",\"59682988da20e2f87a2a0e28f1dc4aeb2fd3e9e7805c24ef2c2c7ddb3cdee9ed\",\"e422f93fba11ea0ff78458f0ace98bbe7160c34d040bcdbafab7f555041ee8b6\",\"09d635de92d9abe5eb6381200a0b67521324fa761f375ca2e193ed3a859749d8\",\"efddf361977965f366597662940af698e7f52bdcb20258d2a746401d17d870c2\",\"49a8c5ffdd2c00fc1c571bdfd694a38b5f2d725ec39d6dac50c0ba79f683d9c6\",\"b94bade994fe132a63296269bd5c45422b66daa870c3d512c4e250d68a04c143\",\"cd4725ecb795c1509e2e8db6ec895c7165ab472ab9d02836d1b07a3b6a8078a2\",\"aa150de6ac51e4bdffa73571b84ea1aac7558e50b86ade22d232afebb5954332\"],\"validCells\":248501},{\"lead\":12,\"valid\":\"2026-12-28T03:00:00+00:00\",\"memberSha256\":[\"f546fbee443ccbb72f5b86625a6fd21d060b2c3176ff124334b2ae488f0a5e2e\",\"96a75c9706d5d40f932f22a0bb6d49582bd3407f0e48baa08a598c9132ae4af7\",\"4914a13f4c501b51dcb1e850fbc84b0029cf71dbf3ecf9da45d58d17f22d48c4\",\"698dc2857f6dda4c59fa683b58032ad3fa27ab5a17ca8f2ab1347c7683a9ed5d\",\"b184785d4b64a5f759ceb8399dec1428460865806291ed07f6c064a5183c7d5a\",\"2841fe1c96c2871bfd7f1a06c4338a02f90fc193bdfabb8667efb89cff9a3557\",\"353e4487b087af68b17699bda1ca2deeac21f507e4aad69285179186a68ea2e7\",\"6a863548b87e6349003d8251f4bc67e25d538ec407d8dd2115bd07f7268dc4ca\",\"57315c4b14e7783337aa429e16f4d422cb05bc18014657b6390981388ff901bd\",\"8528899f2fa823f09a5bb2a8a63cd90263e5cb96af6f57afef4b6344226b5d6c\",\"fcf70aa940ce2f30c43367fd9e8c2c8b5e1008cdbe37d6314b78c485c4c2bbc4\",\"9f61e94c93135a9262cadfef5afbfc8d843e44cbadfc808572dc9924cd4457bf\",\"081cddd918358d12f3731345ee9b0952332fcfd9d8f71de8d0232b01bcb14100\",\"6c8051ee0844e77d4b40b42087547b5c56152d2901b7e12abfccae77482bfe21\",\"5b893ad63883e3bf4eafe9c368ecfd8a97fbc0263fc23f7413a8538f7a4dae85\",\"45be8ad53098ceee8ce7b8fe4add451bbc39409a8b072a3b752f6f4dc9de2b4a\",\"c392c22f4be683a16c526477d5907b27fd2f50124197f827eb1a870186c8ba7d\",\"d60bf5bc6ed925c3c742b12b455527b367fdc5b8327d244ff4c920bee81728bd\",\"e77dcdd39e546459f6e0f78e345b5d92465dfc2d700e62094cfd60fe1b4f2a49\",\"5c080ae1ca1c93336a0fc21fec79909eeb1f06ca626ee23f692e97b9ee8e36eb\"],\"validCells\":248501}],\"packet\":{\"path\":\"temperature.json.gz\",\"size\":85054,\"sha256\":\"6ed9450d9300cdf55baee54fd00ed32677e982df22594a6a635948a1158a0859\"}}\n";
assert.equal(crypto.createHash('sha1').update('blob '+Buffer.byteLength(fixture)+'\0').update(fixture).digest('hex'),'eab8509faef925282b278ac55fb9e3046b92efb4');
const meta=JSON.parse(fixture),metaArgs=(slot,more={})=>({slot,now:slot+20000,httpStatus:200,metadataBytes:Buffer.byteLength(fixture),manifest:meta,...more});
const at1745=Date.parse('2026-12-27T17:45:00Z');
const current=epsManifestDecision(metaArgs(at1745));
assert.equal(current.state,'cadence_manifest_current');assert.equal(current.provider,'not_checked');
const behind=epsManifestDecision(metaArgs(source));
assert.equal(behind.state,'candidate_eps_full_inventory');assert.equal(behind.provider,'not_checked');assert.equal(behind.existingWorkflowMustCheckAll42,true);
for(const [field,value] of [['members',[1]],['run','2026-12-27T21:00:00Z'],['run','2026-12-27T15:00:00'],['frames',[]],['packet',{path:'wrong'}]]){
 assert.equal(epsManifestDecision(metaArgs(source,{manifest:{...meta,[field]:value}})).state,'eps_manifest_invalid');
}
const badHash=structuredClone(meta);badHash.frames[0].memberSha256[1]=badHash.frames[0].memberSha256[0];
assert.equal(epsManifestDecision(metaArgs(source,{manifest:badHash})).state,'eps_manifest_invalid');
assert.equal(epsManifestDecision(metaArgs(source,{metadataBytes:4097})).state,'eps_manifest_invalid');
assert.equal(epsManifestDecision(metaArgs(source,{httpStatus:503})).state,'eps_manifest_unknown');
assert.equal(epsManifestDecision(metaArgs(source,{httpStatus:404})).state,'candidate_eps_full_inventory');
assert.equal(epsManifestDecision(metaArgs(source,{now:source+90000})).state,'invalid_or_expired_slot');
console.log('PASS pure source/hourly priority, stale :55, pending hour protection, exact slot/claim/quota/ambiguity, unknown history, observed EPS publication metadata and separate provider status. No actual dispatch or provider call.');
