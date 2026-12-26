/** Allowlisted, versioned metric definitions. Never accept a collection or field from a client. */
export const VERSION = '2026-12-26.1';
export const DAY = 86_400_000;
export const departments = {
  command: 'Command Centre', creator: 'Creator Intelligence', listener: 'Listener Intelligence',
  content: 'Content Intelligence', subscription: 'Subscription Intelligence', finance: 'Financial Intelligence',
  ai: 'AI Intelligence', briefings: 'Creator Briefings', security: 'Security & Accounts', health: 'Platform Health',
  experiments: 'Experiments', geography: 'Geographic Intelligence', marketing: 'Marketing & Acquisition',
  experience: 'Customer Experience', growth: 'Business Growth & Opportunities',
  administration: 'Administration & Oversight', compliance: 'Compliance & Governance',
  quality: 'Data Quality', recovery: 'Business Continuity & Recovery',
} as const;
export type Department = keyof typeof departments;
export const isDepartment = (value: unknown): value is Department =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(departments, value);
export type Period = { start: string; end: string };
export function periodBounds(input: unknown, now = Date.now()) {
  const p = input as Partial<Period> | null;
  const parse = (s: unknown) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('Choose valid UTC dates.');
    const time = Date.parse(s + 'T00:00:00.000Z');
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10) !== s) throw Error('Choose valid UTC dates.');
    return time;
  };
  const start = parse(p?.start), end = parse(p?.end) + DAY;
  if (end <= start || end - start > 90 * DAY || end > Math.floor(now / DAY) * DAY) {
    throw Error('Select 1–90 complete UTC days, ending no later than yesterday.');
  }
  return { start, end, previousStart: start - (end - start), days: (end - start) / DAY };
}
export function compare(current: number, previous: number) {
  return { absolute: current - previous, percent: previous === 0 ? null : ((current - previous) / previous) * 100 };
}
export type Metric = {
  id: string; label: string; description: string; collection: string;
  kind: 'snapshot' | 'period'; dateField?: string; dateString?: boolean;
  filter?: { field: string; op: '==' | 'in' | 'array-contains'; value: string | string[] };
  sum?: string; unit?: 'pence';
};
const m = (id: string, label: string, collection: string, description: string, opts: Partial<Metric> = {}): Metric =>
  ({id,label,collection,description,kind:'snapshot',...opts});
