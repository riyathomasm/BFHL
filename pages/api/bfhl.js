const USER_ID = "riyamarythomas_11012005";        
const EMAIL_ID = "rt7814@srmist.edu.in"; 
const ROLL_NO = "RA2311003010615";               


function isValid(entry) {
  return /^[A-Z]->[A-Z]$/.test(entry) && entry[0] !== entry[3];
}

/**
 * Main processing function.
 * @param {string[]} data - raw input array
 */
function processData(data) {
  const invalid_entries = [];
  const duplicate_edges = [];
  const seenEdges = new Set();   // tracks first occurrences
  const dupAdded = new Set();    // prevents double-adding to duplicate_edges
  const validEdges = [];         // ordered valid unique edges

  for (const raw of data) {
    const entry = typeof raw === "string" ? raw.trim() : String(raw).trim();

    if (!isValid(entry)) {
      invalid_entries.push(entry || raw); // keep trimmed form
      continue;
    }

    if (seenEdges.has(entry)) {
      if (!dupAdded.has(entry)) {
        duplicate_edges.push(entry);
        dupAdded.add(entry);
      }
      continue;
    }

    seenEdges.add(entry);
    validEdges.push(entry);
  }

  const childParent = {};   // child → its single accepted parent
  const parentChildren = {}; // parent → [children] in encounter order
  const nodeOrder = [];      // insertion-ordered list of all nodes
  const nodeSet = new Set();

  function addNode(n) {
    if (!nodeSet.has(n)) { nodeSet.add(n); nodeOrder.push(n); }
  }

  for (const edge of validEdges) {
    const [parent, child] = edge.split("->"); // both are single uppercase letters
    addNode(parent);
    addNode(child);

    if (childParent[child] === undefined) {
      // First parent wins
      childParent[child] = parent;
      if (!parentChildren[parent]) parentChildren[parent] = [];
      parentChildren[parent].push(child);
    }
    // else: silently discard (multi-parent rule)
  }

  const undirAdj = {};
  for (const n of nodeOrder) undirAdj[n] = [];

  for (const [child, parent] of Object.entries(childParent)) {
    undirAdj[parent].push(child);
    undirAdj[child].push(parent);
  }

  const visited = new Set();
  const components = [];

  for (const start of nodeOrder) {
    if (visited.has(start)) continue;
    const component = [];
    const queue = [start];
    while (queue.length) {
      const n = queue.shift();
      if (visited.has(n)) continue;
      visited.add(n);
      component.push(n);
      for (const nb of undirAdj[n]) {
        if (!visited.has(nb)) queue.push(nb);
      }
    }
    components.push(component);
  }

  const hierarchies = [];

  for (const component of components) {
    const compSet = new Set(component);

    // Find roots: nodes in component that have no parent
    const roots = component.filter((n) => childParent[n] === undefined);

    // Cycle detection via DFS coloring (0=white,1=gray,2=black)
    const color = {};
    for (const n of component) color[n] = 0;
    let hasCycle = false;

    function dfs(node) {
      if (hasCycle) return;
      color[node] = 1; // gray = in stack
      for (const child of parentChildren[node] || []) {
        if (!compSet.has(child)) continue;
        if (color[child] === 1) { hasCycle = true; return; } // back edge
        if (color[child] === 0) dfs(child);
      }
      color[node] = 2; // black = done
    }

    for (const n of component) {
      if (color[n] === 0) dfs(n);
      if (hasCycle) break;
    }

    // Determine root label
    let root;
    if (roots.length > 0) {
      root = roots.sort()[0]; // lex smallest if somehow multiple
    } else {
      root = [...component].sort()[0]; // pure cycle → lex smallest
    }

    if (hasCycle) {
      hierarchies.push({ root, tree: {}, has_cycle: true });
    } else {
      // Build nested tree object recursively
      function buildTree(node) {
        const children = parentChildren[node] || [];
        const obj = {};
        for (const child of children) {
          obj[child] = buildTree(child);
        }
        return obj;
      }

      // Depth = nodes on longest root-to-leaf path
      function calcDepth(node) {
        const children = parentChildren[node] || [];
        if (children.length === 0) return 1;
        return 1 + Math.max(...children.map(calcDepth));
      }

      const tree = { [root]: buildTree(root) };
      const depth = calcDepth(root);
      hierarchies.push({ root, tree, depth });
    }
  }

  const nonCyclic = hierarchies.filter((h) => !h.has_cycle);
  const cyclic = hierarchies.filter((h) => h.has_cycle);

  let largest_tree_root = "";
  if (nonCyclic.length > 0) {
    const sorted = [...nonCyclic].sort((a, b) => {
      if (b.depth !== a.depth) return b.depth - a.depth; // deeper first
      return a.root < b.root ? -1 : 1;                   // lex tiebreak
    });
    largest_tree_root = sorted[0].root;
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: ROLL_NO,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary: {
      total_trees: nonCyclic.length,
      total_cycles: cyclic.length,
      largest_tree_root,
    },
  };
}

export default function handler(req, res) {
  // CORS — allow all origins so evaluator can call from any origin
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const { data } = req.body ?? {};

  if (!Array.isArray(data)) {
    return res.status(400).json({ error: "'data' must be a JSON array of strings." });
  }

  try {
    const result = processData(data);
    return res.status(200).json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error." });
  }
}