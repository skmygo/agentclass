/* 由 tools/migrate-legacy 從舊課 mcp-servers 的 SCRIPT 原樣搬來（教學頁的互動示範）。 */
/* ═══ hero 互動：選一台伺服器，看接法與實測結果（資料來自 notebook 2026-08-20 實測）═══ */
(function () {
  const S = [
    { k: "time", label: "time（官方）", kind: "stdio", cmd: 'uvx mcp-server-time', proto: "2025-11-25", era: "old",
      tools: ["get_current_time", "convert_time"],
      call: 'get_current_time(timezone="Asia/Taipei")\n→ {"timezone": "Asia/Taipei", "datetime": "2026-08-20T23:30:23+08:00", "day_of_week": "Thursday", "is_dst": false}',
      note: "連線含子行程啟動 0.5–7 秒（有無 uvx 快取）。stderr 會先印一串 pydantic 警告——新協定探測被老伺服器拒絕後自動退回握手協定。" },
    { k: "fetch", label: "fetch（官方）", kind: "stdio", cmd: 'uvx mcp-server-fetch', proto: "2025-11-25", era: "old",
      tools: ["fetch"],
      call: 'fetch(url="https://gofastmcp.com/llms.txt", max_length=400)\n→ "Contents of https://gofastmcp.com/llms.txt: # FastMCP > The fast, Pythonic way to build MCP servers and clients. ## Docs - [FastMCP: The Framework…"',
      note: "與 time 放進同一個 mcpServers dict 時，工具名變成 fetch_fetch（前綴＝伺服器名）。" },
    { k: "fs", label: "filesystem（官方）", kind: "stdio", cmd: 'npx -y @modelcontextprotocol/server-filesystem /允許的目錄', proto: "2025-11-25", era: "old",
      tools: ["read_file", "read_text_file", "read_media_file", "read_multiple_files", "write_file", "edit_file", "create_directory", "list_directory", "list_directory_with_sizes", "directory_tree", "move_file", "search_files", "get_file_info", "list_allowed_directories"],
      call: 'read_text_file(path=".../note.txt")\n→ "hello from the filesystem server"\nlist_directory(path="...")\n→ "[FILE] note.txt"',
      note: "目錄用啟動參數鎖死，模型碰不到外面。molab 免費環境不一定有 Node：notebook 會偵測 npx，沒有就顯示在自己電腦怎麼跑。" },
    { k: "deepwiki", label: "DeepWiki（遠端）", kind: "http", cmd: 'Client("https://mcp.deepwiki.com/mcp")', proto: "2025-11-25", era: "old",
      tools: ["read_wiki_structure", "read_wiki_contents", "ask_question"],
      call: 'read_wiki_structure(repoName="PrefectHQ/fastmcp")\n→ "Available pages for PrefectHQ/fastmcp: - 1 Overview - 2 Architecture - 2.1 Component System - 2.2 Provider and Transform Pattern …"',
      note: "不用 token。實測連線 2–4 秒。還在握手協定——真實世界正處在過渡期。" },
    { k: "c7", label: "Context7（遠端）", kind: "http", cmd: 'Client("https://mcp.context7.com/mcp")', proto: "2026-07-28", era: "new",
      tools: ["resolve-library-id", "query-docs"],
      call: 'resolve-library-id(libraryName="fastmcp", query="mount a proxy with namespace")\n→ "Context7-compatible library ID: /prefecthq/fastmcp …"\nquery-docs(libraryId="/prefecthq/fastmcp", query=…)\n→ "### Using mount() with namespace  Source: https://github.com/prefecthq/fastmcp/blob/main/docs/servers/transforms/namespace.mdx …"',
      note: "不用 token（有 key 額度較高）。實測連線約 1 秒。已經是第 3 課學的無狀態協定。" },
    { k: "hub", label: "你的 hub（合成）", kind: "hub", cmd: 'hub.mount(create_proxy({...time...}, mode="legacy"), namespace="time")\nhub.mount(create_proxy("https://mcp.context7.com/mcp"), namespace="c7")', proto: "2026-07-28", era: "new",
      tools: ["hello", "time_get_current_time", "time_convert_time", "c7_resolve-library-id", "c7_query-docs"],
      call: 'time_get_current_time(timezone="Asia/Tokyo")   ← stdio 子行程，經 hub 變成 HTTP\n→ {"timezone": "Asia/Tokyo", "datetime": "2026-08-21T00:30:41+09:00", …}\nc7_resolve-library-id(libraryName="qdrant", …)   ← 遠端，經 hub 轉發\n→ "Title: Qdrant Client - Context7-compatible library ID: /qdrant/qdrant-client …"',
      note: "一個網址、三個來源。老伺服器要 mode=\"legacy\" 釘住，否則新協定客戶端會讓 proxy 用新協定去敲它、工具整個消失。" },
  ];
  const KIND = { stdio: ["stdio", "子行程＋管線"], http: ["http", "遠端 HTTP"], hub: ["hub", "FastMCP hub"] };
  const picks = document.getElementById("sv-picks"), card = document.getElementById("sv-card");
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function show(k) {
    const s = S.find(x => x.k === k);
    picks.querySelectorAll(".pick").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    const [cls, kindLabel] = KIND[s.kind];
    card.innerHTML =
      `<div class="row"><b>接法</b><span class="badge ${cls}">${kindLabel}</span></div>` +
      `<div class="row"><b>實測 protocol_version</b><span class="badge ${s.era}">${s.proto}</span> ${s.era === "old" ? "握手協定（client 自動退回）" : "無狀態協定"}</div>` +
      `<div class="row wide"><b>啟動／連線</b><pre>${esc(s.cmd)}</pre></div>` +
      `<div class="row wide"><b>工具（${s.tools.length}）</b><div class="tools">${s.tools.map((t, i) => `<span style="animation-delay:${i * 45}ms">${esc(t)}</span>`).join("")}</div></div>` +
      `<div class="row wide"><b>一次實測呼叫</b><pre>${esc(s.call)}</pre></div>` +
      `<div class="row wide"><b>備註</b>${esc(s.note)}</div>`;
  }
  picks.innerHTML = S.map(s => `<button class="pick" data-k="${s.k}">${esc(s.label)}</button>`).join("");
  picks.addEventListener("click", e => { const b = e.target.closest(".pick"); if (b) show(b.dataset.k); });
  show("time");
})();
