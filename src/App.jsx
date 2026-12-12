import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, BadgeCheck,
  BookOpen, Check, ChevronDown, CircleHelp, Clock3, Download, ExternalLink,
  FileSearch, FileText, Fingerprint, Globe2, LayoutDashboard, Link2,
  LoaderCircle, Menu, Network, Plus, Search, Shield, ShieldAlert,
  SlidersHorizontal, Sparkles, Target, Users, X,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const API_BASE = import.meta.env.VITE_API_BASE || "https://dfie-iz8k.onrender.com";
const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "investigate", label: "Investigate", icon: FileSearch },
  { id: "evidence", label: "Evidence explorer", icon: BookOpen },
  { id: "connections", label: "Connection map", icon: Network },
  { id: "reports", label: "Reports", icon: FileText },
];

async function api(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${response.status})`);
  }
  return response.json();
}

function App() {
  const [page, setPage] = useState("overview");
  const [data, setData] = useState(null);
  const [graph, setGraph] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [query, setQuery] = useState("");
  const [analyzing, setAnalyzing] = useState(false);

  const refresh = useCallback(async () => {
    setError("");
    try {
      const [dashboard, evidenceItems, graphData] = await Promise.all([
        api("/api/dashboard"), api("/api/evidence"), api("/api/graph"),
      ]);
      setData(dashboard);
      setEvidence(evidenceItems);
      setGraph(graphData);
    } catch (issue) {
      setError(`${issue.message}. Start the FastAPI service, then reload.`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function runAnalysis(event) {
    event?.preventDefault();
    if (query.trim().length < 2) {
      setError("Enter at least two characters to begin an investigation.");
      return;
    }
    setAnalyzing(true);
    setError("");
    setAnalysis(null);
    try {
      const result = await api("/api/analyze", {
        method: "POST",
        body: JSON.stringify({ query: query.trim() }),
      });
      setAnalysis(result);
      await refresh();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setAnalyzing(false);
    }
  }

  function navigate(id) {
    setPage(id);
    setMobileNav(false);
  }

  if (loading) return <LoadingScreen />;
  return (
    <div className="app-shell flex min-h-screen">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Fingerprint size={21} /></div>
          <div><strong>DFIE</strong><span>INVESTIGATION ENGINE</span></div>
          <button className="icon-btn mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <div className="workspace-label">WORKSPACE <ChevronDown size={13} /></div>
        <nav className="primary-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => navigate(id)}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {id === "evidence" && <span className="nav-count">{evidence.length}</span>}
            </button>
          ))}
        </nav>
        <div className="side-divider" />
        <button className={`nav-item ${page === "about" ? "active" : ""}`} onClick={() => navigate("about")}><CircleHelp size={17} /><span>About DFIE</span></button>
        <button className={`nav-item ${page === "contact" ? "active" : ""}`} onClick={() => navigate("contact")}><Link2 size={17} /><span>Contact</span></button>
        <div className="sidebar-bottom">
          <div className="safe-card"><Shield size={16} /><div><b>Evidence-first</b><span>Human verification required</span></div></div>
          <div className="user-chip"><div className="avatar">R</div><div><b>Research workspace</b><span>Local demo</span></div><SlidersHorizontal size={15} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn menu-toggle" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={19} /></button>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>{pageLabel(page)}</b></div>
          <div className="topbar-right">
            <span className="mode-indicator"><span className="pulse-dot" /> LOCAL DEMO</span>
            <button className="top-avatar" title="Research workspace">R</button>
          </div>
        </header>
        <div className="page-content">
          {error && <div className="error-banner"><AlertTriangle size={17} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div>}
          {page === "overview" && <Overview data={data} onNavigate={navigate} onSample={() => { setQuery("coastal water contamination"); setPage("investigate"); }} />}
          {page === "investigate" && <Investigate query={query} setQuery={setQuery} onSubmit={runAnalysis} analyzing={analyzing} result={analysis} onClear={() => setAnalysis(null)} />}
          {page === "evidence" && <EvidenceExplorer evidence={evidence} />}
          {page === "connections" && <ConnectionMap graph={graph} />}
          {page === "reports" && <Reports data={data} />}
          {page === "about" && <About />}
          {page === "contact" && <Contact />}
        </div>
        <footer className="footer"><span>DFIE <i>•</i> Public information research workspace</span><span>Automated findings are leads, not proof.</span></footer>
      </main>
      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    </div>
  );
}

function pageLabel(id) {
  return ({ overview: "Overview", investigate: "Investigate", evidence: "Evidence explorer", connections: "Connection map", reports: "Reports", about: "About DFIE", contact: "Contact" })[id] || "Overview";
}

function LoadingScreen() {
  return <div className="loading-screen"><div className="brand-mark"><Fingerprint size={22} /></div><LoaderCircle className="spin" size={18} /><span>Opening investigation workspace</span></div>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Overview({ data, onNavigate, onSample }) {
  const stats = data?.stats || {};
  const cards = [
    { title: "Investigations", value: stats.investigations, icon: FileSearch, color: "blue", trend: "Workspace total" },
    { title: "Public sources", value: stats.sources, icon: Globe2, color: "violet", trend: "Bundled sample corpus" },
    { title: "Accounts identified", value: stats.accounts, icon: Users, color: "cyan", trend: "No account profiling" },
    { title: "Websites identified", value: stats.websites, icon: Link2, color: "pink", trend: "Unique sample domains" },
    { title: "Claims referenced", value: stats.claims, icon: Target, color: "green", trend: "Across source records" },
    { title: "Potential patterns", value: stats.patterns, icon: Activity, color: "amber", trend: "Require human review" },
  ];
  const chartData = useMemo(() => (data?.investigations || []).slice().reverse().map((item) => ({
    date: new Date(item.created_at).toLocaleDateString("en", { month: "short", day: "numeric" }),
    sources: item.sources_count, claims: item.claims_count,
  })), [data]);
  return <>
    <PageHeading eyebrow="INTELLIGENCE WORKSPACE / 01" title="Investigation overview" description="A clear view of your public-source research, evidence and emerging patterns."
      action={<button className="button button-primary" onClick={onSample}><Plus size={16} /> New investigation</button>} />
    <div className="notice-strip"><ShieldAlert size={18} /><div><b>Research responsibly.</b> Similarity and connection indicators are automated leads — never proof of intent or coordination.</div><button onClick={() => onNavigate("about")}>Read methodology <ExternalLink size={13} /></button></div>
    <div className="stats-grid grid">{cards.map(({ title, value, icon: Icon, color, trend }) => <div className="stat-card" key={title}>
      <div className="stat-top"><span>{title}</span><span className={`stat-icon ${color}`}><Icon size={17} /></span></div>
      <div className="stat-value">{value ?? "—"}</div><div className="stat-foot"><span className="stat-dot" />{trend}</div>
    </div>)}</div>
    <div className="dashboard-grid">
      <section className="panel chart-panel">
        <div className="panel-heading"><div><h2>Research activity</h2><p>Sources and claims in recent investigations</p></div><span className="period-pill"><Activity size={13} /> All activity</span></div>
        <div className="chart-legend"><span><i className="legend-blue" /> Sources analyzed</span><span><i className="legend-violet" /> Claims referenced</span></div>
        <div className="chart-wrap">{chartData?.length ? <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
            <defs><linearGradient id="sourcesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#52a9ff" stopOpacity={0.28} /><stop offset="100%" stopColor="#52a9ff" stopOpacity={0} /></linearGradient><linearGradient id="claimsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a78bfa" stopOpacity={0.2} /><stop offset="100%" stopColor="#a78bfa" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="#202a3b" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "#8290a5", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#8290a5", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ background: "#111a29", border: "1px solid #293549", borderRadius: 10, color: "#e8edf5" }} />
            <Area type="monotone" dataKey="sources" name="Sources" stroke="#52a9ff" strokeWidth={2} fill="url(#sourcesFill)" />
            <Area type="monotone" dataKey="claims" name="Claims" stroke="#a78bfa" strokeWidth={2} fill="url(#claimsFill)" />
          </AreaChart>
        </ResponsiveContainer> : <EmptyState icon={Activity} title="No activity yet" text="Start an investigation to see activity here." />}</div>
      </section>
      <section className="panel pattern-panel">
        <div className="panel-heading"><div><h2>Patterns for review</h2><p>Potential signals from the sample corpus</p></div><span className="count-bubble">{data?.patterns?.length || 0}</span></div>
        <div className="pattern-list">{(data?.patterns || []).slice(0, 3).map((pattern) => <div className="pattern-row" key={pattern.id}>
          <span className={`pattern-mark ${pattern.severity === "Review" ? "mark-violet" : pattern.severity === "Informational" ? "mark-blue" : "mark-amber"}`}><Sparkles size={15} /></span>
          <div className="pattern-copy"><b>{pattern.title}</b><span>{pattern.description}</span><small>{pattern.evidence_count} linked evidence items <i>·</i> {pattern.severity}</small></div>
          <ArrowUpRight size={15} className="pattern-arrow" />
        </div>)}</div>
        <button className="text-button" onClick={() => onNavigate("connections")}>Explore relationships <ArrowUpRight size={14} /></button>
      </section>
    </div>
    <section className="panel recent-panel">
      <div className="panel-heading"><div><h2>Recent investigations</h2><p>Your latest research activity and status</p></div><button className="text-button" onClick={() => onNavigate("reports")}>View all <ArrowUpRight size={14} /></button></div>
      <InvestigationTable investigations={data?.investigations || []} onOpen={() => onNavigate("reports")} />
    </section>
    <div className="demo-hint"><Sparkles size={15} /><span><b>Hackathon demo:</b> try the sample coastal-water investigation with ready-to-explore evidence and relationships.</span><button onClick={onSample}>Open sample <ArrowUpRight size={14} /></button></div>
  </>;
}

function InvestigationTable({ investigations, onOpen }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>INVESTIGATION</th><th>QUERY</th><th>SOURCES</th><th>CLAIMS</th><th>STATUS</th><th>DATE</th><th /></tr></thead>
    <tbody>{investigations.map((item) => <tr key={item.id} onClick={onOpen} className="clickable-row"><td><div className="table-title"><span className="table-file"><FileText size={14} /></span><b>{item.title}</b></div></td><td><span className="query-chip">{item.query}</span></td><td>{item.sources_count}</td><td>{item.claims_count}</td><td><span className={`status-pill ${item.status === "In review" ? "status-review" : "status-done"}`}><i />{item.status}</span></td><td>{formatDate(item.created_at)}</td><td><ArrowUpRight size={15} className="muted-icon" /></td></tr>)}</tbody>
  </table></div>;
}

function Investigate({ query, setQuery, onSubmit, analyzing, result, onClear }) {
  return <>
    <PageHeading eyebrow="PUBLIC-SOURCE WORKFLOW / 02" title="Start an investigation" description="Search a public claim or record a public URL for manual review." />
    <section className="investigate-layout">
      <div className="panel search-panel">
        <div className="section-title"><span className="section-icon"><Search size={17} /></span><div><h2>Investigation query</h2><p>Public URL, article link, claim or keywords</p></div></div>
        <form onSubmit={onSubmit}>
          <label htmlFor="investigation-query">Query</label>
          <div className="query-input-wrap"><Search size={18} /><input id="investigation-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. coastal water quality or https://example.org/article" /><button type="button" className="clear-input" onClick={() => setQuery("")} aria-label="Clear query">{query && <X size={15} />}</button></div>
          <div className="input-hint"><Shield size={13} /> URL entries are recorded only. DFIE does not fetch external pages in this demo.</div>
          <button type="submit" className="button button-primary analyze-button" disabled={analyzing}>{analyzing ? <><LoaderCircle className="spin" size={16} /> Comparing sample evidence…</> : <><Sparkles size={16} /> Analyze query</>}</button>
        </form>
        <div className="suggestion-wrap"><span>Try a sample query</span><button onClick={() => setQuery("coastal water contamination")}>coastal water contamination</button><button onClick={() => setQuery("harbor closure announcement")}>harbor closure announcement</button><button onClick={() => setQuery("https://coastwatch.example/reports/february-field-update")}>sample public URL</button></div>
        {result && <div className="analysis-result">
          <div className="result-header"><div><span className="result-tag"><Check size={12} /> ANALYSIS READY</span><h3>{result.title}</h3></div><button className="icon-btn" onClick={onClear} aria-label="Dismiss result"><X size={17} /></button></div>
          <p>{result.summary}</p>
          <div className="result-notice"><AlertTriangle size={15} />{result.notice}</div>
          <div className="result-meta"><span><Globe2 size={14} /> {result.sources.length} sample source{result.sources.length === 1 ? "" : "s"} matched</span><span><Activity size={14} /> {result.patterns.length} potential pattern{result.patterns.length === 1 ? "" : "s"}</span></div>
          {result.sources.length > 0 && <div className="matched-sources">{result.sources.map((source) => <a href={source.url} target="_blank" rel="noreferrer" key={source.id}><span className="source-dot" /><span><b>{source.title}</b><small>{source.domain} · {source.reliability}</small></span><ExternalLink size={14} /></a>)}</div>}
          {result.sources.length === 0 && <div className="no-match"><FileSearch size={18} /><span>No sample sources matched. You can still add a manual note or explore the bundled evidence.</span></div>}
        </div>}
      </div>
      <div className="investigation-aside">
        <div className="panel workflow-panel"><h3>How this analysis works</h3><div className="workflow-steps">
          <div><span className="step-num">01</span><div><b>Compare with sample corpus</b><small>Queries are matched locally to the included demonstration dataset.</small></div></div>
          <div><span className="step-num">02</span><div><b>Inspect cited material</b><small>Open source links yourself and verify dates, context and claims.</small></div></div>
          <div><span className="step-num">03</span><div><b>Interpret cautiously</b><small>Patterns suggest avenues for research; they establish no intent.</small></div></div>
        </div></div>
        <div className="panel guardrail-panel"><Shield size={18} /><div><b>Privacy & access guardrails</b><p>Only public URLs and researcher-provided query text belong here. No login, private content, sensitive personal data or identity inference.</p></div></div>
        <div className="panel quick-tip"><div className="tip-heading"><Sparkles size={15} /> RESEARCH TIP</div><p>Compare a claim against primary sources and independent reporting. Similar wording alone is not evidence that publishers coordinated.</p></div>
      </div>
    </section>
  </>;
}

function EvidenceExplorer({ evidence }) {
  const [filter, setFilter] = useState("");
  const [type, setType] = useState("All types");
  const filtered = evidence.filter((item) => {
    const haystack = `${item.title} ${item.related_claim} ${item.source_url} ${item.id}`.toLowerCase();
    return haystack.includes(filter.toLowerCase()) && (type === "All types" || item.source_type === type);
  });
  const types = ["All types", ...new Set(evidence.map((item) => item.source_type))];
  return <>
    <PageHeading eyebrow="SOURCE REGISTER / 03" title="Evidence explorer" description="Trace each recorded claim back to its public source and context." action={<span className="total-pill"><FileText size={14} /> {filtered.length} evidence records</span>} />
    <div className="panel evidence-panel">
      <div className="evidence-tools"><div className="evidence-search"><Search size={16} /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search evidence, claims or source…" /></div><select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter evidence type">{types.map((item) => <option key={item}>{item}</option>)}</select></div>
      <div className="table-scroll"><table className="data-table evidence-table"><thead><tr><th>EVIDENCE ID</th><th>PUBLIC SOURCE</th><th>RELATED CLAIM</th><th>SOURCE TYPE</th><th>CONFIDENCE</th><th>COLLECTED</th><th /></tr></thead>
        <tbody>{filtered.map((item) => <tr key={item.id}><td><span className="evidence-id">{item.id}</span></td><td><a className="source-link" href={item.source_url} target="_blank" rel="noreferrer"><span><b>{item.title}</b><small>{new URL(item.source_url).hostname}</small></span><ExternalLink size={13} /></a></td><td className="claim-cell">{item.related_claim}</td><td><span className="type-pill">{item.source_type}</span></td><td><span className="confidence"><span className="confidence-dot" />{item.confidence}</span></td><td>{formatDate(item.date_collected)}</td><td><ArrowUpRight size={15} className="muted-icon" /></td></tr>)}</tbody>
      </table></div>
      {filtered.length === 0 && <EmptyState icon={FileSearch} title="No matching evidence" text="Try another search term or choose a different source type." />}
      <div className="evidence-note"><AlertTriangle size={15} /><span>Evidence is a recorded source/claim association, not a fact-check. “Unassessed” means no automated reliability score has been assigned.</span></div>
    </div>
  </>;
}

function ConnectionMap({ graph }) {
  const containerRef = useRef(null);
  const graphRef = useRef(null);
  const [selected, setSelected] = useState(null);
  useEffect(() => {
    if (!containerRef.current || !graph) return undefined;
    let active = true;
    import("cytoscape").then(({ default: cytoscape }) => {
      if (!active || !containerRef.current) return;
      const instance = cytoscape({
      container: containerRef.current,
      elements: [...graph.nodes, ...graph.edges],
      style: [
        { selector: "node", style: { "background-color": "#58a6ff", label: "data(label)", color: "#d9e3f2", "font-size": 9, "text-wrap": "wrap", "text-max-width": 110, "text-valign": "bottom", "text-margin-y": 8, "width": 24, "height": 24, "border-width": 1, "border-color": "#87c2ff" } },
        { selector: 'node[kind = "investigation"]', style: { "background-color": "#a78bfa", shape: "round-rectangle", width: 30, height: 24, "border-color": "#c4b5fd" } },
        { selector: 'node[kind = "domain"]', style: { "background-color": "#36c9b2", shape: "hexagon", "border-color": "#6ce2d2" } },
        { selector: 'node[kind = "claim"]', style: { "background-color": "#f4b65f", shape: "diamond", "border-color": "#ffd08b" } },
        { selector: 'node[kind = "source"]', style: { "background-color": "#559bff", shape: "ellipse" } },
        { selector: "edge", style: { width: 1, "line-color": "#34445c", "target-arrow-color": "#52627a", "target-arrow-shape": "triangle", "curve-style": "bezier", label: "data(label)", color: "#7f8da2", "font-size": 7, "text-background-color": "#0d1420", "text-background-opacity": 1, "text-background-padding": 2 } },
        { selector: "node:selected", style: { "border-width": 3, "border-color": "#fff", "overlay-opacity": 0.12, "overlay-color": "#5aaaff" } },
      ],
      layout: { name: "cose", animate: true, animationDuration: 650, padding: 45, nodeRepulsion: 7000, idealEdgeLength: 85, gravity: 0.3 },
      minZoom: 0.4,
      maxZoom: 2,
      });
      graphRef.current = instance;
      instance.on("tap", "node", (event) => setSelected(event.target.data()));
    });
    return () => {
      active = false;
      graphRef.current?.destroy();
      graphRef.current = null;
    };
  }, [graph]);
  return <>
    <PageHeading eyebrow="RELATIONSHIP ANALYSIS / 04" title="Connection map" description="Explore how sample sources, domains, claims and investigations are linked." action={<span className="total-pill"><Network size={14} /> {graph?.nodes.length || 0} nodes</span>} />
    <div className="graph-legend panel"><span><i className="node-key key-investigation" /> Investigation</span><span><i className="node-key key-domain" /> Domain</span><span><i className="node-key key-source" /> Source</span><span><i className="node-key key-claim" /> Claim</span><small>Click any node to inspect supporting details</small></div>
    <div className="graph-layout">
      <div className="panel graph-panel"><div className="graph-toolbar"><div><b>Sample evidence network</b><small>Relationships are derived from bundled sample records</small></div><button className="icon-btn" title="Re-layout graph" onClick={() => graphRef.current?.layout({ name: "cose", animate: true }).run()}><Activity size={16} /></button></div>
        <div className="graph-canvas" ref={containerRef}>{!graph && <EmptyState icon={Network} title="Graph unavailable" text="The network data could not be loaded." />}</div>
        <div className="graph-caption"><span><i className="line-key" /> Publicly recorded relationship</span><span><Shield size={13} /> Not an attribution of intent</span></div>
      </div>
      <aside className="panel node-details"><div className="node-detail-top"><span className="eyebrow">NODE INSPECTOR</span><span className="inspector-status"><i /> SAMPLE</span></div>
        {selected ? <><div className="selected-node-icon"><Network size={19} /></div><span className="node-kind">{selected.kind}</span><h3>{selected.label}</h3>
          {selected.url && <a className="node-url" href={selected.url} target="_blank" rel="noreferrer">{selected.url} <ExternalLink size={12} /></a>}
          <div className="detail-separator" /><div className="detail-field"><span>Evidence context</span><p>{selected.reliability || `Linked as a ${selected.kind} in the bundled demonstration dataset.`}</p></div>
          <div className="detail-field"><span>Interpretation</span><p>This connection indicates a recorded reference only. Confirm the original source and context before drawing conclusions.</p></div>
        </> : <div className="inspector-empty"><div><Network size={21} /></div><b>Select a graph node</b><p>Click a source, domain, claim or investigation to inspect its available details.</p></div>}
      </aside>
    </div>
  </>;
}

function Reports({ data }) {
  const [selected, setSelected] = useState(data?.investigations?.[0]?.id || "");
  const investigation = data?.investigations?.find((item) => item.id === selected);
  const sources = data?.sources?.filter((item) => item.investigation_id === selected) || [];
  const claimedSources = sources.filter((source) => source.claims.length > 0);
  const patterns = data?.patterns?.filter((item) => item.investigation_id === selected) || [];
  async function downloadReport() {
    if (!investigation) return;
    const { default: jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    let y = 18;
    doc.setFillColor(9, 15, 27); doc.rect(0, 0, 210, 34, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(18); doc.text("DFIE Investigation Report", 14, y);
    doc.setFontSize(9); doc.setTextColor(172, 190, 214); doc.text("DIGITAL FOOTPRINT INVESTIGATION ENGINE · LOCAL DEMONSTRATION", 14, y + 9);
    y = 47; doc.setTextColor(24, 35, 51); doc.setFontSize(15); doc.text(investigation.title, 14, y); y += 9;
    doc.setFontSize(9); doc.setTextColor(90, 105, 125); doc.text(`Query: ${investigation.query}  |  Date: ${formatDate(investigation.created_at)}`, 14, y); y += 10;
    y = writePdfSection(doc, "INVESTIGATION SUMMARY", investigation.summary, y);
    y = writePdfSection(doc, "IMPORTANT CLAIMS", claimedSources.map((source) => `- ${source.claims[0]} (${source.domain})`).join("\n") || "No claims recorded.", y);
    y = writePdfSection(doc, "SOURCES ANALYZED", sources.map((source, index) => `${index + 1}. ${source.title}\n   ${source.url}`).join("\n") || "No sources recorded.", y);
    y = writePdfSection(doc, "POTENTIAL PATTERNS FOR HUMAN REVIEW", patterns.map((pattern) => `• ${pattern.title}: ${pattern.description}`).join("\n") || "No patterns identified.", y);
    y = writePdfSection(doc, "LIMITATIONS & RECOMMENDATIONS", "This local demonstration compares queries with a bundled sample corpus. It does not fetch external pages or independently verify claims. Similar wording, shared links, and graph connections are not proof of coordination or malicious intent. Verify original sources, dates, context and independent corroboration before publication.", y);
    doc.save(`dfie-report-${investigation.id}.pdf`);
  }
  return <>
    <PageHeading eyebrow="DOCUMENTATION / 05" title="Investigation reports" description="Review documented findings and export a transparent, evidence-linked report." action={<button className="button button-primary" onClick={downloadReport} disabled={!investigation}><Download size={16} /> Download PDF</button>} />
    <div className="report-layout">
      <section className="panel report-select"><div className="panel-heading"><div><h2>Investigation history</h2><p>Select a record to preview its report</p></div></div>
        {data?.investigations?.map((item) => <button key={item.id} onClick={() => setSelected(item.id)} className={`report-select-row ${selected === item.id ? "selected" : ""}`}><span className="report-file-icon"><FileText size={16} /></span><span><b>{item.title}</b><small>{item.sources_count} sources · {formatDate(item.created_at)}</small></span><ArrowUpRight size={15} /></button>)}
      </section>
      {investigation ? <section className="panel report-preview"><div className="report-cover"><div className="report-kicker"><Fingerprint size={15} /> DFIE FIELD REPORT</div><h2>{investigation.title}</h2><p>{investigation.query}</p><div className="report-cover-footer"><span><Clock3 size={13} /> {formatDate(investigation.created_at)}</span><span className="status-pill status-done"><i />{investigation.status}</span></div></div>
        <div className="report-body"><div className="report-section"><h3>Investigation summary</h3><p>{investigation.summary}</p></div>
          <div className="report-mini-stats"><div><b>{sources.length}</b><span>Sources</span></div><div><b>{sources.reduce((total, source) => total + source.claims.length, 0)}</b><span>Claims</span></div><div><b>{patterns.length}</b><span>Patterns</span></div></div>
          <div className="report-section"><h3>Important claims</h3>{claimedSources.slice(0, 4).length ? claimedSources.slice(0, 4).map((source) => <div className="report-claim" key={source.id}><span className="report-claim-dot" /><div><p>“{source.claims[0]}”</p><small>{source.domain} · {source.reliability}</small></div></div>) : <p>No claims have been extracted from this submitted URL.</p>}</div>
          <div className="report-section"><h3>Potential patterns</h3>{patterns.length ? patterns.map((pattern) => <div className="report-pattern" key={pattern.id}><Sparkles size={14} /><div><b>{pattern.title}</b><p>{pattern.description}</p></div></div>) : <p>No patterns recorded for this investigation.</p>}</div>
          <div className="report-limit"><AlertTriangle size={16} /><p><b>Limitations:</b> Sample-only matching; no external page retrieval or independent fact-checking. Automated signals require human verification and do not establish coordinated activity.</p></div>
          <div className="report-sources"><h3>Supporting sources</h3>{sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.title}<ExternalLink size={12} /></a>)}</div>
        </div>
      </section> : <div className="panel report-preview"><EmptyState icon={FileText} title="No reports yet" text="Run an investigation to create your first report." /></div>}
    </div>
  </>;
}

function writePdfSection(doc, title, text, y) {
  if (y > 255) { doc.addPage(); y = 18; }
  doc.setFontSize(10); doc.setTextColor(35, 105, 175); doc.setFont("helvetica", "bold"); doc.text(title, 14, y); y += 6;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(45, 55, 70);
  const lines = doc.splitTextToSize(text || "—", 180);
  for (const line of lines) {
    if (y > 278) { doc.addPage(); y = 18; }
    doc.text(line, 14, y); y += 4.5;
  }
  return y + 7;
}

function About() {
  return <>
    <PageHeading eyebrow="PROJECT & METHODOLOGY" title="About DFIE" description="An evidence-first workspace for understanding public information and its relationships." />
    <div className="about-grid"><section className="panel about-main"><div className="about-icon"><Fingerprint size={22} /></div><h2>Uncover connections. Verify evidence.</h2><p className="about-lead">DFIE helps researchers organize public-source material, examine references between sources and claims, and record possible patterns for careful follow-up.</p><div className="about-feature-grid"><div><Globe2 size={17} /><b>Public by design</b><span>Designed for public URLs and researcher-provided query text.</span></div><div><BadgeCheck size={17} /><b>Evidence-led</b><span>Findings link back to a source and clearly state what is known.</span></div><div><Users size={17} /><b>Human review</b><span>Automated matches are leads, not verdicts about people or groups.</span></div><div><Network size={17} /><b>Explainable links</b><span>Graph edges represent recorded references, not intent or control.</span></div></div></section>
      <aside className="about-side"><div className="panel disclaimer-card"><ShieldAlert size={20} /><span className="eyebrow">IMPORTANT DISCLAIMER</span><h3>Patterns are not proof.</h3><p>Shared phrases, links, or publication timing can have many explanations. DFIE does not label people or accounts as malicious and cannot establish coordinated behavior.</p></div><div className="panel method-card"><h3>Demo limitations</h3><ul><li>Analysis matches queries only against bundled example records.</li><li>External pages are not fetched or verified.</li><li>Sample sources use reserved <code>.example</code> domains and are not real publications.</li><li>Reliability is descriptive, not an endorsement or truth score.</li></ul></div></aside></div>
  </>;
}

function Contact() {
  return <>
    <PageHeading eyebrow="SUPPORT & FEEDBACK" title="Contact" description="DFIE is an open-source hackathon demonstration project." />
    <div className="contact-layout"><div className="panel contact-panel"><span className="contact-symbol"><Link2 size={20} /></span><h2>Build with transparency.</h2><p>For project feedback, feature requests or responsible research questions, open an issue in the project repository.</p><a className="button button-primary" href="https://github.com/YHarshavardhan45/dfie/issues" target="_blank" rel="noreferrer">Visit GitHub issues <ExternalLink size={15} /></a></div><div className="panel contact-side"><h3>Responsible use</h3><p>Use public information lawfully and ethically. Do not use this tool to target, harass, dox or profile private individuals. Always verify evidence and present uncertainty fairly.</p><div className="contact-status"><span className="pulse-dot" /> Open-source demo project</div></div></div>
  </>;
}

function EmptyState({ icon: Icon, title, text }) {
  return <div className="empty-state"><Icon size={21} /><b>{title}</b><span>{text}</span></div>;
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

export default App;
