import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, ArrowRight, ArrowLeft, Sparkles, Check, AlertCircle, Users, ClipboardList, Scale, FileCheck2, Download, RotateCcw, Trash2, ShieldCheck, WandSparkles, CircleHelp, CheckCircle2, Menu, X, BookOpen, LogOut, Link2 } from 'lucide-react';
import { CATEGORIES, AI_REQUEST_TIMEOUT_MS, createProject, getComparison, prefillAlignedAgreement, getStats, getAgreementText, isValidProject, hasSavedAgreement } from './logic.js';

import './comparison.css';
import DecisionBoard from './DecisionBoard.jsx';
import SessionPanel, { SharedNotices, SYNC_LABELS } from './SessionPanel.jsx';
import { useSharedProject } from './useSharedProject.js';

const STORE_KEY = 'group09-ai-boundary-board-v1';
const steps = [{name:'Project setup',hint:'Set up your team'},{name:'Preferences',hint:'Two individual views'},{name:'Compare',hint:'Spot disagreements'},{name:'Agreement',hint:'Decide together'}];
const categoryText = (value) => CATEGORIES.find(x=>x.id===value)?.label ?? 'Not selected';
const getSaved = () => { try { const raw = JSON.parse(localStorage.getItem(STORE_KEY)); return isValidProject(raw) ? raw : null; } catch { return null; } };

function Chip({value, empty='Not selected'}) { return <span className={`chip ${value || 'empty'}`}>{value ? categoryText(value) : empty}</span>; }
function SectionHeading({eyebrow,title,subtitle}) {return <div className="section-heading"><div className="eyebrow">{eyebrow}</div><h2>{title}</h2><p>{subtitle}</p></div>}
function ChoiceButtons({value,onChange}) {return <div className="choices">{CATEGORIES.map(c=><button type="button" key={c.id} onClick={()=>onChange(c.id)} className={`choice ${c.id} ${value===c.id?'selected':''}`} aria-pressed={value===c.id}><span className="choice-dot"/>{c.label}{value===c.id&&<Check size={16}/>}</button>)}</div>}

function ComparisonTable({ rows, stats, members, viewer, sharedMode, onEdit, onSuggest, loading }) {
 const [filter, setFilter] = useState('all');
 const { total, compared, disagreements } = stats;
 const aligned = compared - disagreements;
 const filters = [
   ['all', 'All activities', total],
   ['disagreements', 'Disagreements', disagreements],
   ['aligned', 'Aligned', aligned],
   ['incomplete', 'Incomplete', total - compared],
 ];
 const rate = count => (100 * count / compared).toFixed(1) + '%';
 const status = row => !row.complete ? 'incomplete' : row.disagrees ? 'disagreements' : 'aligned';
 const count = filters.find(([key]) => key === filter)[2];

 return <>
   <p className="comparison-rates" role="status">
     {compared ? `Of the activities with both answers, ${rate(aligned)} agree and ${rate(disagreements)} disagree.`
       : 'Agreement rates will appear once both members answer the same activity.'}
   </p>
   <div className="comparison-filters" role="group" aria-label="Filter activities">
     {filters.map(([key, label, amount]) =>
       <button key={key} type="button" aria-pressed={key === filter} onClick={() => setFilter(key)}>
         {label} ({amount})
       </button>)}
   </div>
   <p className="comparison-key">Major means Allowed versus Not Allowed. Moderate means one member chose Limited and the other chose a different option.</p>
   {!count ? <p className="empty-message" role="status">
     {total ? 'No activities match this filter.' : 'Add activities in Project setup first.'}
   </p> : <div className="table-scroll">
     <table className="compare-table">
       <thead><tr><th>Activity</th><th>{members[0]}</th><th>{members[1]}</th><th>Result</th></tr></thead>
       <tbody>{rows.map((row, index) => {
         if (filter !== 'all' && status(row) !== filter) return null;
         const { activity, a, b, complete, disagrees } = row;
         const major = disagrees && a.category !== 'limited' && b.category !== 'limited';
         return <tr key={activity.id}>
           <td><strong>{activity.title}</strong>
             <button type="button" className="text-btn edit-answer" onClick={() => onEdit(index)}
               aria-label={`Edit ${members[viewer]}’s answer for ${activity.title}`}>
               {sharedMode ? 'Edit my answer' : `Edit ${members[viewer]}’s answer`}
             </button>
           </td>
           {[a, b].map((answer, seat) => <td key={seat}>
             <Chip value={answer?.category}/>
             {answer?.reason && <p className="reason-preview">“{answer.reason}”</p>}
           </td>)}
           <td>
             {!complete ? <span className="result pending">Incomplete</span>
               : disagrees ? <span className={`result disagree${major ? ' major' : ''}`}>
                 <AlertCircle size={14}/> Discuss · {major ? 'Major' : 'Moderate'}
               </span> : <span className="result agree"><Check size={14}/> Aligned</span>}
             {onSuggest && <button className="text-btn ai-trigger" disabled={!complete || loading}
               aria-label={`Get AI suggestions for ${activity.title}`} onClick={() => onSuggest(row)}>
               <Sparkles size={14}/> AI suggestions
             </button>}
           </td>
         </tr>;
       })}</tbody>
     </table>
   </div>}
 </>;
}

