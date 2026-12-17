import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BatteryCharging,
  BatteryWarning,
  Check,
  ChevronDown,
  CircleHelp,
  Cpu,
  Crosshair,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  ShieldHalf,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { soundEngine } from "./soundEngine";

const API = "/api";
const DEFAULT_MODELS = [
  "Compact-E1",
  "Crossover-X2",
  "Hatch-E3",
  "Pickup-E7",
  "SUV-E5",
  "Sedan-E1",
  "Sport-E9",
  "Van-E4",
];
const initialForm = {
  vehicle_model: DEFAULT_MODELS[0],
  pack_capacity_kwh: 64,
  claimed_range_km: 420,
  age: 2.4,
  ageUnit: "years",
  cycle_count: 480,
  avg_daily_distance_km: 42,
  fast_charge_ratio: 0.25,
  avg_ambient_temp_c: 28,
  service_count: 2,
};

const fields = [
  {
    key: "pack_capacity_kwh",
    label: "Battery pack capacity",
    unit: "kWh",
    min: 5,
    max: 250,
    step: 0.5,
    help: "Usable battery capacity in kilowatt-hours. Usually listed in the vehicle spec sheet.",
  },
  {
    key: "claimed_range_km",
    label: "Claimed OEM range",
    unit: "km",
    min: 20,
    max: 1500,
    step: 1,
    help: "The manufacturer-stated full-charge driving range used for the real-world comparison.",
  },
  {
    key: "cycle_count",
    label: "Total charge cycles",
    unit: "cycles",
    min: 0,
    max: 20000,
    step: 1,
    help: "Estimated equivalent full charge cycles accumulated over the battery's life.",
  },
  {
    key: "avg_daily_distance_km",
    label: "Avg. daily driving",
    unit: "km / day",
    min: 0,
    max: 2000,
    step: 1,
    help: "Typical distance the vehicle covers each day.",
  },
  {
    key: "avg_ambient_temp_c",
    label: "Average ambient temp",
    unit: "°C",
    min: -40,
    max: 65,
    step: 1,
    help: "Typical outdoor temperature where the vehicle is driven and charged.",
  },
  {
    key: "service_count",
    label: "Battery service count",
    unit: "visits",
    min: 0,
    max: 100,
    step: 1,
    help: "Scheduled BMS & battery health checkups recorded for the vehicle.",
  },
];

const sectionIcons = [BatteryCharging, MapPin, ShieldHalf, Zap, ShieldAlert, Sparkles];

