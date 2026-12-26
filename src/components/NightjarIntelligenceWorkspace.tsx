import { useState } from 'react';

const departments = [
  ['Command Centre', 'Executive overview'],
  ['Creator Intelligence', 'Growth and engagement'],
  ['Listener Intelligence', 'Audience and retention'],
  ['Content Intelligence', 'Catalogue performance'],
  ['Subscription Intelligence', 'Conversion and churn'],
  ['Financial Intelligence', 'Revenue and liabilities'],
  ['AI Intelligence', 'Usage and governance'],
  ['Creator Briefings', 'Reviewed recommendations'],
  ['Security & Accounts', 'Investigations and evidence'],
  ['Platform Health', 'Infrastructure and reliability'],
  ['Experiments', 'Controlled testing'],
  ['Geographic Intelligence', 'Aggregated markets'],
  ['Marketing & Acquisition', 'Campaign effectiveness'],
  ['Customer Experience', 'Feedback and support'],
  ['Business Growth & Opportunities', 'Expansion opportunities'],
  ['Administration & Oversight', 'Accountability'],
  ['Compliance & Governance', 'Privacy and obligations'],
] as const;

/** Shell only. No client-side privileged reads or fabricated statistics. */
export default function NightjarIntelligenceWorkspace() {
  const [selected, setSelected] = useState<number>(0);
  const [query, setQuery] = useState('');
  const matches = departments.map((department, index) => ({ department, index })).filter(({department}) => department.join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const active = departments[selected];
  return (
    <section aria-labelledby="intelligence-title" style={{ padding: '1rem', border: '1px solid #a88a52', borderRadius: 12 }}>
      <h2 id="intelligence-title">NightJar Intelligence</h2>
      <p>Business intelligence and administration</p>
      <p role="status">Analytics are not connected yet. No statistics are displayed until validated server data is available.</p>
      <label htmlFor="intelligence-search">Find a department</label>
      <input id="intelligence-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search departments" />
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:'1rem',marginTop:'1rem'}}>
        <nav aria-label="Intelligence departments">
          {matches.map(({department,index}) => <button type="button" key={department[0]} aria-pressed={selected === index} onClick={() => setSelected(index)} style={{display:'block',width:'100%',textAlign:'left',marginBottom:6,padding:8}}>
            <strong>{department[0]}</strong><br/><small>{department[1]}</small>
          </button>)}
          {!matches.length && <p>No matching departments.</p>}
        </nav>
        <article aria-live="polite">
          <h3>{active[0]}</h3>
          <p>{active[1]}</p>
          <p>Data unavailable — awaiting permission-aware backend integration.</p>
        </article>
      </div>
    </section>
  );
}
