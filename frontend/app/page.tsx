"use client";

import { useState, useEffect } from "react";
import {
  BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// ─── SVG Icons ────────────────────────────────────────────────────────────────
const PlaneIcon = ({size=20,color="currentColor"}:{size?:number;color?:string}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} xmlns="http://www.w3.org/2000/svg">
    <path d="M21 16v-2l-8-5V3.5C13 2.67 12.33 2 11.5 2S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
  </svg>
);
const SpinIcon = () => (
  <svg className="spin-me" width={16} height={16} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2"/>
    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
  </svg>
);

// ─── Constants ────────────────────────────────────────────────────────────────
const API = "http://127.0.0.1:8000/api";

const AIRPORTS = [
  {code:"ATL",city:"Atlanta",        state:"GA",full:"Hartsfield-Jackson Atlanta Int'l"},
  {code:"ORD",city:"Chicago",        state:"IL",full:"O'Hare International"},
  {code:"DFW",city:"Dallas",         state:"TX",full:"Dallas / Fort Worth International"},
  {code:"DEN",city:"Denver",         state:"CO",full:"Denver International"},
  {code:"LAX",city:"Los Angeles",    state:"CA",full:"Los Angeles International"},
  {code:"JFK",city:"New York",       state:"NY",full:"John F. Kennedy International"},
  {code:"SFO",city:"San Francisco",  state:"CA",full:"San Francisco International"},
  {code:"SEA",city:"Seattle",        state:"WA",full:"Seattle-Tacoma International"},
];

const DIST:Record<string,Record<string,number>> = {
  ATL:{ORD:606,DFW:731,DEN:1199,LAX:1946,JFK:760, SFO:2139,SEA:2182},
  ORD:{ATL:606,DFW:802,DEN:920, LAX:1745,JFK:740, SFO:1846,SEA:1720},
  DFW:{ATL:731,ORD:802,DEN:641, LAX:1235,JFK:1391,SFO:1464,SEA:1660},
  DEN:{ATL:1199,ORD:920,DFW:641,LAX:862, JFK:1621,SFO:949, SEA:1024},
  LAX:{ATL:1946,ORD:1745,DFW:1235,DEN:862,JFK:2475,SFO:337,SEA:954},
  JFK:{ATL:760,ORD:740,DFW:1391,DEN:1621,LAX:2475,SFO:2586,SEA:2422},
  SFO:{ATL:2139,ORD:1846,DFW:1464,DEN:949,LAX:337,JFK:2586,SEA:679},
  SEA:{ATL:2182,ORD:1720,DFW:1660,DEN:1024,LAX:954,JFK:2422,SFO:679},
};

const AIRLINES = [
  {code:"DL",name:"Delta",    full:"Delta Air Lines",   abbr:"Delta"},
  {code:"AA",name:"American", full:"American Airlines", abbr:"American"},
  {code:"UA",name:"United",   full:"United Airlines",   abbr:"United"},
  {code:"WN",name:"Southwest",full:"Southwest Airlines",abbr:"Southwest"},
  {code:"AS",name:"Alaska",   full:"Alaska Airlines",   abbr:"Alaska"},
  {code:"B6",name:"JetBlue",  full:"JetBlue Airways",   abbr:"JetBlue"},
  {code:"NK",name:"Spirit",   full:"Spirit Airlines",   abbr:"Spirit"},
  {code:"F9",name:"Frontier", full:"Frontier Airlines", abbr:"Frontier"},
];

const TIME_SLOTS = [
  {id:"early",    label:"Early Morning",sub:"05:00–08:00",hour:6 },
  {id:"morning",  label:"Morning",      sub:"08:00–12:00",hour:9 },
  {id:"afternoon",label:"Afternoon",    sub:"12:00–17:00",hour:14},
  {id:"evening",  label:"Evening",      sub:"17:00–21:00",hour:17},
  {id:"night",    label:"Night",        sub:"21:00–00:00",hour:21},
];

const WEATHER = [
  {id:"clear", label:"Clear",   desc:"Excellent visibility", vis:10.0,prec:0.00,wnd:0.7},
  {id:"cloudy",label:"Cloudy",  desc:"Reduced brightness",  vis:9.0, prec:0.00,wnd:1.0},
  {id:"rainy", label:"Rain",    desc:"Active precipitation", vis:5.5, prec:0.35,wnd:1.4},
  {id:"stormy",label:"Storm",   desc:"Severe conditions",   vis:2.5, prec:0.90,wnd:2.2},
  {id:"foggy", label:"Fog",     desc:"Low visibility",      vis:1.5, prec:0.00,wnd:0.8},
  {id:"snowy", label:"Snow",    desc:"Winter conditions",   vis:3.5, prec:0.50,wnd:1.6},
];

const WX_ICON:Record<string,string> = {clear:"☀",cloudy:"⛅",rainy:"🌧",stormy:"⛈",foggy:"🌫",snowy:"❄"};

const MW:Record<number,{t:number;w:number}> = {
  1:{t:30,w:16},2:{t:34,w:14},3:{t:47,w:12},4:{t:57,w:10},
  5:{t:67,w:9}, 6:{t:77,w:8}, 7:{t:83,w:9}, 8:{t:81,w:8},
  9:{t:72,w:9},10:{t:60,w:10},11:{t:47,w:12},12:{t:34,w:15},
};