function SuggestionPanel({suggestion,onSkip,onRetry,onApply,canApply}) {
 const conditionsOnly=suggestion.conditionsOnly;
 return <div className="ai-panel" aria-busy={suggestion.loading}><div className="agreement-heading"><h3><Sparkles size={17}/> {conditionsOnly?'AI conditions':'AI suggestions'} · {suggestion.title}</h3><button className="text-btn" onClick={onSkip}>Skip <X size={15}/></button></div>{suggestion.loading?<p role="status">Preparing discussion suggestions… This may take up to a minute.</p>:suggestion.error?<div role="alert"><p>{suggestion.error}</p><button className="outline-btn" onClick={onRetry}>Try again</button></div>:<><p>{suggestion.data.summary}</p>{suggestion.data.questions.length>0&&<div className="ai-questions"><strong>Discuss these questions first</strong><ul>{suggestion.data.questions.map((question,i)=><li key={i}>{question}</li>)}</ul></div>}<div className="ai-options">{suggestion.data.options.map((option,i)=><article className="agreement-card" key={i}><Chip value={option.category}/><p>{option.condition}</p><p>{option.rationale}</p><button className="outline-btn" disabled={!canApply} onClick={()=>onApply(option)}>{conditionsOnly?'Use for condition':'Use as draft'} <ArrowRight size={16}/></button></article>)}</div><p>{conditionsOnly?'Using a suggestion fills only the conditions field. Review it together.':canApply?'Using a draft fills a proposed policy. Both members must review and confirm it.':'Finish both members’ choices for every activity before using a draft.'}</p></>}</div>;
}