const status = (value: string | string[]): Metric['filter'] => ({field:'status', op:Array.isArray(value)?'in':'==',value});
const period = (dateField = 'createdAt'): Partial<Metric> => ({kind:'period',dateField});
const accounts = m('accounts','Account records','accounts','Current account documents, including inactive accounts.');
const registrations = m('registrations','Accounts created','accounts','Account documents with a creation timestamp.',period());
const published = m('published','Released recordings','releases','Current recordings with released status.',{filter:status('released')});
const pending = m('pending','Recordings awaiting review','releases','Current pending-review recordings.',{filter:status('pending_review')});
const subscribers = m('subscriptions','Active subscription records','subscriptions','Active records, not necessarily paid or unique subscribers.',{filter:status('active')});
const alerts = m('alerts','Open security alerts','securityAlerts','Current open security alerts.',{filter:status('open')});
const suggestions = m('suggestions','New creator suggestions','creatorSuggestions','Current unreviewed creator suggestions.',{filter:status('new')});
const feedback = m('feedback','Tester feedback received','nightjarTesterFeedback','Feedback entries created during the selected period.',period());
const audit = m('audit','Intelligence audit entries','intelligenceAudit','New Intelligence access and governance audit entries only.',period());
const defs: Record<Department, Metric[]> = {
  command:[accounts,registrations,published,subscribers,alerts,pending],
  creator:[published,pending,m('creatorApplications','Professional applications','professionalApplications','New application documents, across professional roles.',period()),suggestions],
  listener:[registrations,m('telemetry','Listening telemetry records','listeningEvents','Raw recorded events; not qualified listens, unique listeners or listening minutes.',period())],
  content:[published,pending,m('liveListens','Qualified listens on released recordings','releases','Lifetime authoritative listenCount on currently released recordings; not a period total.',{filter:status('released'),sum:'listenCount'}),m('reviews','Reviews awaiting review','releaseReviews','Current pending review records.',{filter:status('pending')})],
  subscription:[subscribers,m('trial','Trial subscription records','subscriptions','Current trial records.',{filter:status('trialing')}),m('billing','Subscription records needing attention','subscriptions','Current records with billing issues.',{filter:status(['past_due','unpaid','failed','incomplete_expired'])})],
  finance:[m('settlements','Settlement records','financeRevenueSettlements','Recorded settlement entries by settlement date; includes pending reconciliation.',{...period('settledAt'),dateString:true}),m('settledNet','Reconciled settlement net','financeRevenueSettlements','Reconciled settlement entries only. Excludes separate adjustments; not profit, cash balance or Creator Pool entitlement.',{...period('settledAt'),dateString:true,filter:status('reconciled'),sum:'eligibleNetRevenuePence',unit:'pence'}),m('pendingSettlement','Settlements awaiting reconciliation','financeRevenueSettlements','Current unreconciled settlement entries.',{filter:status('pending_reconciliation')}),m('payoutPeriods','Prepared payout period records','creatorPayoutPeriods','Current payout period records; not payments made.')],
  ai:[],briefings:[],security:[alerts,m('authentication','Authentication event records','authenticationEvents','Recorded authentication activity; timestamp retention may restrict coverage.',period()),m('communityReports','Open community reports','communityReports','Current open moderation reports.',{filter:status('open')})],
  health:[feedback,m('openFeedback','New tester feedback','nightjarTesterFeedback','Current feedback awaiting triage.',{filter:status('new')})],
  experiments:[],geography:[],
  marketing:[m('campaigns','Email campaigns created','emailCampaigns','Campaign records created, not impressions, acquisitions or return on investment.',period()),registrations],
  experience:[feedback,m('teamFeedback','Team feedback received','nightjarTeamFeedback','In-app team feedback created in the period.',period()),m('openFeedback','New tester feedback','nightjarTesterFeedback','Current feedback awaiting triage.',{filter:status('new')})],
  growth:[suggestions,registrations,published],
  administration:[audit,m('assistance','Admin assistance events','adminAssistanceEvents','Recorded assistance events; not an administrator performance score.',period())],
  compliance:[m('reconciled','Reconciled settlement records','financeRevenueSettlements','Current records marked reconciled; not certification of legal compliance.',{filter:status('reconciled')}),m('policies','Finance policy versions','financePolicies','Stored effective-dated policy records.'),audit],
  quality:[],recovery:[],
};
export const metricsFor = (department: Department): readonly Metric[] => defs[department];
export const gaps: Record<Department,string> = {
 command:'Historical subscriber snapshots, forecasts and cross-department KPI definitions require verification.',
 creator:'Per-creator retention, repeat listening, and audience cohorts require validated history and privacy checks.',
 listener:'Qualified listen dates, session retention, completion and unique listeners are not derivable reliably from the existing raw events.',
 content:'Period-level qualified listens, retention curves and catalogue-level completion require validated events.',
 subscription:'Churn, conversions, unique paid subscribers and recognised revenue need billing history reconciliation.',
 finance:'Cash balance, runway, adjustments, liabilities and payout reconciliation are not yet integrated. These figures cannot determine payment entitlement.',
 ai:'AI provider, budgets, usage telemetry and model governance are not connected.',
 briefings:'Creator briefing drafting, review and publication workflow is not connected.',
 security:'Investigation evidence remains in the existing Safety workspace. No automated account enforcement is performed.',
 health:'Infrastructure quotas, errors, latency and Firebase expenditure require live project monitoring access.',
 experiments:'Experiment assignment, exposure validation and statistical testing are not connected.',
 geography:'No verified privacy-safe geographic event source has been established.',
 marketing:'Acquisition source, campaign conversion, marketing spend and ROI are not connected.',
 experience:'Resolution time, satisfaction and cancellation reasons require additional validated records.',
 growth:'Opportunity recommendations and external market research have not been integrated.',
 administration:'Individual workload, delegated authority and review evidence require additional workflows.',
 compliance:'Legal obligations, request handling, retention deadlines and review calendar require validated configuration and legal review.',
 quality:'Source freshness, duplicate detection and reconciliation across historical data need a validated event pipeline.',
 recovery:'Live backup status, restore evidence, RPO and RTO require Firebase verification.',
};