const MON  =["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS =["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const PIE_C=["#22c55e","#60a5fa","#f59e0b","#a78bfa","#f87171"];

// ─── Types ────────────────────────────────────────────────────────────────────
interface Prediction {
  probability:number; status:string; confidence_score:number;
  shap_contributions:{name:string;shap_value:number}[];
  human_explanation:string;
}
interface DStats {
  summary:{total_flights:number;delay_rate:number;ontime_rate:number;avg_delay_duration:number};
  airlines:{airline:string;delay_rate:number;avg_delay:number}[];
  destinations:{destination:string;total:number;delayed:number;delay_rate:number;avg_delay:number}[];
  trends:{
    monthly:{month:number;delay_rate:number}[];
    weekday:{day_of_week:number;name:string;delay_rate:number}[];
    hourly:{scheduled_dept_hour:number;delay_rate:number}[];
  };
  causes_percentages:Record<string,number>;
}
interface Insights {
  best_hour:number;        best_hour_rate:number;
  best_airline:string;    best_airline_rate:number;
  best_month:string;      best_month_rate:number;
  worst_airport:string;   worst_airport_rate:number;
  recommendations:{id:string;title:string;text:string;type:string}[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const tomorrow=()=>{const d=new Date();d.setDate(d.getDate()+1);return d.toISOString().split("T")[0];};
const today   =()=>new Date().toISOString().split("T")[0];

function riskInfo(status:string){
  const m:{[k:string]:{color:string;bg:string;border:string;label:string}} = {
    "On Time":    {color:"#22c55e",bg:"rgba(34,197,94,0.07)",  border:"rgba(34,197,94,0.28)", label:"On Time"},
    "Low Risk":   {color:"#eab308",bg:"rgba(234,179,8,0.07)",  border:"rgba(234,179,8,0.28)", label:"Low Risk"},
    "Medium Risk":{color:"#f97316",bg:"rgba(249,115,22,0.07)", border:"rgba(249,115,22,0.28)",label:"Medium Risk"},
    "High Risk":  {color:"#ef4444",bg:"rgba(239,68,68,0.07)",  border:"rgba(239,68,68,0.28)", label:"High Risk"},
  };
  return m[status]??m["High Risk"];
}

// Shared dark tooltip
const DarkTip=({active,payload,label}:{active?:boolean;payload?:{name:string;value:number;color:string}[];label?:string})=>{
  if(!active||!payload?.length)return null;
  return(
    <div style={{background:"#0c1120",border:"1px solid rgba(255,255,255,0.08)",borderRadius:9,padding:"9px 14px",boxShadow:"0 8px 28px rgba(0,0,0,0.6)"}}>
      <p style={{color:"#3d4f6a",fontSize:11,marginBottom:4,fontWeight:600}}>{label}</p>
      {payload.map((p,i)=><p key={i} style={{color:p.color,fontSize:13,fontWeight:700}}>{p.name}: {p.value?.toFixed(1)}{p.name?.includes("Rate")||p.name?.includes("%")?"% ":" min"}</p>)}
    </div>
  );
};

// Step dot indicator
const StepDot=({n,done}:{n:number;done:boolean})=>(
  <div style={{
    width:26,height:26,borderRadius:"50%",flexShrink:0,
    display:"flex",alignItems:"center",justifyContent:"center",
    fontSize:11,fontWeight:800,
    background:done?"linear-gradient(135deg,#166534,#22c55e)":"var(--s3)",
    color:done?"#fff":"var(--t3)",
    boxShadow:done?"0 0 8px rgba(34,197,94,0.3)":"none",
    transition:"all 0.3s",
  }}>{done?"✓":n}</div>
);

// ─── CHECK FLIGHT ─────────────────────────────────────────────────────────────
function CheckFlight() {
  // ← All empty by default: user must select everything
  const [from,   setFrom]   = useState("");
  const [to,     setTo]     = useState("");
  const [date,   setDate]   = useState(tomorrow());
  const [slot,   setSlot]   = useState("");
  const [al,     setAl]     = useState("");
  const [wx,     setWx]     = useState("");
  const [result, setResult] = useState<Prediction|null>(null);
  const [loading,setLoading]= useState(false);
  const [error,  setError]  = useState<string|null>(null);

  const same = from !== "" && to !== "" && from === to;
  const routeOk = Boolean(from && to && !same);
  const isReady = Boolean(routeOk && date && slot && al && wx);

  // Step completion tracking
  const stepDone=[routeOk, Boolean(date && slot), Boolean(al), Boolean(wx)];
  const doneCount=stepDone.filter(Boolean).length;

  async function predict(){
    if(!isReady)return;
    setLoading(true);setResult(null);setError(null);
    try{
      const d=new Date(date+"T12:00:00");
      const mon=d.getMonth()+1;
      const dow=d.getDay()===0?7:d.getDay();
      const hr =TIME_SLOTS.find(s=>s.id===slot)?.hour??14;
      const dt =DIST[from]?.[to]??1200;
      const mw =MW[mon]??{t:65,w:10};
      const w  =WEATHER.find(w=>w.id===wx)!;
      const res=await fetch(`${API}/predict`,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          airline:al,origin:from,destination:to,
          month:mon,day_of_week:dow,scheduled_dept_hour:hr,distance:dt,
          weather_temp:mw.t,weather_wind_speed:+(mw.w*w.wnd).toFixed(1),
          weather_visibility:w.vis,weather_precipitation:w.prec,
        }),
      });
      if(!res.ok)throw new Error();
      setResult(await res.json());
      setTimeout(()=>document.getElementById("res")?.scrollIntoView({behavior:"smooth",block:"start"}),120);
    }catch{setError("Unable to connect to the prediction server. Please ensure the backend is running.");}
    finally{setLoading(false);}
  }

  // Derived (safe — only compute when values are set)
  const fromAp = AIRPORTS.find(a=>a.code===from);
  const toAp   = AIRPORTS.find(a=>a.code===to);
  const slotO  = TIME_SLOTS.find(s=>s.id===slot);
  const wxO    = WEATHER.find(w=>w.id===wx);
  const alO    = AIRLINES.find(a=>a.code===al);
  const dist   = (from&&to)?DIST[from]?.[to]??0:0;
  const dateO  = date?new Date(date+"T12:00:00"):null;
  const s      = result?riskInfo(result.status):null;

  const inBox={padding:"13px 16px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)",marginBottom:14,fontSize:13,color:"var(--t2)",lineHeight:1.6} as const;

  return(
    <div className="space-y-4">

      {/* ═══ MAIN FORM CARD ═══ */}
      <div className="card fade-up" style={{padding:0}}>

        {/* Card header */}
        <div style={{padding:"17px 28px",borderBottom:"1px solid var(--b1)",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16}}>
          <div>
            <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.12em",textTransform:"uppercase",color:"var(--t3)"}}>AI Prediction Engine</p>
            <h2 style={{fontSize:16,fontWeight:800,color:"var(--t1)",marginTop:2}}>Flight Delay Risk Analysis</h2>
          </div>
          {/* Step progress dots */}
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            {[1,2,3,4].map((n,i)=>(
              <div key={n} style={{display:"flex",alignItems:"center",gap:6}}>
                <StepDot n={n} done={stepDone[i]}/>
                {i<3&&<div style={{width:22,height:1,background:stepDone[i]?"rgba(34,197,94,0.4)":"var(--b1)",transition:"background 0.3s"}}/>}
              </div>
            ))}
            <div style={{marginLeft:12,fontSize:11,fontWeight:600,color:isReady?"#86efac":"var(--t3)"}}>
              {doneCount}/4 complete
            </div>
          </div>
        </div>

        <div style={{padding:28}}>

          {/* ── STEP 1: Route ── */}
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
            <StepDot n={1} done={stepDone[0]}/>
            <div>
              <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)"}}>Step 01</p>
              <p style={{fontSize:14,fontWeight:700,color:"var(--t1)"}}>Select your route</p>
            </div>
          </div>

          <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
            <div style={{flex:1}}>
              <label className="field-label">Departure Airport</label>
              <select id="from" className="f-select" value={from}
                onChange={e=>{setFrom(e.target.value);setResult(null);}}>
                <option value="" disabled>— Select departure city —</option>
                {AIRPORTS.map(a=>(
                  <option key={a.code} value={a.code}>{a.code} · {a.city}, {a.state}</option>
                ))}
              </select>
              {fromAp&&<p style={{fontSize:11,color:"var(--t3)",marginTop:5,fontWeight:500}}>{fromAp.full}</p>}
            </div>

            <button className="swap-btn" style={{marginTop:28}} title="Swap airports"
              onClick={()=>{if(from||to){setFrom(to);setTo(from);setResult(null);}}}>
              ⇄
            </button>

            <div style={{flex:1}}>
              <label className="field-label">Arrival Airport</label>
              <select id="to" className="f-select" value={to}
                onChange={e=>{setTo(e.target.value);setResult(null);}}>
                <option value="" disabled>— Select destination city —</option>
                {AIRPORTS.filter(a=>a.code!==from).map(a=>(
                  <option key={a.code} value={a.code}>{a.code} · {a.city}, {a.state}</option>
                ))}
              </select>
              {toAp&&<p style={{fontSize:11,color:"var(--t3)",marginTop:5,fontWeight:500}}>{toAp.full}</p>}
            </div>

            {routeOk&&dist>0&&(
              <div style={{flexShrink:0,textAlign:"center",padding:"10px 18px",borderRadius:10,
                background:"var(--gd)",border:"1px solid rgba(34,197,94,0.2)",marginTop:28}}>
                <p style={{fontSize:9,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--t3)"}}>Route</p>
                <p style={{fontSize:17,fontWeight:900,color:"var(--t1)",marginTop:2}}>{dist.toLocaleString()}</p>
                <p style={{fontSize:9,color:"var(--t3)",fontWeight:600}}>miles</p>
              </div>
            )}
          </div>

          {same&&<p style={{marginTop:10,fontSize:12,color:"#f59e0b",fontWeight:600}}>⚠ Departure and destination airports must be different.</p>}
          {routeOk&&fromAp&&toAp&&(
            <div style={{marginTop:12,...inBox}}>
              <strong style={{color:"var(--t1)"}}>{fromAp.city} ({from}) → {toAp.city} ({to})</strong>
              &nbsp;·&nbsp;{fromAp.full} &nbsp;→&nbsp; {toAp.full}
              {dateO&&<span style={{float:"right",color:"var(--t3)",fontSize:12}}>{DAYS[dateO.getDay()]}, {MON[dateO.getMonth()]} {dateO.getDate()}, {dateO.getFullYear()}</span>}
            </div>
          )}

          <div className="hr-fade"/>

          {/* ── STEP 2 & 3: Side by side ── */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:28}}>

            {/* Step 2: Date & Time */}
            <div>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                <StepDot n={2} done={stepDone[1]}/>
                <div>
                  <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)"}}>Step 02</p>
                  <p style={{fontSize:14,fontWeight:700,color:"var(--t1)"}}>Travel date &amp; departure time</p>
                </div>
              </div>

              <div style={{marginBottom:16}}>
                <label className="field-label">Departure Date</label>
                <input id="date" type="date" className="f-input" value={date} min={today()}
                  onChange={e=>{setDate(e.target.value);setResult(null);}}/>
              </div>

              <label className="field-label">Time of Departure</label>
              {!slot&&(
                <p style={{fontSize:12,color:"var(--t3)",marginBottom:8,fontStyle:"italic"}}>Select a departure window below</p>
              )}
              <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:6}}>
                {TIME_SLOTS.map(s=>(
                  <button key={s.id} id={`t-${s.id}`} className={`opt-btn ${slot===s.id?"sel":""}`}
                    onClick={()=>{setSlot(s.id);setResult(null);}}>
                    <span style={{fontSize:10,fontWeight:700,letterSpacing:"0.02em"}}>{s.label.split(" ")[0]}</span>
                    <span style={{fontSize:9,color:slot===s.id?"#86efac":"var(--t3)"}}>{s.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Airline */}
            <div>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                <StepDot n={3} done={stepDone[2]}/>
                <div>
                  <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)"}}>Step 03</p>
                  <p style={{fontSize:14,fontWeight:700,color:"var(--t1)"}}>Select airline carrier</p>
                </div>
              </div>

              {!al&&(
                <p style={{fontSize:12,color:"var(--t3)",marginBottom:10,fontStyle:"italic"}}>Choose the airline you are flying with</p>
              )}
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6}}>
                {AIRLINES.map(a=>(
                  <button key={a.code} id={`al-${a.code}`} className={`opt-btn ${al===a.code?"sel":""}`}
                    onClick={()=>{setAl(a.code);setResult(null);}}>
                    <span style={{fontSize:13,fontWeight:800,letterSpacing:"0.02em",color:al===a.code?"#86efac":"var(--t1)"}}>{a.code}</span>
                    <span style={{fontSize:9,color:al===a.code?"#86efac":"var(--t3)",marginTop:1}}>{a.abbr}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="hr-fade"/>

          {/* ── STEP 4: Weather ── */}
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
            <StepDot n={4} done={stepDone[3]}/>
            <div>
              <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)"}}>Step 04</p>
              <p style={{fontSize:14,fontWeight:700,color:"var(--t1)"}}>Expected weather conditions</p>
            </div>
          </div>

          {!wx&&<p style={{fontSize:12,color:"var(--t3)",marginBottom:10,fontStyle:"italic"}}>Select the anticipated weather on your travel day</p>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:8}}>
            {WEATHER.map(w=>(
              <button key={w.id} id={`wx-${w.id}`} className={`opt-btn ${wx===w.id?"sel-sky":""}`}
                onClick={()=>{setWx(w.id);setResult(null);}}>
                <span style={{fontSize:22,lineHeight:1}}>{WX_ICON[w.id]}</span>
                <span style={{fontSize:11,fontWeight:700,marginTop:2}}>{w.label}</span>
                <span style={{fontSize:9,color:wx===w.id?"#93c5fd":"var(--t3)",marginTop:1}}>{w.desc}</span>
              </button>
            ))}
          </div>

          <div className="hr-fade"/>

          {/* ── Summary bar ── */}
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:14,
            padding:"11px 16px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)"}}>
            <span style={{fontSize:10,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--t3)"}}>Flight Summary</span>
            {routeOk&&fromAp&&toAp
              ?<span className="badge badge-blue">✈ {from} → {to}</span>
              :<span style={{fontSize:11,color:"var(--t3)",fontStyle:"italic"}}>Route not selected</span>}
            {slotO &&<span className="badge badge-blue">{slotO.sub}</span>}
            {alO   &&<span className="badge badge-green">{alO.full}</span>}
            {wxO   &&<span className="badge badge-blue">{WX_ICON[wx]} {wxO.label}</span>}
            {!isReady&&<span style={{marginLeft:"auto",fontSize:11,color:"var(--t3)",fontStyle:"italic"}}>{4-doneCount} step{4-doneCount!==1?"s":""} remaining</span>}
          </div>

          {error&&(
            <div style={{marginBottom:14,padding:"11px 16px",background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.25)",borderRadius:10,color:"#fca5a5",fontSize:13,fontWeight:600}}>
              ⚠ {error}
            </div>
          )}

          <button id="check-btn" className="cta-btn" onClick={predict} disabled={loading||!isReady}>
            {loading
              ?<span style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8}}><SpinIcon/>Analyzing {dist.toLocaleString()} mile route…</span>
              :<span style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
                  <PlaneIcon size={17} color="#fff"/>
                  {isReady?"Run Delay Prediction":"Complete all 4 steps to predict"}
               </span>}
          </button>
        </div>
      </div>

      {/* ═══ EMPTY STATE ═══ */}
      {!result&&!loading&&(
        <div className="fade-up" style={{borderRadius:16,border:"1px solid var(--b1)",padding:"36px",textAlign:"center",background:"var(--s1)"}}>
          <div style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:56,height:56,borderRadius:16,background:"var(--s2)",border:"1px solid var(--b1)",color:"var(--t3)",marginBottom:16}}>
            <PlaneIcon size={26}/>
          </div>
          <p style={{fontSize:15,fontWeight:700,color:"var(--t2)",marginBottom:6}}>
            {doneCount===0?"Complete the form above to run a prediction":`${doneCount} of 4 steps complete — ${4-doneCount} more to go`}
          </p>
          <p style={{fontSize:12,color:"var(--t3)"}}>
            The XGBoost model will analyze 12 risk factors including route, airline, weather &amp; time of day.
          </p>
          {doneCount>0&&(
            <div style={{marginTop:16,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
              {[1,2,3,4].map((n,i)=>(
                <div key={n} style={{display:"flex",alignItems:"center",gap:6}}>
                  <div style={{width:22,height:22,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
                    fontSize:10,fontWeight:800,
                    background:stepDone[i]?"linear-gradient(135deg,#166534,#22c55e)":"var(--s3)",
                    color:stepDone[i]?"#fff":"var(--t3)"}}>
                    {stepDone[i]?"✓":n}
                  </div>
                  {i<3&&<div style={{width:14,height:1,background:stepDone[i]?"rgba(34,197,94,0.4)":"var(--b1)"}}/>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══ RESULT ═══ */}
      {result&&s&&(
        <div id="res" className="pop-in" style={{borderRadius:18,overflow:"hidden",border:`1px solid ${s.border}`,boxShadow:`0 0 40px ${s.bg},0 4px 30px rgba(0,0,0,0.5)`}}>

          {/* Header */}
          <div style={{background:`linear-gradient(135deg,${s.bg},rgba(0,0,0,0))`,borderBottom:`1px solid ${s.border}`,padding:"24px 28px",display:"flex",flexWrap:"wrap",alignItems:"center",gap:20}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                <span className={`badge ${result.status==="On Time"?"badge-green":result.status.includes("Low")?"badge-amber":result.status.includes("Medium")?"badge-amber":"badge-red"}`} style={{fontSize:12,fontWeight:700,padding:"4px 12px"}}>
                  {s.label}
                </span>
                <span className="badge" style={{background:"rgba(255,255,255,0.05)",border:"1px solid var(--b1)",color:"var(--t3)",fontSize:10}}>
                  Confidence: {result.confidence_score}%
                </span>
              </div>
              <h3 style={{fontSize:24,fontWeight:900,color:s.color,lineHeight:1.2,marginBottom:4}}>
                {result.status==="On Time"
                  ?"This flight is likely to depart on schedule."
                  :result.status==="Low Risk"
                  ?"Minor delay risk detected for this route."
                  :result.status==="Medium Risk"
                  ?"Moderate delay probability — monitor this flight."
                  :"Elevated delay risk — plan accordingly."}
              </h3>
              {fromAp&&toAp&&alO&&(
                <p style={{fontSize:13,color:"var(--t2)"}}>{fromAp.city} → {toAp.city} · {alO.full} · {slotO?.label??""}</p>
              )}
            </div>
            <div style={{display:"flex",gap:10,flexShrink:0}}>
              {[
                {l:"Delay Probability",v:`${result.probability}%`,    c:s.color   },
                {l:"AI Confidence",    v:`${result.confidence_score}%`,c:"#86efac"},
                {l:"Route Distance",   v:`${dist.toLocaleString()} mi`,c:"#93c5fd"},
              ].map((x,i)=>(
                <div key={i} style={{background:"rgba(0,0,0,0.35)",backdropFilter:"blur(8px)",borderRadius:12,
                  padding:"13px 20px",textAlign:"center",minWidth:115,border:"1px solid rgba(255,255,255,0.06)"}}>
                  <p style={{fontSize:26,fontWeight:900,color:x.c,lineHeight:1}}>{x.v}</p>
                  <p style={{fontSize:10,color:"var(--t3)",marginTop:4,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.05em"}}>{x.l}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Body */}
          <div style={{background:"var(--s1)",padding:28}}>
            {/* Risk gradient bar */}
            <div style={{marginBottom:22}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:7,fontSize:10,fontWeight:700,letterSpacing:"0.05em",textTransform:"uppercase"}}>
                <span style={{color:"#22c55e"}}>On Time</span>
                <span style={{color:"#eab308"}}>Low Risk</span>
                <span style={{color:"#f97316"}}>Medium</span>
                <span style={{color:"#ef4444"}}>High Risk</span>
              </div>
              <div style={{height:8,borderRadius:99,background:"linear-gradient(90deg,#22c55e 0%,#eab308 38%,#f97316 65%,#ef4444 100%)",position:"relative"}}>
                <div style={{
                  position:"absolute",top:"50%",transform:"translate(-50%,-50%)",
                  left:`clamp(4px,${result.probability}%,calc(100% - 4px))`,
                  width:18,height:18,borderRadius:"50%",
                  background:s.color,border:"3px solid #fff",
                  boxShadow:`0 0 12px ${s.color},0 2px 8px rgba(0,0,0,0.6)`,
                  transition:"left 0.6s cubic-bezier(.34,1.4,.64,1)",
                }}/>
              </div>
            </div>

            {/* Flight summary pill row */}
            {fromAp&&toAp&&alO&&slotO&&wxO&&(
              <div style={{display:"flex",flexWrap:"wrap",gap:"8px 16px",marginBottom:18,
                padding:"11px 16px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)",fontSize:12,color:"var(--t2)"}}>
                <span><strong style={{color:"var(--t1)"}}>{fromAp.city} ({from}) → {toAp.city} ({to})</strong></span>
                <span>·</span>
                {dateO&&<span>{DAYS[dateO.getDay()]}, {MON[dateO.getMonth()]} {dateO.getDate()}</span>}
                <span>·</span>
                <span>{slotO.sub}</span>
                <span>·</span>
                <span style={{color:"#86efac",fontWeight:600}}>{alO.full}</span>
                <span>·</span>
                <span>{WX_ICON[wx]} {wxO.label}</span>
              </div>
            )}

            {/* AI Analysis */}
            <div style={{padding:"16px 18px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)",marginBottom:result.status!=="On Time"?18:0}}>
              <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--t3)",marginBottom:8}}>AI Analysis</p>
              <p style={{fontSize:13,color:"var(--t1)",lineHeight:1.8}}>{result.human_explanation}</p>
            </div>

            {/* Recommendations */}
            {result.status!=="On Time"&&(
              <>
                <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--t3)",marginBottom:12}}>Recommendations to reduce risk</p>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
                  {[
                    {n:"01",title:"Depart early morning",body:"Flights before 09:00 show significantly lower delay rates. Consider rebooking to an earlier slot."},
                    {n:"02",title:"Travel mid-week",      body:"Tuesday and Wednesday consistently have lower air traffic and faster gate turnarounds."},
                    {n:"03",title:"Allow connection time", body:"If connecting, allow a minimum 90-minute layover. Tight connections amplify delay risk significantly."},
                  ].map((t,i)=>(
                    <div key={i} style={{padding:"14px 16px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)"}}>
                      <p style={{fontSize:10,fontWeight:700,color:"var(--t3)",marginBottom:6,letterSpacing:"0.06em"}}>REC {t.n}</p>
                      <p style={{fontWeight:700,fontSize:12,color:s.color,marginBottom:5}}>{t.title}</p>
                      <p style={{fontSize:11,color:"var(--t2)",lineHeight:1.65}}>{t.body}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── STATISTICS ───────────────────────────────────────────────────────────────
function Statistics() {
  const [data,setData]=useState<DStats|null>(null);
  const [load,setLoad]=useState(true);
  useEffect(()=>{fetch(`${API}/dashboard-stats`).then(r=>r.json()).then(d=>{setData(d);setLoad(false);}).catch(()=>setLoad(false));},[]);

  if(load)return<div style={{textAlign:"center",padding:"80px",color:"var(--t2)",fontSize:14}}>Loading analytics data…</div>;
  if(!data)return<div style={{textAlign:"center",padding:"80px",color:"#ef4444",fontSize:14}}>⚠ Failed to load data. Verify backend connection.</div>;

  const pie=Object.entries(data.causes_percentages).map(([name,value])=>({name,value}));

  return(
    <div className="space-y-5">
      {/* KPIs */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}}>
        {[
          {label:"Flights Analyzed",val:data.summary.total_flights.toLocaleString(),sub:"across 8 US airports",col:"#60a5fa"},
          {label:"On-Time Rate",    val:`${data.summary.ontime_rate}%`,             sub:"departed as scheduled",col:"#22c55e"},
          {label:"Delay Rate",      val:`${data.summary.delay_rate}%`,             sub:"experienced delay",    col:"#f59e0b"},
          {label:"Average Delay",   val:`${data.summary.avg_delay_duration} min`,   sub:"when delayed",         col:"#a78bfa"},
        ].map((k,i)=>(
          <div key={i} className="kpi-card" style={{position:"relative",overflow:"hidden"}}>
            <div style={{position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,transparent,${k.col}88,transparent)`}}/>
            <p style={{fontSize:24,fontWeight:900,color:k.col,lineHeight:1,marginBottom:5}}>{k.val}</p>
            <p style={{fontSize:12,fontWeight:700,color:"var(--t2)"}}>{k.label}</p>
            <p style={{fontSize:11,color:"var(--t3)",marginTop:2}}>{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts row 1 */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        <div className="chart-card">
          <p className="chart-title">Monthly Delay Trend (%)</p>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={data.trends.monthly.map(d=>({...d,month:MON[d.month-1]}))}>
              <defs>
                <linearGradient id="gG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#22c55e" stopOpacity={0.18}/>
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="month" tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false} unit="%"/>
              <Tooltip content={<DarkTip/>}/>
              <Area type="monotone" dataKey="delay_rate" name="Delay Rate" stroke="#22c55e" strokeWidth={2} fill="url(#gG)" dot={{fill:"#22c55e",r:3,strokeWidth:0}}/>
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <p className="chart-title">Delay Rate by Departure Hour (%)</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.trends.hourly.map(d=>({...d,h:`${String(d.scheduled_dept_hour).padStart(2,"0")}:00`}))}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="h" tick={{fill:"#3d4f6a",fontSize:10}} axisLine={false} tickLine={false} interval={3}/>
              <YAxis tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false} unit="%"/>
              <Tooltip content={<DarkTip/>}/>
              <Bar dataKey="delay_rate" name="Delay Rate" radius={[4,4,0,0]}>
                {data.trends.hourly.map((d,i)=>(
                  <Cell key={i} fill={d.delay_rate<40?"#22c55e":d.delay_rate<60?"#f59e0b":"#ef4444"}/>
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts row 2 */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14}}>
        <div className="chart-card">
          <p className="chart-title">Delay Rate by Day of Week (%)</p>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={data.trends.weekday}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="name" tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false} unit="%"/>
              <Tooltip content={<DarkTip/>}/>
              <Bar dataKey="delay_rate" name="Delay Rate" radius={[4,4,0,0]}>
                {data.trends.weekday.map((d,i)=>(
                  <Cell key={i} fill={d.day_of_week===2||d.day_of_week===3?"#22c55e":d.day_of_week===5||d.day_of_week===7?"#ef4444":"#60a5fa"}/>
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <p className="chart-title">Airline Delay Rate (%)</p>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={data.airlines} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false}/>
              <XAxis type="number" tick={{fill:"#3d4f6a",fontSize:11}} axisLine={false} tickLine={false} unit="%"/>
              <YAxis type="category" dataKey="airline" tick={{fill:"#8a9bbf",fontSize:12,fontWeight:600}} axisLine={false} tickLine={false} width={28}/>
              <Tooltip content={<DarkTip/>}/>
              <Bar dataKey="delay_rate" name="Delay Rate" radius={[0,4,4,0]}>
                {data.airlines.map((a,i)=><Cell key={i} fill={a.delay_rate<20?"#22c55e":a.delay_rate<25?"#f59e0b":"#ef4444"}/>)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-card">
          <p className="chart-title">Delay Cause Distribution</p>
          <ResponsiveContainer width="100%" height={150}>
            <PieChart>
              <Pie data={pie} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                {pie.map((_,i)=><Cell key={i} fill={PIE_C[i%PIE_C.length]}/>)}
              </Pie>
              <Tooltip formatter={(v:number)=>`${v.toFixed(1)}%`}
                contentStyle={{background:"#0c1120",border:"1px solid rgba(255,255,255,0.08)",borderRadius:8,color:"#e8eef8"}}/>
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5" style={{marginTop:8}}>
            {pie.map((p,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:8}}>
                <div style={{width:8,height:8,borderRadius:2,background:PIE_C[i%PIE_C.length],flexShrink:0}}/>
                <span style={{flex:1,fontSize:11,color:"var(--t2)"}}>{p.name}</span>
                <span style={{fontSize:11,fontWeight:700,color:PIE_C[i%PIE_C.length]}}>{p.value.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Airport table */}
      <div className="chart-card">
        <p className="chart-title">Airport Performance Summary</p>
        <table style={{width:"100%",borderCollapse:"collapse"}}>
          <thead>
            <tr style={{borderBottom:"1px solid var(--b1)"}}>
              {["IATA","Airport Name","Total Flights","Delayed","Delay Rate","Avg Delay"].map(h=>(
                <th key={h} style={{textAlign:"left",padding:"8px 12px",fontSize:10,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase",color:"var(--t3)"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.destinations.map((d,i)=>{
              const ap=AIRPORTS.find(a=>a.code===d.destination);
              const c=d.delay_rate>60?"#f87171":d.delay_rate>40?"#fcd34d":"#86efac";
              return(
                <tr key={i} style={{borderBottom:"1px solid rgba(255,255,255,0.03)",cursor:"default",transition:"background 0.15s"}}
                  onMouseEnter={e=>(e.currentTarget.style.background="rgba(255,255,255,0.02)")}
                  onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
                  <td style={{padding:"11px 12px"}}><span style={{fontWeight:800,fontSize:14,color:"#86efac",letterSpacing:"0.05em"}}>{d.destination}</span></td>
                  <td style={{padding:"11px 12px",fontWeight:500,fontSize:13,color:"var(--t1)"}}>{ap?.full??d.destination}</td>
                  <td style={{padding:"11px 12px",color:"var(--t2)",fontSize:13}}>{d.total.toLocaleString()}</td>
                  <td style={{padding:"11px 12px",color:"var(--t2)",fontSize:13}}>{d.delayed.toLocaleString()}</td>
                  <td style={{padding:"11px 12px"}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <div style={{width:70,height:5,background:"var(--s3)",borderRadius:99}}>
                        <div style={{height:5,borderRadius:99,width:`${Math.min(d.delay_rate,100)}%`,background:c}}/>
                      </div>
                      <span style={{fontSize:13,fontWeight:700,color:c}}>{d.delay_rate}%</span>
                    </div>
                  </td>
                  <td style={{padding:"11px 12px",color:"var(--t2)",fontSize:13}}>{d.avg_delay} min</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── OPERATIONAL INSIGHTS ─────────────────────────────────────────────────────
function TravelTips() {
  const [ins,setIns]=useState<Insights|null>(null);
  useEffect(()=>{fetch(`${API}/insights`).then(r=>r.json()).then(setIns).catch(()=>{});},[]);

  const tips=[
    {n:"01",title:"Depart in the early morning",      body:"Flights before 09:00 have the lowest delay rates. Cascading delays from prior flights haven't accumulated — aircraft and crews are rested and on schedule.",  border:"#22c55e"},
    {n:"02",title:"Choose Tuesday or Wednesday",      body:"Mid-week departures see 20–30% lower delay rates than peak days. Friday evenings and Sunday afternoons consistently rank as the highest-risk windows.",       border:"#60a5fa"},
    {n:"03",title:"Monitor weather 48 hours prior",  body:"Weather disruptions propagate across entire networks. Light precipitation at either your origin or destination can cascade into 60+ minute delays system-wide.", border:"#f59e0b"},
    {n:"04",title:"Prefer non-stop itineraries",     body:"Each connection introduces an independent delay risk. A 2-hour non-stop consistently outperforms a 3.5-hour connecting itinerary in total elapsed time.",       border:"#22c55e"},
    {n:"05",title:"Select carriers with low delay rates",body:ins?`${AIRLINES.find(a=>a.code===ins.best_airline)?.full??ins.best_airline} leads reliability with a ${ins.best_airline_rate.toFixed(1)}% delay rate across this dataset. Carrier selection meaningfully impacts on-time performance.`:"Carrier reliability varies significantly by route and season. Consult the Statistics tab for a full carrier breakdown.",border:"#a78bfa"},
    {n:"06",title:"Build in schedule buffer",        body:"Domestic connections require a minimum 90-minute layover. Tight connections amplify cascading risk — a single upstream delay becomes a missed flight downstream.",border:"#f97316"},
  ];

  return(
    <div className="space-y-5">
      {/* Live performance snapshot */}
      {ins&&(
        <div className="card" style={{padding:26,background:"linear-gradient(135deg,rgba(34,197,94,0.05),rgba(96,165,250,0.03))"}}>
          <p style={{fontSize:10,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)",marginBottom:16}}>Live Performance Snapshot</p>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
            {[
              {label:"Optimal Departure",   val:`${String(ins.best_hour).padStart(2,"0")}:00`,           sub:`${ins.best_hour_rate.toFixed(1)}% delay rate`},
              {label:"Top Carrier",         val:AIRLINES.find(a=>a.code===ins.best_airline)?.name??ins.best_airline, sub:`${ins.best_airline_rate.toFixed(1)}% delay rate`},
              {label:"Best Travel Month",   val:ins.best_month,                                           sub:`${ins.best_month_rate.toFixed(1)}% delay rate`},
              {label:"Highest Risk Hub",    val:ins.worst_airport,                                        sub:`${ins.worst_airport_rate.toFixed(1)}% delay rate`},
            ].map((f,i)=>(
              <div key={i} style={{background:"var(--s1)",borderRadius:12,padding:"16px 18px",border:"1px solid var(--b1)",textAlign:"center"}}>
                <p style={{fontSize:18,fontWeight:900,color:"var(--t1)",lineHeight:1,marginBottom:5}}>{f.val}</p>
                <p style={{fontSize:11,fontWeight:700,color:"var(--t2)"}}>{f.label}</p>
                <p style={{fontSize:10,color:"var(--t3)",marginTop:3}}>{f.sub}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tips - 2 col */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        {tips.map((tip,i)=>(
          <div key={i} className="tip-card" style={{borderLeftColor:tip.border}}>
            <div style={{display:"flex",gap:16,alignItems:"flex-start"}}>
              <div style={{flexShrink:0,padding:"6px 10px",borderRadius:8,background:"var(--s2)",border:"1px solid var(--b1)"}}>
                <p style={{fontSize:10,fontWeight:800,letterSpacing:"0.06em",color:tip.border}}>REC</p>
                <p style={{fontSize:16,fontWeight:900,color:"var(--t1)",lineHeight:1}}>{tip.n}</p>
              </div>
              <div>
                <p style={{fontWeight:700,fontSize:13,color:"var(--t1)",marginBottom:7,lineHeight:1.3}}>{tip.title}</p>
                <p style={{fontSize:12,color:"var(--t2)",lineHeight:1.7}}>{tip.body}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Model information */}
      <div className="chart-card">
        <p className="chart-title">About the Prediction Model</p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12}}>
          {[
            {label:"Algorithm",       val:"XGBoost"},
            {label:"Training Records",val:"12,000"},
            {label:"Model Accuracy",  val:"88% AUC"},
            {label:"Features Used",   val:"12 variables"},
          ].map((f,i)=>(
            <div key={i} style={{textAlign:"center",padding:"18px 16px",background:"var(--s2)",borderRadius:10,border:"1px solid var(--b1)"}}>
              <p style={{fontSize:18,fontWeight:900,color:"var(--t1)",lineHeight:1,marginBottom:5}}>{f.val}</p>
              <p style={{fontSize:11,color:"var(--t3)",fontWeight:600}}>{f.label}</p>
            </div>
          ))}
        </div>
        <p style={{marginTop:16,fontSize:12,color:"var(--t3)",lineHeight:1.7}}>
          The model was trained on synthetic US domestic flight data and uses gradient-boosted decision trees to assess delay probability.
          Input features include route, airline carrier, departure time, day of week, month, and weather conditions.
          SHAP (SHapley Additive exPlanations) values are used to generate human-readable explanations for each prediction.
        </p>
      </div>
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────
type Tab="check"|"stats"|"tips";

export default function App() {
  const [tab,setTab]=useState<Tab>("check");
  const [ai, setAi] =useState<{model_loaded?:boolean}|null>(null);

  useEffect(()=>{fetch(`${API}/health`).then(r=>r.json()).then(setAi).catch(()=>{});},[]);

  const TABS:[Tab,string,string][]=[
    ["check","Prediction",  "Flight Prediction"],
    ["stats","Analytics",   "Analytics"],
    ["tips", "Insights",    "Operational Insights"],
  ];

  const HERO:{[k in Tab]:{title:string;sub:string}}={
    check:{title:"Flight Delay Risk Predictor",        sub:"Select your route, date, airline, and weather conditions — the AI model will assess delay probability across 12 risk factors."},
    stats:{title:"Network Performance Analytics",     sub:"Aggregated delay statistics across 12,000 flights, 8 major US airports, and 8 commercial airlines."},
    tips: {title:"Operational Insights & Best Practices",sub:"Data-driven recommendations derived from historical flight performance to help minimize delay exposure."},
  };
  const h=HERO[tab];

  return(
    <>
      <div className="ambient"/>
      <div className="page-wrap">

        {/* HEADER */}
        <header style={{position:"sticky",top:0,zIndex:50,background:"rgba(6,9,15,0.96)",backdropFilter:"blur(20px)",borderBottom:"1px solid var(--b1)"}}>
          <div style={{maxWidth:1440,margin:"0 auto",padding:"0 40px",height:60,display:"flex",alignItems:"center",justifyContent:"space-between",gap:20}}>
            {/* Logo */}
            <div style={{display:"flex",alignItems:"center",gap:11,flexShrink:0}}>
              <div style={{width:34,height:34,borderRadius:10,background:"linear-gradient(135deg,#166534,#22c55e)",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 0 14px rgba(34,197,94,0.35)"}}>
                <PlaneIcon size={18} color="#fff"/>
              </div>
              <div>
                <div style={{fontWeight:800,fontSize:16,color:"var(--t1)",letterSpacing:"-0.01em",lineHeight:1}}>SkyPulse</div>
                <div style={{fontSize:9,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:"var(--t3)",marginTop:1}}>Flight Intelligence Platform</div>
              </div>
            </div>

            {/* Nav */}
            <nav style={{display:"flex",gap:2,background:"var(--s2)",padding:4,borderRadius:10,border:"1px solid var(--b1)"}}>
              {TABS.map(([id,,label])=>(
                <button key={id} id={`tab-${id}`} className={`nav-tab ${tab===id?"active":""}`} onClick={()=>setTab(id as Tab)}>
                  {label}
                </button>
              ))}
            </nav>

            {/* Status pill */}
            <div style={{display:"flex",alignItems:"center",gap:8,padding:"5px 13px",background:"var(--s2)",border:"1px solid var(--b1)",borderRadius:99,flexShrink:0}}>
              <div className={ai?.model_loaded?"pulse-dot":""} style={{width:7,height:7,borderRadius:"50%",background:ai?.model_loaded?"#22c55e":"#ef4444",flexShrink:0}}/>
              <span style={{fontSize:11,fontWeight:600,color:"var(--t2)"}}>{ai?.model_loaded?"Model Ready":"Connecting"}</span>
            </div>
          </div>
        </header>

        {/* HERO */}
        <div style={{borderBottom:"1px solid var(--b1)",padding:"44px 40px 38px",background:"linear-gradient(180deg,rgba(34,197,94,0.04) 0%,transparent 100%)"}}>
          <div style={{maxWidth:1440,margin:"0 auto"}}>
            <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:20,flexWrap:"wrap"}}>
              <div>
                <h1 style={{fontSize:36,fontWeight:900,color:"var(--t1)",lineHeight:1.18,marginBottom:10,letterSpacing:"-0.02em"}}>{h.title}</h1>
                <p style={{fontSize:14,color:"var(--t2)",maxWidth:560,lineHeight:1.7}}>{h.sub}</p>
              </div>
              {tab==="check"&&(
                <div style={{display:"flex",gap:10,flexShrink:0,alignItems:"center"}}>
                  {[{l:"XGBoost v2",c:"badge-green"},{l:"SHAP Explainability",c:"badge-blue"},{l:"88% AUC",c:"badge-blue"}].map((b,i)=>(
                    <span key={i} className={`badge ${b.c}`}>{b.l}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CONTENT */}
        <main style={{flex:1,maxWidth:1440,width:"100%",margin:"0 auto",padding:"28px 40px 80px"}}>
          {tab==="check"&&<CheckFlight/>}
          {tab==="stats"&&<Statistics/>}
          {tab==="tips" &&<TravelTips/>}
        </main>

        {/* FOOTER */}
        <footer style={{borderTop:"1px solid var(--b1)",padding:"16px 40px",background:"rgba(6,9,15,0.9)"}}>
          <div style={{maxWidth:1440,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}>
            <span style={{fontSize:11,color:"var(--t3)"}}>SkyPulse Flight Intelligence Platform · Powered by XGBoost + SHAP</span>
            <div style={{display:"flex",gap:8}}>
              {["XGBoost","SHAP","FastAPI","Next.js","TypeScript"].map(t=>(
                <span key={t} className="badge badge-blue" style={{fontSize:10}}>{t}</span>
              ))}
            </div>
          </div>
        </footer>

      </div>
    </>
  );
}
