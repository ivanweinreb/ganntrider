import { supabase } from './supabase';
import { formatDate } from './dateUtils';

function d(offsetDays: number): string {
  const base = new Date(2025, 0, 6); // Monday Jan 6 2025
  const dt = new Date(base);
  dt.setDate(dt.getDate() + offsetDays);
  return formatDate(dt);
}

export async function seedDemoData(userId: string) {
  // ── Solar Grid Project ────────────────────────────────────────────────────
  const { data: solarProject, error: spe } = await supabase.from('projects').insert({
    owner_id: userId,
    name: 'Solar Grid Deployment — Mojave Phase II',
    description: 'Utility-scale 180MW solar photovoltaic deployment with BESS integration across Mojave Desert sector 4-C. Includes substation upgrades, grid interconnect, and SCADA telemetry infrastructure.',
    color: '#F59E0B',
    status: 'active',
  }).select().maybeSingle();
  if (spe || !solarProject) return;

  const { data: sPhase1 } = await supabase.from('phases').insert({ project_id: solarProject.id, name: 'Phase 1: Site Preparation & Civil Works', color: '#F59E0B', sort_order: 0 }).select().maybeSingle();
  const { data: sPhase2 } = await supabase.from('phases').insert({ project_id: solarProject.id, name: 'Phase 2: Electrical Infrastructure', color: '#EF4444', sort_order: 1 }).select().maybeSingle();
  const { data: sPhase3 } = await supabase.from('phases').insert({ project_id: solarProject.id, name: 'Phase 3: PV Array Installation', color: '#10B981', sort_order: 2 }).select().maybeSingle();
  const { data: sPhase4 } = await supabase.from('phases').insert({ project_id: solarProject.id, name: 'Phase 4: BESS & Commissioning', color: '#45A29E', sort_order: 3 }).select().maybeSingle();

  if (!sPhase1 || !sPhase2 || !sPhase3 || !sPhase4) return;

  const solarTasks = [
    { phase_id: sPhase1.id, name: 'Geotechnical Survey & Soil Analysis', assignee: 'Dr. Elena Marsh', start_date: d(0), end_date: d(9), status: 'done', progress: 100, technical_objective: 'Characterize bearing capacity, seismic risk zone classification, and drainage profiles for 340-acre deployment footprint.', risk_note: 'Desert soil liquefaction potential under vibration load; delays in USGS data return could push civil design start.', resource_intent: '10 days allocated for core sampling at 200m grid interval plus lab analysis turnaround.', sort_order: 0 },
    { phase_id: sPhase1.id, name: 'Environmental Impact Assessment (EIA)', assignee: 'Torres Environmental LLC', start_date: d(0), end_date: d(14), status: 'done', progress: 100, technical_objective: 'Obtain NEPA clearance; document desert tortoise habitat corridors; validate air quality baseline.', risk_note: 'Endangered species corridor may require 15% footprint reduction — defer final rack layout until EIA complete.', resource_intent: 'Parallel track with geotech; consultant runs independently to avoid critical path bottleneck.', sort_order: 1 },
    { phase_id: sPhase1.id, name: 'Access Road & Site Grading', assignee: 'Kimura Civil Works', start_date: d(15), end_date: d(34), status: 'done', progress: 100, technical_objective: 'Establish 6.2km graded access road, 3% max gradient, suitable for 40T crane transport and ongoing O&M vehicles.', risk_note: 'Monsoon season window; BLM road permit must clear before mobilization. Permit submitted Week -4.', resource_intent: '20 days for 3 concurrent grading crews; includes decompaction and compaction testing milestones.', sort_order: 2 },
    { phase_id: sPhase1.id, name: 'Perimeter Security & Drainage Infrastructure', assignee: 'Kimura Civil Works', start_date: d(35), end_date: d(49), status: 'in_progress', progress: 65, technical_objective: 'Install 7.8km perimeter fencing (anti-climb, fiber intrusion detection integrated), storm drainage channels to FEMA 100-yr flood spec.', risk_note: 'Fiber intrusion detection hardware on 6-week supplier lead — order placed Day 5. Procurement risk low.', resource_intent: '15 days concurrent fencing + drainage; phased handover to electrical team on Day 50.', sort_order: 3 },
    { phase_id: sPhase2.id, name: 'Substation Design & Permitting', assignee: 'Nexus Power Engineering', start_date: d(15), end_date: d(44), status: 'done', progress: 100, technical_objective: 'Design 34.5kV/230kV step-up substation with 2x90MVA transformers; file interconnect application with SCE per CAISO LGIP tariff.', risk_note: 'CAISO queue position 847 — estimated 18-month interconnect study. Mitigation: conditional approval track.', resource_intent: '30 days for full engineering package; permitting runs in parallel with civil Phase 1.', sort_order: 0 },
    { phase_id: sPhase2.id, name: 'MV Cable Trenching & Conduit Installation', assignee: 'Volterra Electrical', start_date: d(50), end_date: d(79), status: 'todo', progress: 0, technical_objective: 'Install 18.4km of 15kV XLPE MV cable in PVC conduit, including 24 combiner box feeder circuits and 3 collection lines to substation.', risk_note: 'Rock strata at depth >0.8m in NE quadrant; HDD boring required — adds 5 days to schedule. Budget contingency allocated.', resource_intent: '30 days for 2 trenching crews; critical path item gating PV array installation.', sort_order: 1 },
    { phase_id: sPhase2.id, name: 'Substation Construction & Equipment Installation', assignee: 'Nexus Power Engineering', start_date: d(80), end_date: d(119), status: 'todo', progress: 0, technical_objective: 'Erect substation civil structure, install 2x90MVA GSU transformers, 230kV switchgear, protection relay panels (SEL-700G, SEL-311L).', risk_note: 'Transformer delivery lead time 22 weeks — ABB order confirmed. Delivery expected Day 75. Crane lift requires 72hr weather window.', resource_intent: '40 days reflects sequential equipment setting, bus work, and protection wiring milestones.', sort_order: 2 },
    { phase_id: sPhase3.id, name: 'Tracker & Racking System Installation — Block A', assignee: 'SunTrack Install Team A', start_date: d(80), end_date: d(114), status: 'todo', progress: 0, technical_objective: 'Install 12,400 single-axis tracker piers and torque tubes across 85-acre Block A; achieve <3mm pier height tolerance for module alignment.', risk_note: 'Wind load design based on 90mph 3-sec gust; tracker stow algorithm firmware v2.4 required before commissioning.', resource_intent: '35 days for 4 installation teams; parallel with Block B to maintain Phase 3 schedule.', sort_order: 0 },
    { phase_id: sPhase3.id, name: 'Tracker & Racking System Installation — Block B', assignee: 'SunTrack Install Team B', start_date: d(80), end_date: d(119), status: 'todo', progress: 0, technical_objective: 'Install 14,200 tracker piers across 98-acre Block B; terrain slope compensation required on eastern ridge (8% grade).', risk_note: 'Slope compensation bracket supply constrained; 400-unit safety stock ordered. Engineering change order risk if terrain differs from LIDAR model.', resource_intent: '40 days; 5 days longer than Block A due to grade compensation complexity.', sort_order: 1 },
    { phase_id: sPhase3.id, name: 'PV Module Installation & Stringing — Block A', assignee: 'SolarTech Crew A', start_date: d(115), end_date: d(149), status: 'todo', progress: 0, technical_objective: 'Install 49,600 Tier-1 585W bifacial monofacial modules; complete electrical stringing (2S14P configuration) per IEC 62548 harness standard.', risk_note: 'Module wattage tolerance ±3%; mismatch losses must not exceed 0.8%. Quality inspection protocol at delivery gate critical.', resource_intent: '35 days for 6 installation crews; production rate 1,600 modules/day target.', sort_order: 2 },
    { phase_id: sPhase3.id, name: 'PV Module Installation & Stringing — Block B', assignee: 'SolarTech Crew B', start_date: d(120), end_date: d(159), status: 'todo', progress: 0, technical_objective: 'Install 56,800 bifacial modules on Block B trackers; bifacial gain modeling requires rear-side irradiance measurement verification.', risk_note: 'Albedo coefficient for desert sand surface varies seasonally — PVSYST model uses 0.22 baseline. Ground cover monitoring required.', resource_intent: '40 days; additional crew allocated for bifacial ground clearance adjustments.', sort_order: 3 },
    { phase_id: sPhase4.id, name: 'BESS System Installation (100MWh)', assignee: 'GridForce Energy Storage', start_date: d(120), end_date: d(154), status: 'todo', progress: 0, technical_objective: 'Install 50x 2MWh Samsung SDI liquid-cooled BESS containers; interconnect to 34.5kV AC bus; configure EMS for peak-shaving and frequency response modes.', risk_note: 'BESS container delivery in 3 batches; Batch 1 (18 units) arrives Day 115. Port of Long Beach congestion risk — buffer 7 days.', resource_intent: '35 days for sequential installation; fire suppression system inspection gates commissioning start.', sort_order: 0 },
    { phase_id: sPhase4.id, name: 'SCADA & Telemetry Integration', assignee: 'DataGrid Systems', start_date: d(150), end_date: d(169), status: 'todo', progress: 0, technical_objective: 'Deploy GE Grid Solutions SCADA; integrate 26,400 ModBus data points; implement DNP3 communication to SCE control center; configure historian for 1-sec resolution data logging.', risk_note: 'SCE requires NERC CIP compliance validation before energization approval — 30-day review process. Submit at Day 145.', resource_intent: '20 days for commissioning; parallel cybersecurity audit running with SCADA config.', sort_order: 1 },
    { phase_id: sPhase4.id, name: 'Grid Interconnect Testing & Pre-Commissioning', assignee: 'Nexus Power Engineering', start_date: d(170), end_date: d(184), status: 'todo', progress: 0, technical_objective: 'Execute 13-step SCE interconnect test protocol; validate protection relay coordination, anti-islanding, ramp rate compliance (10% FS/min).', risk_note: 'SCE test schedule requires 60-day advance booking. Slot reserved Day 110. Any preceding delay cascades directly to PTO date.', resource_intent: '15 days for test campaigns including punch list resolution; regulatory hold point at Day 177.', sort_order: 2 },
    { phase_id: sPhase4.id, name: 'Commercial Operation & Handover', assignee: 'Project Management Office', start_date: d(185), end_date: d(189), status: 'todo', progress: 0, technical_objective: 'Achieve Permission to Operate (PTO); transition to O&M contractor; deliver as-built documentation package and equipment warranties.', risk_note: 'Any delay in interconnect testing directly impacts PPA delivery date obligations. 30-day contractual grace period available.', resource_intent: '5 days for final punch list, documentation audit, and handover ceremony.', sort_order: 3 },
  ];

  const { data: insertedSolarTasks } = await supabase.from('tasks').insert(
    solarTasks.map(t => ({ ...t, project_id: solarProject.id }))
  ).select();

  if (insertedSolarTasks && insertedSolarTasks.length >= 14) {
    // t0=Geotech, t1=EIA, t2=Access Road, t3=Perimeter, t4=Substation Design,
    // t5=MV Cable, t6=Substation Const, t7=TrackerA, t8=TrackerB,
    // t9=PV-A, t10=PV-B, t11=BESS, t12=SCADA, t13=Grid Test, t14=COD
    const [t0, t1, t2, t3, t4, t5, t6, t7, t8, t9, t10, t11, t12, t13, t14] = insertedSolarTasks;
    await supabase.from('task_dependencies').insert([
      // Critical path chain: Geotech → Access Road → MV Cable → Substation → Grid Test → COD
      { project_id: solarProject.id, predecessor_id: t0.id, successor_id: t2.id },
      { project_id: solarProject.id, predecessor_id: t2.id, successor_id: t5.id },
      { project_id: solarProject.id, predecessor_id: t4.id, successor_id: t5.id },
      { project_id: solarProject.id, predecessor_id: t5.id, successor_id: t6.id },
      { project_id: solarProject.id, predecessor_id: t6.id, successor_id: t13.id },
      { project_id: solarProject.id, predecessor_id: t13.id, successor_id: t14.id },
      // PV chain
      { project_id: solarProject.id, predecessor_id: t7.id, successor_id: t9.id },
      { project_id: solarProject.id, predecessor_id: t8.id, successor_id: t10.id },
      // BESS/SCADA chain
      { project_id: solarProject.id, predecessor_id: t11.id, successor_id: t12.id },
      { project_id: solarProject.id, predecessor_id: t12.id, successor_id: t13.id },
      // EIA gates perimeter
      { project_id: solarProject.id, predecessor_id: t1.id, successor_id: t3.id },
    ]);
  }

  // ── Wind Turbine Project ──────────────────────────────────────────────────
  const { data: windProject, error: wpe } = await supabase.from('projects').insert({
    owner_id: userId,
    name: 'Onshore Wind Turbine Optimization & Hardware Integration',
    description: 'Retrofit and performance optimization of 47 Vestas V150-4.5MW turbines across 3 wind farm clusters. Includes blade erosion remediation, gearbox condition monitoring integration, and grid code compliance upgrades.',
    color: '#3B82F6',
    status: 'active',
  }).select().maybeSingle();
  if (wpe || !windProject) return;

  const { data: wPhase1 } = await supabase.from('phases').insert({ project_id: windProject.id, name: 'Phase 1: Diagnostic Assessment', color: '#3B82F6', sort_order: 0 }).select().maybeSingle();
  const { data: wPhase2 } = await supabase.from('phases').insert({ project_id: windProject.id, name: 'Phase 2: Blade & Structural Remediation', color: '#F59E0B', sort_order: 1 }).select().maybeSingle();
  const { data: wPhase3 } = await supabase.from('phases').insert({ project_id: windProject.id, name: 'Phase 3: Drivetrain & Electronics Upgrade', color: '#10B981', sort_order: 2 }).select().maybeSingle();
  const { data: wPhase4 } = await supabase.from('phases').insert({ project_id: windProject.id, name: 'Phase 4: Grid Code & Performance Validation', color: '#45A29E', sort_order: 3 }).select().maybeSingle();

  if (!wPhase1 || !wPhase2 || !wPhase3 || !wPhase4) return;

  const windTasks = [
    { phase_id: wPhase1.id, name: 'Blade UT Inspection — Cluster North (16 turbines)', assignee: 'AeroScan NDT', start_date: d(0), end_date: d(19), status: 'done', progress: 100, technical_objective: 'Phased-array ultrasonic testing of spar caps and trailing edge bonds; thermal imaging for delamination mapping. Target: identify all >50mm defects per IEC 61400-3 acceptance criteria.', risk_note: 'High altitude access requires crane mobilization; weather window constraint (>12m/s wind speed = work stop). Schedule 30% weather buffer.', resource_intent: '20 days for 2 inspection teams at 8 turbines each; UT scans require 2.5hr/blade average.', sort_order: 0 },
    { phase_id: wPhase1.id, name: 'CMS Vibration Baseline & Gearbox Oil Analysis', assignee: 'TurbineHealth Analytics', start_date: d(0), end_date: d(14), status: 'done', progress: 100, technical_objective: 'Install Condition Monitoring System (CMS) accelerometer array on 12 high-vibration-alert turbines; collect 14-day vibration signature baseline; submit oil samples for spectrometric analysis.', risk_note: 'Gearbox oil sample lead time 7 days (SGS Lab); vibration anomaly threshold set at 5mm/s RMS. 3 turbines expected to fail threshold.', resource_intent: '15 days for sensor installation + data acquisition; baseline needed before any drivetrain work commences.', sort_order: 1 },
    { phase_id: wPhase1.id, name: 'Tower & Foundation Structural Audit', assignee: 'SteelInspect Engineering', start_date: d(5), end_date: d(24), status: 'done', progress: 100, technical_objective: 'Drone-based visual inspection + manual bolt torque verification on 47 towers; foundation crack propagation assessment per DNV-ST-0126.', risk_note: 'Foundation grout voids identified in 2022 survey at T-12, T-23, T-31 — targeted re-inspection required. Grouting contingency budget reserved.', resource_intent: '20 days covering 47 towers at 2-3 towers/day; drone team runs independently from manual inspection crew.', sort_order: 2 },
    { phase_id: wPhase2.id, name: 'Blade Leading Edge Erosion Repair — Cluster North', assignee: 'BladeCraft Remediation', start_date: d(25), end_date: d(64), status: 'in_progress', progress: 40, technical_objective: 'Apply Polyurethane leading edge protection (LEP) system to 48 blades showing >Grade 3 erosion; fill erosion pits with 2-part epoxy filler; sand to IEC 61400-12 surface finish spec.', risk_note: 'Cure temperature minimum 5°C — evening work restricted in winter months. 25% schedule contingency included. Blade crane rated for 82m hub height.', resource_intent: '40 days for 2 blade repair teams; weather-adjusted working day estimate based on 10-year meteorological data.', sort_order: 0 },
    { phase_id: wPhase2.id, name: 'Blade LEP Repair — Cluster Central & South', assignee: 'BladeCraft Remediation', start_date: d(65), end_date: d(109), status: 'todo', progress: 0, technical_objective: 'Extend LEP repair program to Cluster Central (17 turbines) and South (14 turbines); prioritize T-34, T-38, T-41 flagged as critical erosion in diagnostic phase.', risk_note: 'Cluster South access roads require grading after winter — civil mobilization 3-day prerequisite. Grader already contracted.', resource_intent: '45 days; additional 3rd repair team mobilized for Cluster South to compress schedule.', sort_order: 1 },
    { phase_id: wPhase2.id, name: 'Foundation Void Grouting — T-12, T-23, T-31', assignee: 'SteelInspect Engineering', start_date: d(25), end_date: d(39), status: 'in_progress', progress: 75, technical_objective: 'Inject BASF MasterFlow 928 cementitious grout into identified foundation annular voids; achieve min 35MPa compressive strength at 28-day cure; post-grout crack monitoring installation.', risk_note: 'Turbines T-12, T-23 must be shut down during grouting (vibration exclusion zone). Production loss ~2.4MWh/day/turbine for 15-day window.', resource_intent: '15 days to minimize revenue impact; specialist grouting crew mobilized from Aberdeen offshore division.', sort_order: 2 },
    { phase_id: wPhase3.id, name: 'Gearbox Replacement — 3 Critical Units (T-7, T-19, T-44)', assignee: 'VestasField Service', start_date: d(25), end_date: d(59), status: 'in_progress', progress: 55, technical_objective: 'Extract and replace Winergy PEAC 4410 gearboxes on 3 turbines exceeding CMS vibration alert; install upgraded IIoT oil temperature + particle count sensor suite.', risk_note: 'Exchange gearbox units lead time 16 weeks — ordered Day -30. Delivery confirmed. Main bearing pre-inspection required before new gearbox installation (adds 1 day/unit).', resource_intent: '35 days; crane mobilization shared with blade repair teams to reduce site equipment cost.', sort_order: 0 },
    { phase_id: wPhase3.id, name: 'Power Converter Firmware Upgrade (47 units)', assignee: 'Vestas Digital Services', start_date: d(65), end_date: d(94), status: 'todo', progress: 0, technical_objective: 'Deploy Vestas firmware v6.1.4 to all 47 turbine SCADA/power converter systems; enables reactive power compliance with EN50549-2 and improves low-voltage ride-through (LVRT) performance by 8%.', risk_note: 'Firmware rollout requires turbine downtime of 4hr/unit; 3 turbines max simultaneous downtime per TSO curtailment agreement.', resource_intent: '30 days for rolling sequential deployment; remote upgrade via VPN for 38 units, on-site for 9 units with legacy HMI.', sort_order: 1 },
    { phase_id: wPhase3.id, name: 'Anemometer Tower Calibration & Wind Shear Study', assignee: 'MeteorologiX', start_date: d(65), end_date: d(84), status: 'todo', progress: 0, technical_objective: 'Recalibrate 6 met masts to IEC 61400-12 Class A standard; derive site-specific shear exponent profile; feed results into AEP reforecast model for O&M planning.', risk_note: 'Calibration must be performed during low-turbulence periods; IEC standard requires concurrent turbine power curve correlation — coordinate with firmware upgrade downtime windows.', resource_intent: '20 days; specialist meteorology contractor; deliverable feeds directly into Phase 4 performance validation.', sort_order: 2 },
    { phase_id: wPhase4.id, name: 'Grid Code Compliance Testing (RfG Category C)', assignee: 'TSO Compliance Team', start_date: d(100), end_date: d(119), status: 'todo', progress: 0, technical_objective: 'Execute National Grid ESO compliance test suite for Category C: LVRT, FRT, reactive power capability curve verification, inertia contribution measurement per Grid Code v23.', risk_note: 'National Grid test slot requires 30-day advance booking — slot reserved Week 14. Any preceding delay invalidates slot; re-booking minimum 6-week lead.', resource_intent: '20 days; TSO engineer on-site for 5 days; balance is data review and report preparation.', sort_order: 0 },
    { phase_id: wPhase4.id, name: 'AEP Performance Benchmarking & Loss Analysis', assignee: 'TurbineHealth Analytics', start_date: d(120), end_date: d(139), status: 'todo', progress: 0, technical_objective: 'Run 60-day normalized AEP measurement campaign; quantify performance improvement delta vs. pre-retrofit baseline; disaggregate wake, electrical, and availability losses per IEC 61400-15.', risk_note: 'Minimum 60-day measurement period required for statistical significance; campaign must avoid curtailment periods. Schedule in high-wind Q1 window.', resource_intent: '20-day analysis phase follows 60-day data collection — running parallel to grid code test to compress total schedule.', sort_order: 1 },
    { phase_id: wPhase4.id, name: 'O&M Knowledge Transfer & CMMS Integration', assignee: 'OperationsEdge Ltd', start_date: d(130), end_date: d(149), status: 'todo', progress: 0, technical_objective: 'Transfer all upgraded component data to client CMMS (Maximo 7.6.1); update preventive maintenance schedules; conduct 3-day technical training for 8 site technicians on new CMS platform.', risk_note: 'Maximo API integration requires IT security review — 10-day approval timeline; begin parallel track at Day 120.', resource_intent: '20 days for documentation, training materials development, and hands-on lab sessions.', sort_order: 2 },
    { phase_id: wPhase4.id, name: 'Project Closeout & Performance Guarantee Verification', assignee: 'Project Management Office', start_date: d(150), end_date: d(159), status: 'todo', progress: 0, technical_objective: 'Verify all contractual performance guarantees (P90 AEP, availability >97%, LVRT compliance); issue Certificate of Completion; submit final report to client and insurer.', risk_note: 'Performance guarantee period is 12 months post-completion — ongoing monitoring obligation. Insurance premium linked to AEP outcome.', resource_intent: '10 days for final reporting, certificate preparation, and stakeholder presentations.', sort_order: 3 },
  ];

  const { data: insertedWindTasks } = await supabase.from('tasks').insert(
    windTasks.map(t => ({ ...t, project_id: windProject.id }))
  ).select();

  if (insertedWindTasks && insertedWindTasks.length >= 12) {
    // w0=BladeUT-N, w1=CMS, w2=TowerAudit, w3=BladeRepair-N, w4=BladeRepair-CS,
    // w5=Grouting, w6=Gearbox, w7=FirmwareUpgrade, w8=Anemometer,
    // w9=GridCode, w10=AEP, w11=KnowledgeTransfer, w12=Closeout
    const [w0, w1, w2, w3, w4, w5, w6, w7, w8, w9, w10, w11, w12] = insertedWindTasks;
    await supabase.from('task_dependencies').insert([
      // Main critical chain: BladeUT → BladeRepair-N → BladeRepair-CS → FirmwareUpgrade → GridCode → Closeout
      { project_id: windProject.id, predecessor_id: w0.id, successor_id: w3.id },
      { project_id: windProject.id, predecessor_id: w2.id, successor_id: w3.id },
      { project_id: windProject.id, predecessor_id: w3.id, successor_id: w4.id },
      { project_id: windProject.id, predecessor_id: w4.id, successor_id: w7.id },
      { project_id: windProject.id, predecessor_id: w7.id, successor_id: w9.id },
      { project_id: windProject.id, predecessor_id: w9.id, successor_id: w12.id },
      // CMS baseline feeds gearbox
      { project_id: windProject.id, predecessor_id: w1.id, successor_id: w6.id },
      // Anemometer → AEP
      { project_id: windProject.id, predecessor_id: w8.id, successor_id: w10.id },
      // AEP → KT → Closeout
      { project_id: windProject.id, predecessor_id: w10.id, successor_id: w11.id },
      { project_id: windProject.id, predecessor_id: w11.id, successor_id: w12.id },
    ]);
  }
}
