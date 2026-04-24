const express = require("express");
const cors = require("cors");
const app = express();
app.use(cors());
app.use(express.json());
const USER_ID = "mithileshj2810";
const EMAIL_ID = "mj@srmist.edu.in";     
const ROLL_NUMBER = "RA2311008020100";           

function isValid(entry) {
  const s = entry.trim();
  if (!/^[A-Z]->[A-Z]$/.test(s)) return false;
  const [parent, child] = s.split("->");
  if (parent === child) return false;
  return true;
}

function buildHierarchies(edges) {
  const childrenOf = {}; 
  const parentOf = {};   

  for (const edge of edges) {
    const [p, c] = edge.split("->");
    if (!childrenOf[p]) childrenOf[p] = [];
    if (!childrenOf[c]) childrenOf[c] = []; 

    
    if (parentOf[c] === undefined) {
      parentOf[c] = p;
      childrenOf[p].push(c);
    }
  }
  const allNodes = new Set([
    ...Object.keys(childrenOf),
    ...Object.keys(parentOf),
  ]);

  const roots = [];
  for (const node of allNodes) {
    if (parentOf[node] === undefined) {
      roots.push(node);
    }
  }

  const visited = new Set();
  const hierarchies = [];

  function getSubtreeNodes(start) {
    const nodes = new Set();
    const queue = [start];
    while (queue.length) {
      const n = queue.shift();
      if (nodes.has(n)) continue;
      nodes.add(n);
      for (const child of (childrenOf[n] || [])) {
        queue.push(child);
      }
    }
    return nodes;
  }

  function hasCycle(start) {
    const visiting = new Set();
    const done = new Set();
    function dfs(node) {
      if (done.has(node)) return false;
      if (visiting.has(node)) return true;
      visiting.add(node);
      for (const child of (childrenOf[node] || [])) {
        if (dfs(child)) return true;
      }
      visiting.delete(node);
      done.add(node);
      return false;
    }
    return dfs(start);
  }

  function buildTree(node) {
    const obj = {};
    for (const child of (childrenOf[node] || [])) {
      obj[child] = buildTree(child);
    }
    return obj;
  }

  function calcDepth(node) {
    const children = childrenOf[node] || [];
    if (children.length === 0) return 1;
    return 1 + Math.max(...children.map(calcDepth));
  }

  for (const root of roots.sort()) {
    const subtree = getSubtreeNodes(root);
    subtree.forEach((n) => visited.add(n));

    if (hasCycle(root)) {
      hierarchies.push({ root, tree: {}, has_cycle: true });
    } else {
      const tree = {};
      tree[root] = buildTree(root);
      const depth = calcDepth(root);
      hierarchies.push({ root, tree, depth });
    }
  }

  const unvisited = [...allNodes].filter((n) => !visited.has(n)).sort();
  if (unvisited.length > 0) {
    const cycleRoot = unvisited[0];
    hierarchies.push({ root: cycleRoot, tree: {}, has_cycle: true });
  }

  return hierarchies;
}

app.post("/bfhl", (req, res) => {
  const data = req.body.data || [];

  const invalidEntries = [];
  const seenEdges = new Set();
  const duplicateEdges = [];
  const validEdges = [];

  for (const entry of data) {
    const trimmed = typeof entry === "string" ? entry.trim() : String(entry);

    if (!isValid(trimmed)) {
      invalidEntries.push(trimmed || entry);
      continue;
    }

    if (seenEdges.has(trimmed)) {
      if (!duplicateEdges.includes(trimmed)) {
        duplicateEdges.push(trimmed);
      }
    } else {
      seenEdges.add(trimmed);
      validEdges.push(trimmed);
    }
  }

  const hierarchies = buildHierarchies(validEdges);

  const nonCyclic = hierarchies.filter((h) => !h.has_cycle);
  const cyclic = hierarchies.filter((h) => h.has_cycle);

  let largestRoot = "";
  let maxDepth = -1;
  for (const h of nonCyclic) {
    if (
      h.depth > maxDepth ||
      (h.depth === maxDepth && h.root < largestRoot)
    ) {
      maxDepth = h.depth;
      largestRoot = h.root;
    }
  }

  const response = {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: ROLL_NUMBER,
    hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: duplicateEdges,
    summary: {
      total_trees: nonCyclic.length,
      total_cycles: cyclic.length,
      largest_tree_root: largestRoot,
    },
  };

  res.json(response);
});

app.get("/", (req, res) => {
  res.send("BFHL API is running. Use POST /bfhl");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