// sharedOptions is passed only by tests, to point the shared-project client at a test server.
export default function App({sharedOptions}) {
 // The project on this device lives in localStorage. A shared project comes from the server
 // (src/sharedClient.js) and never replaces or changes the project on this device.
 const [localProject,setLocalProject] = useState(getSaved);
 const shared = useSharedProject(sharedOptions);
 const sharedMode = shared.status !== 'idle';
 const project = sharedMode ? shared.project : localProject;
 const setProject = setLocalProject; // every setProject call below changes only the project on this device
 const [sharing,setSharing] = useState(false);
 const [leaving,setLeaving] = useState(false);
 const canEditSetup = !sharedMode || shared.seat === 0;
 // A reloaded page of a shared project returns to the step and activity this tab showed (see getView in src/sharedClient.js).
 const [restoredView] = useState(()=>shared.client.getView());
 const [page,setPage] = useState(()=>Number.isSafeInteger(restoredView?.page)&&restoredView.page>0&&restoredView.page<steps.length?restoredView.page:0);
 const [draft,setDraft] = useState({name:'Programming Group Assignment',memberA:'Student A',memberB:'Student B'});
 const [person,setPerson] = useState(0);
 const viewer = sharedMode ? shared.seat : person;
 const [activity,setActivity] = useState(()=>Number.isSafeInteger(restoredView?.activity)&&restoredView.activity>0?restoredView.activity:0);
 const [toast,setToast] = useState('');
 const [navOpen,setNavOpen] = useState(false);
 const [suggestion,setSuggestion] = useState(null);
 const rows = useMemo(()=>project ? getComparison(project) : [],[project]);
 const stats = useMemo(()=>project ? getStats(project) : null,[project]);
 const aiLed = project?.decisionMode === 'ai';
 const savedAgreementExists = hasSavedAgreement(project);
 useEffect(()=>{if(localProject) localStorage.setItem(STORE_KEY,JSON.stringify(localProject));else localStorage.removeItem(STORE_KEY)},[localProject]);
 useEffect(()=>{if(sharedMode)shared.client.saveView({page,activity})},[sharedMode,shared.client,page,activity]);
 // An activity removed on another device, or after the step was kept, can leave the index past the last activity.
 useEffect(()=>{const last=Math.max(0,(project?.activities.length??0)-1);if(sharedMode&&project&&activity>last)setActivity(last)},[sharedMode,project,activity]);
 const notify = (message) => {setToast(message); window.setTimeout(()=>setToast(''),3500)};
 const change = (fn) => {if(sharedMode)return;setSuggestion(null);setProject(old=>fn(structuredClone(old)))};
 // In a shared project each member can change only their own answers; the server knows which member this is.
 const setPref = (index,id,part,value) => sharedMode ? shared.client.setPreference(id,{[part]:value}) : change(p=>{if(aiLed) delete p.agreement[id];p.preferences[index][id] = {...p.preferences[index][id],[part]:value};return p});
 const setRules = (rules) => sharedMode ? shared.client.setRules(rules) : change(p=>({...p,rules,agreement:{}}));
 const setFinal = (id,part,value)=>change(p=>{p.agreement[id]={...p.agreement[id],[part]:value};return p});
 const addActivity = (title) => {const trimmed=title.trim();if(!trimmed)return;if(sharedMode){shared.client.addActivity(trimmed).then(r=>notify(r.ok?'Activity added':r.error));return}change(p=>{p.activities.push({id:`task-${Date.now()}`,title:trimmed,description:'Custom activity'});return p});notify('Activity added')};
 const removeActivity=(id)=>{if(sharedMode){shared.client.removeActivity(id).then(r=>{if(!r.ok)notify(r.error)});setActivity(0);return}change(p=>{p.activities=p.activities.filter(x=>x.id!==id);p.preferences.forEach(x=>delete x[id]);delete p.agreement[id];return p});setActivity(0)};
 const demo = () => {const p=createProject('Programming Group Assignment','Alex','Jamie');p.preferences[0]={brainstorm:{category:'allowed',reason:'Good for generating ideas'},coding:{category:'limited',reason:'AI code must be reviewed'},debug:{category:'allowed',reason:'Useful for finding bugs'},report:{category:'limited',reason:'Always proofread'}};p.preferences[1]={brainstorm:{category:'allowed',reason:'Helps us start'},coding:{category:'not_allowed',reason:'Prefer writing code manually'},debug:{category:'limited',reason:'Only for explanations'},report:{category:'limited',reason:'Always proofread'}};p.decisionMode='ai';p.rules='AI may be used freely for brainstorming. Submitted code must be written without AI. AI may explain debugging errors but may not generate fixes. AI may proofread the final report but may not draft it.';setProject(p);setPage(2);setSuggestion(null);notify('Sample project loaded. Try the compare tab!')};
 const reset=()=>{if(window.confirm('Clear the local project and start again?')){setProject(null);setPage(0);setSuggestion(null);notify('Project cleared')}};
 // Leaving forgets this tab's membership, and an invite code works only once, so the member is asked first.
 const leave=async()=>{if(leaving)return;setLeaving(true);try{if(shared.status!=='expired'){const saved=await shared.client.flush();const lost=!saved&&shared.client.hasUnsavedEdits()?'Some of your edits are not saved yet and will be lost. ':'';if(!window.confirm(`${lost}Leave the shared project? You will not be able to open it again from this tab.`))return}shared.client.leave();setPage(0);setActivity(0);setSuggestion(null);notify(localProject?'Back to the project on this device':'Left the shared project')}finally{setLeaving(false)}};
 const openShared=(kind)=>{setSharing(false);setPage(0);setActivity(0);setSuggestion(null);notify(kind==='create'?'Shared project started':'Joined the shared project')};
 const saveText=(p)=>{const blob=new Blob([getAgreementText(p).join('\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='ai-boundary-agreement.txt';a.click();URL.revokeObjectURL(url);notify('Agreement downloaded')};
 const download=()=>{if(!project)return;saveText(project)};
 // A shared project is exported from the latest version on the server, so both members get the same text.
 const exportShared=async()=>{const result=await shared.client.prepareExport();if(result.ok)saveText(result.project);else notify(result.error)};
 const rulesField = useRef(null);
 const rulesDialog = useRef(null);
 const [destination, setDestination] = useState(null);
 const missingRules = aiLed && !project.rules?.trim();
 const showWarning = destination !== null && missingRules && page === 0 && !sharing;
 useEffect(() => {
   if (showWarning) rulesDialog.current.showModal();
   else if (destination !== null) setDestination(null);
 }, [showWarning, destination]);
 const goToPage = n => {
   if (sharedMode) shared.client.flush();
   if (n === 3 && !aiLed && !sharedMode) setProject(prefillAlignedAgreement);
   setSharing(false);
   setPage(n);
   setNavOpen(false);
   setSuggestion(null);
 };
 const navigate = n => {
   if (page === 0 && n !== 0 && missingRules && !sharing) {
     setNavOpen(false);
     setDestination(n);
     return;
   }
   goToPage(n);
 };
 const allCompared = rows.length>0 && rows.every(r=>r.complete);
 const allDecided = !!project && rows.length>0 && rows.every(r=>r.final?.category);
 const nextLabel = aiLed?'View AI decisions':'Create agreement';
 // In a shared project each member answers only for themselves, so the Compare page says whose answers the next step is waiting for.
 // In a shared AI-led project, says who still has to enter the assignment rules that AI decisions need.
 const rulesNote = sharedMode&&aiLed&&project&&!project.rules?.trim() ? (canEditSetup?'Enter the assignment rules in Project setup to request AI decisions.':`AI decisions can be requested once ${project.members[0]} enters the assignment rules in Project setup.`) : '';
 const lockNote = (()=>{if(!sharedMode||!project||!rows.length||allCompared)return '';const left=i=>rows.filter(r=>!(i===0?r.a:r.b)?.category).length,count=n=>`${n} ${n===1?'activity':'activities'} left`,mine=left(shared.seat),theirs=left(1-shared.seat),partner=project.members[1-shared.seat];return `“${nextLabel}” becomes available once both members have answered every activity. ${[mine&&`You have ${count(mine)}`,theirs&&`${partner} has ${count(theirs)}`].filter(Boolean).join(', and ')}.`})();
 const recommend = async (row,conditionsOnly=false) => {
  if(!row?.complete || suggestion?.loading || (conditionsOnly&&!row.final?.category))return;
  const pending={id:row.activity.id,title:row.activity.title,conditionsOnly,loading:true};
  setSuggestion(pending);
  try {
   const response=await fetch('/api/recommendations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({activity:row.activity,preferences:[row.a,row.b],...(conditionsOnly?{agreement:{category:row.final.category,condition:row.final.condition||''}}:{})}),signal:AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS+15000)});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error || 'AI suggestions are unavailable. Please try again.');
   setSuggestion(old=>old===pending?{...pending,loading:false,data}:old);
  } catch(error) {
   const message=error.name==='TimeoutError'?'AI suggestions took too long. Please try again.':error instanceof SyntaxError?'AI suggestions are unavailable. Please check the server and try again.':error.message;
   setSuggestion(old=>old===pending?{...pending,loading:false,error:message}:old);
  }
 };
 const applySuggestion = (option) => {
  if(!allCompared || !suggestion?.data)return;
  const id=suggestion.id;
  if(suggestion.conditionsOnly){
   if(project.agreement[id]?.condition?.trim() && !window.confirm('Replace the existing conditions for this activity with this AI draft?'))return;
   setFinal(id,'condition',option.condition);notify('AI condition added. Review it together.');return;
  }
  if((project.agreement[id]?.category || project.agreement[id]?.condition) && !window.confirm('Replace the existing proposed policy for this activity with this AI draft?'))return;
  change(p=>{p.agreement[id]={category:option.category,condition:option.condition};return p});
  navigate(3);notify('AI draft added. Review it together.');
 };
 const suggestionPanel=suggestion&&<SuggestionPanel suggestion={suggestion} onSkip={()=>setSuggestion(null)} onRetry={()=>recommend(rows.find(r=>r.activity.id===suggestion.id),suggestion.conditionsOnly)} onApply={applySuggestion} canApply={allCompared}/>;
 return <div className="app-shell">
  <aside className={`sidebar ${navOpen?'open':''}`}>
   <div className="brand"><div className="brand-icon"><ShieldCheck size={24}/></div><div><strong>boundary<span>board</span></strong><small>AI collaboration workspace</small></div><button className="sidebar-close" onClick={()=>setNavOpen(false)} aria-label="Close menu"><X size={20}/></button></div>
   <div className="nav-label">WORKSPACE</div>
   <nav>{steps.map((s,i)=><button key={s.name} className={`nav-item ${page===i?'active':''}`} onClick={()=>navigate(i)} disabled={(!project&&i!==0)||(i===3&&!allCompared)}><span className="nav-number">{i+1}</span><span><strong>{s.name}</strong><small>{i===3&&(aiLed||!project)?'Read AI decisions':s.hint}</small></span>{page===i&&<ArrowRight size={16}/>}</button>)}</nav>
   <div className="sidebar-bottom"><div className="sidebar-info"><Sparkles size={16}/><div><strong>{aiLed||!project?'Assignment rules first.':'Human decisions first.'}</strong><p>{aiLed||!project?'AI evaluates each activity against the assignment rules.':'The tool compares preferences. Your team makes the final call.'}</p></div></div><div className="team-tag">GROUP 09 <span>·</span> CP2 Prototype</div></div>
  </aside>
  <main className="main-content">
   <header className="topbar"><button className="mobile-menu" onClick={()=>setNavOpen(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> {steps[page].name}</div><div className="top-actions">{sharedMode?<div className={`autosave sync-${shared.status}`} role="status"><span className="status-dot"/>{SYNC_LABELS[shared.status]}{project&&<> · {project.members[shared.seat]}</>}</div>:<div className="autosave"><span className="status-dot"/>Saved locally</div>}{project && !aiLed && savedAgreementExists && <button type="button" className="subtle-btn" onClick={()=>navigate(3)}><FileCheck2 size={15}/> Edit saved agreement</button>}{sharedMode?<button onClick={leave} disabled={leaving} className="subtle-btn"><LogOut size={15}/> Leave shared project</button>:<>{project&&<button onClick={reset} className="subtle-btn"><RotateCcw size={15}/> Reset</button>}{!sharing&&<button type="button" onClick={()=>setSharing(true)} className="subtle-btn"><Link2 size={15}/> Work on two devices</button>}</>}</div></header>
   <div className="content-container">
    <div className="hero"><div><div className="hero-badge"><span/> WORK BETTER TOGETHER</div><h1>Set your team's <em>AI boundaries.</em></h1><p>{aiLed||!project?'Compare both perspectives and see how the assignment rules apply to each activity.':'Compare perspectives, find common ground, and write one shared AI agreement — together.'}</p></div><div className="hero-art" aria-hidden="true"><div className="art-circle circle-one"><Check size={26}/></div><div className="art-circle circle-two"><Scale size={34}/></div><div className="art-circle circle-three"><Users size={24}/></div></div></div>
    {sharing&&!sharedMode ? <SessionPanel client={shared.client} onCancel={()=>setSharing(false)} onOpened={openShared}/> : sharedMode&&!project ? <section className="panel workspace-panel"><p role="status">{shared.status==='expired'?(shared.error||'This shared project is no longer available.')+' Choose “Leave shared project” to continue on this device.':shared.status==='offline'?`Cannot reach the server. Trying again…${shared.client.hasUnsavedEdits()?' Your unsaved edits are kept and are saved when the connection returns.':''}`:'Opening the shared project…'}</p></section> : !project ? <div className="setup-grid"><section className="panel setup-panel"><SectionHeading eyebrow="STEP 01 / 04" title="Create your project" subtitle="Start with a project name and two teammates. You can use example data for a quick demo."/><form onSubmit={e=>{e.preventDefault();if(!draft.name.trim()||!draft.memberA.trim()||!draft.memberB.trim())return;setProject({...createProject(draft.name,draft.memberA,draft.memberB),decisionMode:'ai',rules:''});setPage(0);notify('Project created')}}><label>Project name<input required maxLength={80} placeholder="e.g. Programming Group Assignment" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><div className="two-col"><label>First member<input required maxLength={40} value={draft.memberA} onChange={e=>setDraft({...draft,memberA:e.target.value})}/></label><label>Second member<input required maxLength={40} value={draft.memberB} onChange={e=>setDraft({...draft,memberB:e.target.value})}/></label></div><button className="primary-btn" type="submit">Create project <ArrowRight size={17}/></button></form></section><div className="aside-stack"><div className="panel demo-panel"><div className="round-icon"><WandSparkles size={22}/></div><h3>Just exploring?</h3><p>Load a sample with two students and a few different opinions. Perfect for showing how the app works.</p><button className="outline-btn" onClick={demo}>Try sample project <ArrowRight size={17}/></button></div><div className="panel hint-panel"><CircleHelp size={19}/><p><strong>Quick tip</strong><br/>Each member should make their choices independently, then compare and discuss.</p></div></div></div> : <>
    <div className="project-strip"><div className="project-avatar"><ClipboardList size={22}/></div><div className="project-ident"><span>{sharedMode?'SHARED PROJECT':'YOUR PROJECT'}</span><strong>{project.name}</strong><small>{project.members.join(' & ')}</small></div><div className="project-stats"><div><strong>{stats.total}</strong><small>Activities</small></div><div><strong>{stats.disagreements}</strong><small>Differences</small></div><div><strong>{stats.resolved}</strong><small>Decisions</small></div></div></div>{sharedMode&&<SharedNotices shared={shared}/>}
    {page===0 && <section className="panel workspace-panel"><SectionHeading eyebrow="STEP 01 / 04" title="What are you working on?" subtitle="Review activities your teammates need to discuss. Add any that are specific to your project."/>
     {aiLed && <div className="rules-field">
       <label htmlFor="assignment-rules">Assignment rules · Required for AI decisions</label>
       <p id="rules-help">{canEditSetup
         ? 'Paste the instructor’s AI policy. You can compare preferences without it. Changing the rules clears previous AI decisions.'
         : `Only ${project.members[0]} can change the assignment rules and activities.`}</p>
       <textarea id="assignment-rules" ref={rulesField} aria-describedby="rules-help rules-status"
         rows={5} maxLength={8000} value={project.rules ?? ''} readOnly={!canEditSetup}
         placeholder="Example: AI may explain errors but may not write code."
         onChange={e => setRules(e.target.value)} />
       <div className="rules-meta">
         <strong id="rules-status" role="status" className={missingRules ? 'missing' : ''}>
           {missingRules ? 'Rules missing · AI decisions and export unavailable' : 'Assignment rules provided'}
         </strong>
         <span>{project.rules?.length ?? 0} / 8,000</span>
       </div>
       {showWarning && <dialog ref={rulesDialog} className="rules-dialog" aria-labelledby="rules-title"
         aria-describedby="rules-message" onCancel={() => setDestination(null)}>
         <h3 id="rules-title">Assignment rules are missing</h3>
         <p id="rules-message">You can enter and compare preferences. AI decisions and export will be unavailable until {canEditSetup ? 'you enter' : `${project.members[0]} enters`} the rules.</p>
         <div>
           <button className="primary-btn" onClick={() => {
             rulesDialog.current.close();
             setDestination(null);
             rulesField.current.focus();
           }}>{canEditSetup ? 'Add rules now' : 'Back to setup'}</button>
           <button className="outline-btn" onClick={() => {
             setDestination(null);
             goToPage(destination);
           }}>Continue anyway</button>
         </div>
       </dialog>}
     </div>}
     <div className="activities-list">{project.activities.map((a,i)=><div className="activity-line" key={a.id}><div className="activity-index">{String(i+1).padStart(2,'0')}</div><div><strong>{a.title}</strong><p>{a.description}</p></div>{canEditSetup&&<button aria-label={`Remove ${a.title}`} className="icon-button remove" onClick={()=>removeActivity(a.id)}><Trash2 size={17}/></button>}</div>)}</div>{canEditSetup&&<form className="add-row" onSubmit={e=>{e.preventDefault();addActivity(e.currentTarget.elements.newActivity.value);e.currentTarget.reset()}}><input aria-label="New activity" name="newActivity" placeholder="Add another activity (e.g. Data analysis)" maxLength={80}/><button className="outline-btn" type="submit"><Plus size={17}/> Add</button></form>}<div className="panel-footer"><span>Two members will review each activity.</span><button className="primary-btn" onClick={()=>navigate(1)}>Set preferences <ArrowRight size={17}/></button></div></section>}
    {page===1 && <section className="panel workspace-panel"><SectionHeading eyebrow="STEP 02 / 04" title="Share your perspective" subtitle="Select one teammate and record how comfortable they are using AI for each activity."/><div className="member-switch">{project.members.map((name,i)=><button key={i} disabled={sharedMode&&i!==shared.seat} onClick={()=>{setPerson(i);setActivity(0)}} className={viewer===i?'active':''}><span className="member-avatar">{name.slice(0,1).toUpperCase()}</span>{name}{sharedMode&&i===shared.seat&&' (you)'}<small>{Object.values(project.preferences[i]).filter(x=>x.category).length}/{project.activities.length} done</small></button>)}</div>{project.activities.length>0?<><div className="question-layout"><div className="activity-tabs">{project.activities.map((a,i)=><button key={a.id} className={activity===i?'active':''} onClick={()=>setActivity(i)}><span>{String(i+1).padStart(2,'0')}</span>{a.title}{project.preferences[viewer][a.id]?.category&&<CheckCircle2 size={15}/>}</button>)}</div><div className="question-box"><div className="question-top"><span>ACTIVITY {activity+1} OF {project.activities.length}</span><BookOpen size={19}/></div><h3>{project.activities[Math.min(activity,project.activities.length-1)]?.title}</h3><p className="question-desc">{project.activities[Math.min(activity,project.activities.length-1)]?.description}</p><div className="field-caption">HOW SHOULD AI BE USED?</div><ChoiceButtons value={project.preferences[viewer][project.activities[Math.min(activity,project.activities.length-1)].id]?.category} onChange={value=>setPref(viewer,project.activities[Math.min(activity,project.activities.length-1)].id,'category',value)}/><label className="reason-label">Reason or concern (optional)<textarea rows="3" maxLength={2000} placeholder="Explain why you chose this option…" value={project.preferences[viewer][project.activities[Math.min(activity,project.activities.length-1)].id]?.reason||''} onChange={e=>setPref(viewer,project.activities[Math.min(activity,project.activities.length-1)].id,'reason',e.target.value)}/></label><div className="question-footer"><button className="text-btn" onClick={()=>setActivity(Math.max(0,activity-1))} disabled={activity===0}><ArrowLeft size={17}/> Previous</button>{activity < project.activities.length-1 ? <button className="primary-btn" onClick={()=>setActivity(activity+1)}>Next activity <ArrowRight size={17}/></button> : <button className="primary-btn" onClick={()=>{if(viewer===0&&!sharedMode){setPerson(1);setActivity(0)}else navigate(2)}}>{viewer===0&&!sharedMode?'Switch to second member':'Compare choices'} <ArrowRight size={17}/></button>}</div></div></div></>:<div className="empty-message">Add activities in Project setup first.</div>}</section>}
    {page===2&&<section className="panel workspace-panel"><SectionHeading eyebrow="STEP 03 / 04" title="See where you stand" subtitle="Compare answers side by side. Different choices are highlighted for discussion."/><div className="comparison-summary"><div className="summary-icon"><Scale size={21}/></div><div><strong>{stats.disagreements} disagreement{stats.disagreements!==1?'s':''} found</strong><p>{stats.compared} out of {stats.total} activities have both answers.</p></div><button className="outline-btn" onClick={()=>navigate(1)}>Edit answers</button></div>{!aiLed&&<p className="ai-disclosure">Optional AI suggestions send the selected activity, choices and reasons to the configured AI provider. Review any draft together.</p>}{rulesNote&&<div className="shared-notices"><div className="shared-notice"><span>{rulesNote}</span></div></div>}
     <ComparisonTable rows={rows} stats={stats} members={project.members}
       viewer={viewer} sharedMode={sharedMode}
       onEdit={index => { setActivity(index); navigate(1); }}
       onSuggest={aiLed ? null : recommend} loading={suggestion?.loading} />
     {suggestionPanel}<div className="panel-footer"><span>{lockNote||(aiLed?'The model uses the assignment rules to decide each policy.':'Only your team can decide the final policy.')}</span><button className="primary-btn" disabled={!allCompared} onClick={()=>navigate(3)}>{nextLabel} <ArrowRight size={17}/></button></div></section>}
    {page===3&&aiLed&&<DecisionBoard project={project} rows={rows} setProject={setProject} editRules={()=>navigate(0)} download={sharedMode?exportShared:download} {...(sharedMode?{requestDecision:shared.client.requestDecision,pendingId:shared.snapshot?.pendingDecision,errors:shared.snapshot?.decisionErrors,rulesNote}:{})}/>}
    {page===3&&!aiLed&&<section className="panel workspace-panel"><SectionHeading eyebrow="STEP 04 / 04" title="Make it official" subtitle="Discuss every activity and record the final decision. These decisions are made by people, not AI."/><div className="agreement-note"><ShieldCheck size={19}/><span>Talk through each difference before making a final decision. A saved choice does not imply both people have approved it. Optional AI suggestions send the activity, both perspectives and this proposed policy/condition to the configured AI provider.</span></div><div className="agreements">{rows.map((r,i)=><article className="agreement-card" key={r.activity.id}><div className="agreement-heading"><div><span>ACTIVITY {String(i+1).padStart(2,'0')}</span><h3>{r.activity.title}</h3></div>{r.disagrees?<span className="result disagree"><AlertCircle size={14}/> Different views</span>:r.complete?<span className="result agree"><Check size={14}/> Same view</span>:<span className="result pending">Not compared</span>}</div><div className="previous-choices"><span>{project.members[0]}: <Chip value={r.a?.category}/></span><span>{project.members[1]}: <Chip value={r.b?.category}/></span></div><div className="field-caption">AGREED AI POLICY</div><ChoiceButtons value={r.final?.category} onChange={value=>setFinal(r.activity.id,'category',value)}/><label className="reason-label">Conditions or restrictions<input placeholder="e.g. All AI-generated content must be reviewed" value={r.final?.condition||''} maxLength={500} onChange={e=>setFinal(r.activity.id,'condition',e.target.value)}/></label><button className="text-btn ai-trigger" disabled={!r.complete || !r.final?.category || suggestion?.loading} aria-label={`Get AI condition suggestions for ${r.activity.title}`} onClick={()=>recommend(r,true)}><Sparkles size={14}/> AI suggestions</button>{!r.final?.category&&<p className="ai-disclosure">Choose an AI policy before requesting conditions.</p>}{suggestion?.conditionsOnly&&suggestion.id===r.activity.id&&suggestionPanel}</article>)}</div><div className="download-panel"><div className="round-icon"><FileCheck2 size={23}/></div><div><strong>{stats.resolved} of {stats.total} policies recorded</strong><p>{allDecided?'All activities have a proposed final decision. Confirm them together before using the agreement.':'Finish the final decisions to prepare your agreement.'}</p></div><button className="primary-btn" disabled={!allDecided} onClick={download}><Download size={17}/> Export .txt</button></div></section>}
    <div className="footer-note">Made for Group 09 · CSIC30216 · Prototype v0.1 <span>{sharedMode?'Shared project kept in the server’s memory until the server stops':'Project saved only in this browser'}</span></div>
    </>}
   </div>
  </main>{navOpen&&<button className="mobile-overlay" onClick={()=>setNavOpen(false)} aria-label="Close menu"/>}{toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
 </div>;
}