async function postJson(path, payload) {
  const response = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Request failed (${response.status})`);
  }
  return data;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function riskClass(risk) {
  return risk === "Low" ? "low" : risk === "Moderate" ? "moderate" : "high";
}

function toPayload(form) {
  return {
    vehicle_model: form.vehicle_model,
    pack_capacity_kwh: Number(form.pack_capacity_kwh),
    claimed_range_km: Number(form.claimed_range_km),
    battery_age_days: Math.round(
      Number(form.age) * (form.ageUnit === "years" ? 365 : 1),
    ),
    cycle_count: Number(form.cycle_count),
    avg_daily_distance_km: Number(form.avg_daily_distance_km),
    fast_charge_ratio: Number(form.fast_charge_ratio),
    avg_ambient_temp_c: Number(form.avg_ambient_temp_c),
    service_count: Number(form.service_count),
  };
}

function Button({ children, className = "", onClick, disabled, type = "button" }) {
  return (
    <button
      className={`button ${className}`}
      onClick={onClick}
      disabled={disabled}
      type={type}
    >
      {children}
    </button>
  );
}

function Brand({ compact = false }) {
  return (
    <div className="brand">
      <div className="brand-mark">
        <Zap size={18} fill="currentColor" />
      </div>
      <div>
        <div className="brand-name">VOLT<span>DOOM</span></div>
        {!compact && <div className="brand-sub">SURVIVAL INTELLIGENCE</div>}
      </div>
    </div>
  );
}

function Topbar({ muted, toggleMute, online, step, back }) {
  return (
    <header className="topbar">
      <button className="brand-button" onClick={back} aria-label="Return to dashboard">
        <Brand />
      </button>
      <div className="nav-center">
        <span className="nav-status"><span className="status-dot" /> SYSTEM {online ? "ONLINE" : "OFFLINE"}</span>
        <span className="nav-divider" />
        <span className="nav-mode">{step === "landing" ? "FIELD INTELLIGENCE / 01" : "DIAGNOSTIC HUD / 02"}</span>
      </div>
      <button className="sound-toggle" onClick={toggleMute} title={muted ? "Unmute sound effects" : "Mute sound effects"}>
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        <span>SFX {muted ? "OFF" : "ON"}</span>
      </button>
    </header>
  );
}

function Landing({ enter, online }) {
  return (
    <main className="landing">
      <div className="landing-grid" />
      <div className="scanline" />
      <div className="cataclysm" aria-hidden="true">
        <div className="cataclysm-halo" />
        <div className="cataclysm-core" />
        <div className="cataclysm-ring" />
      </div>
      <div className="radar radar-one"><div /><i /><b /></div>
      <div className="radar radar-two"><div /><i /></div>
      <div className="landing-content">
        <div className="event-ribbon"><span className="event-pulse" /> PLANETARY CONTINGENCY / RESPONSE WINDOW OPEN <span className="ribbon-code">VD-07</span></div>
        <div className="eyebrow"><span className="eyebrow-line" /> LAST-LIGHT FIELD INTELLIGENCE <span className="eyebrow-line" /></div>
        <h1>WHEN THE GRID GOES DARK.<br /><span>KNOW WHAT STILL RUNS.</span></h1>
        <p className="landing-copy">The horizon is uncertain. Your battery data shouldn’t be.<br className="desktop-break" /> Check the pack. Know your range. Choose your next move.</p>
        <Button className="button-primary enter-button" onClick={enter}>
          <Crosshair size={16} /> INITIALIZE SURVIVAL SCAN <ArrowRight size={16} />
        </Button>
        <div className="landing-footnote"><span className={`status-dot ${online ? "" : "offline"}`} /> {online ? "MODEL CORE CONNECTED" : "MODEL CORE UNREACHABLE"} <span className="foot-sep">/</span> 70% END-OF-LIFE THRESHOLD <span className="foot-sep">/</span> EVERY KILOMETER COUNTS</div>
      </div>
      <div className="landing-side side-left"><span>SECTOR 07.09.C</span><span>GRID STATUS / FAILING</span><span>SCAN MODE / SURVIVAL</span></div>
      <div className="landing-side side-right"><span>THREAT VECTOR / UNKNOWN</span><span>SAFE ZONE / UNCONFIRMED</span></div>
      <div className="landing-bottom"><span>INDEPENDENT BATTERY INTELLIGENCE <i>·</i> NO TELEMETRY STORED</span><span>BUILD 1.0.4 <b>●</b></span></div>
      <div className="landing-metric metric-left"><Activity size={13} /><span>GRID SIGNAL</span><strong>DEGRADING</strong></div>
      <div className="landing-metric metric-right"><BatteryCharging size={14} /><span>EVAC RANGE</span><strong>CALCULATE</strong></div>
    </main>
  );
}

function SectionHeading({ number, title, caption }) {
  return (
    <div className="section-heading">
      <span className="section-number">{number}</span>
      <div><h2>{title}</h2><p>{caption}</p></div>
    </div>
  );
}

function FieldLabel({ children, help }) {
  return (
    <span className="field-label">
      {children}
      <span className="help-wrap"><CircleHelp size={13} /><span className="tooltip">{help}</span></span>
    </span>
  );
}

function RangeInput({ field, value, onChange, onInteract }) {
  const progress = ((Number(value) - field.min) / (field.max - field.min)) * 100;
  return (
    <div className="range-field">
      <div className="range-readout"><strong>{Number(value).toLocaleString("en-US")}</strong><span>{field.unit}</span></div>
      <input
        type="range"
        min={field.min}
        max={field.max}
        step={field.step}
        value={value}
        aria-label={field.label}
        style={{ "--range-progress": `${progress}%` }}
        onChange={(event) => { onInteract(); onChange(event.target.value); }}
      />
      <div className="range-limits"><span>{field.min}</span><span>{field.max}</span></div>
    </div>
  );
}

function TelemetryForm({ form, setForm, models, onPredict, loading, error }) {
  const change = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  return (
    <section className="telemetry-layout">
      <div className="telemetry-main">
        <div className="page-intro">
          <div className="eyebrow left-eyebrow"><span className="eyebrow-line" /> BATTERY TELEMETRY / INPUT</div>
          <h1>Know what’s<br /><span>under the hood.</span></h1>
          <p>Enter the vehicle’s operating history. We’ll run the pack against the trained survival model — no guesswork, no brochure math.</p>
        </div>

        <form className="form-grid" onSubmit={onPredict}>
          <div className="form-panel vehicle-panel">
            <SectionHeading number="01" title="Vehicle identity" caption="Model archetype must match the trained fleet." />
            <label className="field-block">
              <FieldLabel help="Select one of the model archetypes used to train this battery health model.">Vehicle model</FieldLabel>
              <span className="select-wrap">
                <select required value={form.vehicle_model} onChange={(event) => { soundEngine.click(); change("vehicle_model", event.target.value); }}>
                  <option value="" disabled>SELECT MODEL ARCHETYPE</option>
                  {models.map((model) => <option key={model} value={model}>{model}</option>)}
                </select>
                <ChevronDown size={16} />
              </span>
              <span className="field-foot">MODEL CATEGORY <span className="live-tag">● LIVE</span></span>
            </label>
          </div>

          <div className="form-panel">
            <SectionHeading number="02" title="Pack & range" caption="Rated pack capacity and OEM claim." />
            <div className="slider-grid">
              {fields.slice(0, 2).map((field) => (
                <label key={field.key} className="field-block">
                  <FieldLabel help={field.help}>{field.label}</FieldLabel>
                  <RangeInput field={field} value={form[field.key]} onChange={(value) => change(field.key, value)} onInteract={soundEngine.click} />
                </label>
              ))}
            </div>
          </div>

          <div className="form-panel">
            <SectionHeading number="03" title="Age & usage" caption="Time, throughput, and daily duty cycle." />
            <div className="age-row">
              <label className="field-block age-control">
                <FieldLabel help="Battery age is converted to days for the model’s battery_age_days feature.">Vehicle age</FieldLabel>
                <div className="age-input">
                  <input aria-label="Vehicle age" type="number" min="0" max={form.ageUnit === "years" ? 27 : 10000} step={form.ageUnit === "years" ? 0.1 : 1} value={form.age} onChange={(event) => change("age", event.target.value)} />
                  <span className="unit-switch">
                    <button type="button" className={form.ageUnit === "years" ? "selected" : ""} onClick={() => { soundEngine.click(); change("ageUnit", "years"); }}>YR</button>
                    <button type="button" className={form.ageUnit === "days" ? "selected" : ""} onClick={() => { soundEngine.click(); change("ageUnit", "days"); }}>DAY</button>
                  </span>
                </div>
              </label>
              {fields.slice(2, 4).map((field) => (
                <label key={field.key} className="field-block">
                  <FieldLabel help={field.help}>{field.label}</FieldLabel>
                  <RangeInput field={field} value={form[field.key]} onChange={(value) => change(field.key, value)} onInteract={soundEngine.click} />
                </label>
              ))}
            </div>
          </div>

          <div className="form-panel">
            <SectionHeading number="04" title="Charge & climate" caption="Fast-charge exposure and operating temperature." />
            <div className="charge-temp-grid">
              <label className="field-block">
                <FieldLabel help="Share of charging sessions using DC fast charging. Model input is a ratio from 0.0 to 1.0.">DC fast-charge ratio</FieldLabel>
                <div className="range-field">
                  <div className="range-readout"><strong>{(Number(form.fast_charge_ratio) * 100).toFixed(0)}</strong><span>%</span></div>
                  <input type="range" min="0" max="1" step="0.01" value={form.fast_charge_ratio} style={{ "--range-progress": `${Number(form.fast_charge_ratio) * 100}%` }} aria-label="DC fast-charge ratio" onChange={(event) => { soundEngine.click(); change("fast_charge_ratio", event.target.value); }} />
                  <div className="range-limits"><span>0% · AC ONLY</span><span>100% · DC ONLY</span></div>
                </div>
              </label>
              <label className="field-block">
                <FieldLabel help={fields[4].help}>{fields[4].label}</FieldLabel>
                <RangeInput field={fields[4]} value={form.avg_ambient_temp_c} onChange={(value) => change("avg_ambient_temp_c", value)} onInteract={soundEngine.click} />
              </label>
            </div>
          </div>

          <div className="form-panel service-panel">
            <SectionHeading number="05" title="Service record" caption="Maintenance continuity matters." />
            <label className="field-block service-field">
              <FieldLabel help="Scheduled BMS & battery health checkups. Count documented battery service visits.">Battery health services</FieldLabel>
              <RangeInput field={fields[5]} value={form.service_count} onChange={(value) => change("service_count", value)} onInteract={soundEngine.click} />
            </label>
          </div>

          <div className="form-submit">
            {error && <div className="error-banner" role="alert"><ShieldAlert size={16} />{error}</div>}
            <div className="form-note"><ShieldCheck size={15} /> INPUTS ARE PROCESSED LOCALLY BY THE MODEL API</div>
            <Button className="button-primary predict-button" type="submit" disabled={loading || !models.length}>
              {loading ? <><span className="spinner" /> RUNNING DIAGNOSTIC...</> : <><Activity size={16} /> PREDICT SoH % <ArrowRight size={16} /></>}
            </Button>
          </div>
        </form>
      </div>

      <aside className="telemetry-aside">
        <div className="aside-card status-card">
          <div className="card-kicker"><Radio size={14} /> MODEL CORE</div>
          <div className="model-orb"><div className="orb-ring" /><Cpu size={24} /></div>
          <strong>SOH / LGBM</strong>
          <span>FEATURE-ALIGNED INFERENCE</span>
          <div className="aside-divider" />
          <div className="aside-stat"><span>MODEL INPUTS</span><b>8 + 1 HOT</b></div>
          <div className="aside-stat"><span>EOL THRESHOLD</span><b>70.0%</b></div>
          <div className="aside-stat"><span>DATA MODE</span><b className="emerald">EPHEMERAL</b></div>
        </div>
        <div className="aside-card protocol-card">
          <div className="card-kicker"><ShieldCheck size={14} /> FIELD PROTOCOL</div>
          <div className="protocol-row"><span>01</span><p>Match the vehicle archetype to its model category.</p></div>
          <div className="protocol-row"><span>02</span><p>Use documented service and charge-cycle data where possible.</p></div>
          <div className="protocol-row"><span>03</span><p>Confirm predicted SoH with an authorized battery inspection.</p></div>
        </div>
        <div className="aside-warning"><BatteryWarning size={16} /><p>MODEL ESTIMATE — NOT A SUBSTITUTE FOR A PHYSICAL BATTERY INSPECTION.</p></div>
      </aside>
    </section>
  );
}

function SurvivalGauge({ value, risk }) {
  const color = risk === "Low" ? "#00ff66" : risk === "Moderate" ? "#ffb800" : "#ff2a2a";
  const radius = 82;
  const circumference = 2 * Math.PI * radius;
  const dash = (Math.min(value, 100) / 100) * circumference;
  const markerAngle = 70 * 3.6 - 90;
  const marker = {
    x1: 100 + 72 * Math.cos((markerAngle * Math.PI) / 180),
    y1: 100 + 72 * Math.sin((markerAngle * Math.PI) / 180),
    x2: 100 + 91 * Math.cos((markerAngle * Math.PI) / 180),
    y2: 100 + 91 * Math.sin((markerAngle * Math.PI) / 180),
  };
  return (
    <div className="gauge-wrap">
      <svg viewBox="0 0 200 200" className="survival-gauge" role="img" aria-label={`Predicted state of health ${value} percent`}>
        <circle cx="100" cy="100" r={radius} className="gauge-track" />
        <circle cx="100" cy="100" r={radius} className="gauge-progress" style={{ stroke: color, strokeDasharray: `${dash} ${circumference}`, filter: `drop-shadow(0 0 8px ${color}70)` }} />
        <line x1={marker.x1} y1={marker.y1} x2={marker.x2} y2={marker.y2} className="gauge-threshold" />
        <circle cx={marker.x2} cy={marker.y2} r="3" className="threshold-dot" />
        <text x="100" y="95" textAnchor="middle" className="gauge-value">{value.toFixed(1)}<tspan className="gauge-percent">%</tspan></text>
        <text x="100" y="119" textAnchor="middle" className="gauge-label">PREDICTED SoH</text>
      </svg>
      <div className="gauge-key"><span className="key-line" /> 70% END-OF-LIFE</div>
    </div>
  );
}

function ResultHud({ result, form, suggestion, suggestLoading, suggestError, reportError, reportReady, onSuggest, onDownload, onEdit }) {
  const risk = result.risk_level;
  const style = riskClass(risk);
  const adviceSections = suggestion?.sections || [];
  return (
    <main className="results-page">
      <div className="result-topline">
        <div><div className="eyebrow left-eyebrow"><span className="eyebrow-line" /> DIAGNOSTIC COMPLETE / REPORT READY</div><h1>Battery survival<br /><span>assessment.</span></h1></div>
        <div className={`verdict-badge ${style}`}>
          <span className="verdict-icon">{risk === "Low" ? <ShieldCheck size={19} /> : risk === "Moderate" ? <ShieldHalf size={19} /> : <ShieldAlert size={19} />}</span>
          <div><span className="verdict-kicker">{result.risk_level} RISK / BUYER VERDICT</span><strong>{result.verdict}</strong><small>{result.verdict_detail}</small></div>
        </div>
      </div>
      {result.is_below_eol && <div className="cliff-alert"><ShieldAlert size={18} /><div><strong>DOOMSDAY CLIFF — BELOW 70% EOL</strong><span>Battery is under the configured end-of-life threshold. Arrange an independent battery inspection before purchase.</span></div></div>}

      <section className="result-grid">
        <div className={`result-panel gauge-panel ${style}`}>
          <div className="panel-title"><span>01</span> SURVIVAL INDEX <span className="panel-live"><i /> MODEL OUTPUT</span></div>
          <SurvivalGauge value={result.predicted_soh} risk={risk} />
          <div className="gauge-caption">Battery state of health prediction</div>
        </div>
        <div className="result-panel range-panel">
          <div className="panel-title"><span>02</span> RANGE REALITY CHECK</div>
          <div className="range-compare">
            <div className="range-number"><span>REAL-WORLD EST.</span><strong>{formatNumber(result.real_world_range)}<small> km</small></strong></div>
            <div className="range-number muted-number"><span>CLAIMED OEM</span><strong>{formatNumber(result.claimed_range)}<small> km</small></strong></div>
          </div>
          <div className="comparison-track"><div className={`comparison-fill ${style}`} style={{ width: `${Math.min(result.range_retention_pct, 100)}%` }} /><span className="comparison-marker" /></div>
          <div className="range-foot"><span>{result.range_retention_pct}% RANGE RETAINED</span><strong>−{formatNumber(result.range_loss_km)} km vs claim</strong></div>
          <div className="vehicle-strip"><span>VEHICLE ARCHETYPE</span><strong>{form.vehicle_model}</strong></div>
        </div>
        <div className="result-panel rul-panel">
          <div className="panel-title"><span>03</span> REMAINING USEFUL LIFE <span className="panel-tag">TO 70% SoH</span></div>
          <div className="rul-grid">
            <div className="rul-metric"><strong>{result.remaining_years.toFixed(1)}<small> yr</small></strong><span>EST. TIME REMAINING</span></div>
            <div className="rul-metric"><strong>{formatNumber(result.remaining_km)}<small> km</small></strong><span>EST. DISTANCE REMAINING</span></div>
          </div>
          <div className="rul-bar"><span style={{ width: `${Math.max(0, Math.min(100, (result.predicted_soh - 70) / 30 * 100))}%` }} /></div>
          <div className="rul-foot"><span>70% EOL FLOOR</span><span>{result.usable_health_left.toFixed(1)} POINTS ABOVE THRESHOLD</span></div>
          <p className="rul-caveat">Illustrative RUL estimate based on the model’s 70% SoH horizon.</p>
        </div>
      </section>

      <section className="action-strip">
        <div className="action-copy"><span className="action-icon"><Sparkles size={17} /></span><div><strong>GET AI DIAGNOSTIC BRIEF</strong><p>Grounded survival, inspection & negotiation guidance from Groq.</p></div></div>
        <Button className="button-outline" onClick={onSuggest} disabled={suggestLoading}>
          {suggestLoading ? <><span className="spinner" /> ANALYZING...</> : <><AudioLines size={15} /> GENERATE BRIEF <ArrowRight size={15} /></>}
        </Button>
      </section>
      {suggestError && <div className="error-banner suggestion-error" role="alert"><ShieldAlert size={16} />{suggestError}</div>}
      {reportError && <div className="error-banner suggestion-error" role="alert"><ShieldAlert size={16} />{reportError}</div>}
      {reportReady && <div className="export-success" role="status"><Check size={15} /> SURVIVAL CERTIFICATE GENERATED</div>}

      {adviceSections.length > 0 && (
        <section className="advice-panel">
          <div className="advice-head"><div className="panel-title"><span>04</span> AI DIAGNOSTIC BRIEF</div><span className="ai-ready"><span className="status-dot" /> GROQ RESPONSE RECEIVED</span></div>
          <div className="advice-grid">
            {adviceSections.map((section, index) => {
              const Icon = sectionIcons[index] || Sparkles;
              return <article className="advice-section" key={`${section.title}-${index}`}>
                <div className="advice-section-title"><Icon size={15} /><h3>{section.title.replace(/^.*?\s/, "")}</h3></div>
                <ul>{section.bullets.map((bullet, bulletIndex) => <li key={bulletIndex}>{bullet.replace(/\*\*/g, "")}</li>)}</ul>
              </article>;
            })}
          </div>
        </section>
      )}

      <div className="results-actions">
        <button className="text-button" onClick={onEdit}><ArrowLeft size={15} /> EDIT TELEMETRY</button>
        <Button className="button-primary download-button" onClick={onDownload}><ArrowDownToLine size={16} /> DOWNLOAD SURVIVAL REPORT (PDF)</Button>
      </div>
      <div className="report-footnote"><ShieldCheck size={14} /> AI guidance is advisory. Verify battery condition, warranty, and service records with an authorized technician.</div>
    </main>
  );
}

async function makePdf(form, result, suggestion) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF();
  const color = result.risk_level === "Low" ? [0, 153, 74] : result.risk_level === "Moderate" ? [180, 122, 0] : [190, 35, 35];
  const left = 18;
  const right = 192;
  let y = 18;
  const line = (text, size = 10, style = "normal", rgb = [35, 42, 48]) => {
    pdf.setFont("helvetica", style);
    pdf.setFontSize(size);
    pdf.setTextColor(...rgb);
    const lines = pdf.splitTextToSize(text, right - left);
    if (y + lines.length * size * 0.48 + 3 > 277) {
      pdf.addPage();
      y = 18;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(0, 117, 67);
      pdf.text("VOLTDOOM / BATTERY INSPECTION CERTIFICATE - CONTINUED", left, y);
      y += 9;
      pdf.setFont("helvetica", style);
      pdf.setFontSize(size);
      pdf.setTextColor(...rgb);
    }
    pdf.text(lines, left, y);
    y += lines.length * size * 0.48 + 3;
  };
  const section = (title) => {
    y += 3;
    pdf.setDrawColor(218, 223, 226);
    pdf.line(left, y, right, y);
    y += 8;
    line(title.toUpperCase(), 10, "bold", [0, 117, 67]);
  };
  pdf.setFillColor(7, 9, 12);
  pdf.rect(0, 0, 210, 45, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(0, 255, 102);
  pdf.text("VOLTDOOM", left, 19);
  pdf.setFontSize(9);
  pdf.setTextColor(220, 226, 228);
  pdf.text("BATTERY INSPECTION CERTIFICATE", left, 28);
  pdf.setFontSize(8);
  pdf.setTextColor(148, 160, 164);
  pdf.text(`GENERATED ${new Date().toLocaleString()}`, left, 37);
  pdf.setFillColor(...color);
  pdf.roundedRect(136, 13, 56, 20, 2, 2, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(8);
  pdf.text(`${result.risk_level.toUpperCase()} RISK`, 140, 21);
  pdf.setFontSize(10);
  pdf.setFont("helvetica", "bold");
  pdf.text(result.verdict, 140, 28);
  y = 55;
  line("PREDICTED STATE OF HEALTH", 8, "bold", [105, 117, 122]);
  line(`${result.predicted_soh.toFixed(1)}%  /  ${result.verdict_detail}`, 17, "bold", color);
  section("Vehicle & telemetry");
  const inputLines = [
    `Vehicle archetype: ${form.vehicle_model}`,
    `Battery pack capacity: ${form.pack_capacity_kwh} kWh`,
    `Claimed OEM range: ${form.claimed_range_km} km`,
    `Vehicle age: ${form.age} ${form.ageUnit}`,
    `Total charge cycles: ${form.cycle_count}`,
    `Average daily driving: ${form.avg_daily_distance_km} km`,
    `DC fast-charge ratio: ${(Number(form.fast_charge_ratio) * 100).toFixed(0)}%`,
    `Average ambient temperature: ${form.avg_ambient_temp_c} °C`,
    `Battery service count: ${form.service_count}`,
  ];
  inputLines.forEach((text) => line(text, 9));
  section("Survival metrics");
  [
    `Predicted SoH: ${result.predicted_soh.toFixed(1)}%`,
    `Real-world range estimate: ${result.real_world_range} km (claimed ${result.claimed_range} km; ${result.range_loss_km} km difference)`,
    `Estimated remaining useful life: ${result.remaining_years.toFixed(1)} years / ${formatNumber(result.remaining_km)} km to 70% SoH`,
    `Risk classification: ${result.risk_level} — ${result.verdict}`,
    `End-of-life threshold: 70% SoH${result.is_below_eol ? " (currently below threshold)" : ""}`,
  ].forEach((text) => line(text, 9));
  if (suggestion?.sections?.length) {
    section("AI diagnostic & buyer brief");
    suggestion.sections.forEach((item) => {
      line(item.title.replace(/^.*?\s/, ""), 9, "bold", [35, 53, 60]);
      item.bullets.forEach((bullet) => line(`- ${bullet.replace(/\*\*/g, "")}`, 8));
    });
  }
  y += 5;
  pdf.setFillColor(245, 247, 247);
  pdf.rect(left, y, right - left, 18, "F");
  y += 7;
  line("IMPORTANT: This machine-learning estimate is for informational purposes and is not a physical battery inspection, warranty assessment, or guarantee of future performance. Confirm battery condition with an authorized EV service center.", 7, "normal", [75, 85, 90]);
  pdf.save("VoltDoom-Battery-Inspection-Certificate.pdf");
}

export default function App() {
  const [step, setStep] = useState("landing");
  const [form, setForm] = useState(initialForm);
  const [models, setModels] = useState(DEFAULT_MODELS);
  const [online, setOnline] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [suggestion, setSuggestion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportReady, setReportReady] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${API}/metadata`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Metadata unavailable (${response.status})`);
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        const nextModels = data.vehicle_models?.length ? data.vehicle_models : DEFAULT_MODELS;
        setModels(nextModels);
        setOnline(true);
        setForm((previous) => ({
          ...previous,
          vehicle_model: nextModels.includes(previous.vehicle_model) ? previous.vehicle_model : nextModels[0],
        }));
      })
      .catch(() => { if (active) setOnline(false); });
    return () => { active = false; };
  }, []);

  const payload = useMemo(() => toPayload(form), [form]);
  const enterHud = () => {
    soundEngine.enter();
    setStep("form");
  };
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };
  const runPrediction = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    setSuggestion(null);
    setSuggestError("");
    setReportReady(false);
    try {
      const data = await postJson("predict", payload);
      setResult(data);
      soundEngine.prediction(data.risk_level);
      setStep("results");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };
  const getSuggestion = async () => {
    setSuggestError("");
    setSuggestLoading(true);
    soundEngine.suggestion();
    try {
      const data = await postJson("suggest", payload);
      setSuggestion(data);
    } catch (requestError) {
      setSuggestError(requestError.message);
    } finally {
      setSuggestLoading(false);
    }
  };
  const downloadReport = async () => {
    if (!result) return;
    setReportError("");
    setReportReady(false);
    try {
      await makePdf(form, result, suggestion);
      soundEngine.download();
      setReportReady(true);
    } catch (requestError) {
      setReportError(`Could not create the PDF report: ${requestError.message}`);
    }
  };
  const returnToForm = () => {
    setStep("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app-shell">
      <Topbar
        muted={muted}
        toggleMute={toggleMute}
        online={online}
        step={step}
        back={() => step === "results" ? returnToForm() : setStep("landing")}
      />
      {step === "landing" && <Landing enter={enterHud} online={online} />}
      {step === "form" && <TelemetryForm form={form} setForm={setForm} models={models} onPredict={runPrediction} loading={loading} error={error} />}
      {step === "results" && result && <ResultHud result={result} form={form} suggestion={suggestion} suggestLoading={suggestLoading} suggestError={suggestError} reportError={reportError} reportReady={reportReady} onSuggest={getSuggestion} onDownload={downloadReport} onEdit={returnToForm} />}
      {step !== "landing" && (
        <footer className="app-footer">
          <span><Brand compact /></span>
          <span>MODEL-DRIVEN INTELLIGENCE <i>·</i> ALWAYS VERIFY IN THE FIELD</span>
          <span>© VOLTDOOM / 2026</span>
        </footer>
      )}
    </div>
  );
}
