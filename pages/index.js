import { useState } from "react";
import s from "../styles/Home.module.css";

const EXAMPLE = `A->B, A->C, B->D, C->E, E->F,
X->Y, Y->Z, Z->X,
P->Q, Q->R,
G->H, G->H, G->I,
hello, 1->2, A->`;

// ── Tree node (recursive) ─────────────────────────────────────────────────────
function TreeNode({ label, children, isRoot }) {
  const [open, setOpen] = useState(true);
  const hasChildren = children && Object.keys(children).length > 0;

  return (
    <div style={{ marginLeft: isRoot ? 0 : 18 }}>
      <div
        className={`${s.treeNodeLabel} ${isRoot ? s.root : s.child}`}
        onClick={() => hasChildren && setOpen((o) => !o)}
        style={{ cursor: hasChildren ? "pointer" : "default" }}
      >
        {hasChildren && <span className={s.treeChevron}>{open ? "▾" : "▸"}</span>}
        {label}
      </div>
      {hasChildren && open && (
        <div className={s.treeChildren}>
          {Object.entries(children).map(([k, v]) => (
            <TreeNode key={k} label={k} children={v} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Hierarchy card ────────────────────────────────────────────────────────────
function HierarchyCard({ h, index }) {
  const isCycle = !!h.has_cycle;
  return (
    <div className={`${s.hierarchyCard} ${isCycle ? s.cycle : ""}`}>
      <div className={s.hcHeader}>
        <span className={`${s.hcBadge} ${isCycle ? s.cycleBadge : s.tree}`}>
          {isCycle ? "⟳ Cycle" : "🌲 Tree"}
        </span>
        <span className={s.hcIndex}>#{index + 1}</span>
        {!isCycle && (
          <span className={s.hcDepth}>
            depth <strong className={s.hcDepthVal}>{h.depth}</strong>
          </span>
        )}
      </div>
      {isCycle ? (
        <p className={s.cycleMsg}>Cyclic group — root: <strong>{h.root}</strong></p>
      ) : (
        <TreeNode label={h.root} children={h.tree[h.root]} isRoot />
      )}
    </div>
  );
}

// ── Pill list ─────────────────────────────────────────────────────────────────
function PillList({ items, type }) {
  if (!items || items.length === 0)
    return <span className={s.noneMsg}>None ✓</span>;
  return (
    <div className={s.pills}>
      {items.map((it, i) => (
        <span key={i} className={`${s.pill} ${s[type]}`}>{it}</span>
      ))}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Home() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function submit() {
    setError(null);
    setResult(null);
    setLoading(true);
    const data = input.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    if (data.length === 0) {
      setError("Please enter at least one node string.");
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/bfhl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });
      const json = await res.json();
      if (!res.ok) setError(json.error || `Server error: ${res.status}`);
      else setResult(json);
    } catch {
      setError("Network error — could not reach the API. Is the server running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.badge}>POST /bfhl</div>
        <h1 className={s.title}>Hierarchy Tree Explorer</h1>
        <p className={s.subtitle}>Enter node edges and visualise parent-child relationships</p>
      </header>

      <main className={s.content}>
        <div className={s.card}>
          <div className={s.label}>Node Strings</div>
          <textarea
            className={s.textarea}
            placeholder={`Enter edges separated by commas or new lines\nExample: A->B, A->C, B->D`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.ctrlKey && e.key === "Enter") submit(); }}
          />
          <div className={s.btnRow}>
            <button className={s.btnPrimary} onClick={submit} disabled={loading}>
              {loading ? "Processing…" : "▶  Submit"}
            </button>
            <button className={s.btnGhost} onClick={() => { setInput(EXAMPLE); setResult(null); setError(null); }}>
              Load Example
            </button>
            <span className={s.hint}>Ctrl+Enter to submit</span>
          </div>
        </div>

        {error && <div className={s.errorBox}>⚠ {error}</div>}

        {result && (
          <div className={s.results}>
            <div className={s.card}>
              <div className={s.sectionTitle}>Identity</div>
              <div className={s.identityGrid}>
                {[["User ID", result.user_id], ["Email", result.email_id], ["Roll Number", result.college_roll_number]].map(([k, v]) => (
                  <div key={k} className={s.identityItem}>
                    <div className={s.identityKey}>{k}</div>
                    <div className={s.identityVal}>{v}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={s.card}>
              <div className={s.sectionTitle}>Summary</div>
              <div className={s.summaryRow}>
                {[["Trees", result.summary.total_trees, "#0057b8"], ["Cycles", result.summary.total_cycles, "#dc2626"], ["Largest Root", result.summary.largest_tree_root || "—", "#d97706"]].map(([label, val, color]) => (
                  <div key={label} className={s.summaryBox}>
                    <div className={s.summaryNum} style={{ color }}>{val}</div>
                    <div className={s.summaryLabel}>{label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={s.card}>
              <div className={s.sectionTitle}>Hierarchies ({result.hierarchies.length})</div>
              <div className={s.hierarchyGrid}>
                {result.hierarchies.map((h, i) => <HierarchyCard key={i} h={h} index={i} />)}
              </div>
            </div>

            <div className={s.pillRow}>
              <div className={s.card}>
                <div className={s.sectionTitle}>Invalid Entries</div>
                <PillList items={result.invalid_entries} type="invalid" />
              </div>
              <div className={s.card}>
                <div className={s.sectionTitle}>Duplicate Edges</div>
                <PillList items={result.duplicate_edges} type="duplicate" />
              </div>
            </div>

            <details className={`${s.card} ${s.rawJson}`}>
              <summary>Raw JSON response</summary>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </details>
          </div>
        )}
      </main>
    </div>
  );
}