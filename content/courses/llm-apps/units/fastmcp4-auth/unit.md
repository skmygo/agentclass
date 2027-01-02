---
title: "FastMCP 4 認證：從一把 token 到完整 OAuth 2.1"
summary: "不帶 token 就 401、guest 根本看不到 admin 的工具、JWT 本機簽發與三種壞 token——然後在 notebook 裡真的跑完 discovery → DCR → PKCE → token 六步，再用 SDK 三行走完。"
video: https://youtu.be/xuMzBhTJmzk
legacy_lab:
  path: content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/fastmcp4-auth（tag legacy-2026-12-10）轉換而來。 -->

第 3 課的茶飲店誰都能連。放到公網、或者工具會動到真的資料，你需要三件事：**知道是誰在呼叫**、**決定他能做什麼**、讓 Claude Desktop／Cursor 這類客戶端**自己完成登入**。FastMCP 4 把三層都做成 `auth=` 一行。先感受一下「同一個工具、四把 token」——

<ac-legacy>
<div class="hero-demo" id="au-demo">
  <div class="row">
    <div class="toks">
      <button class="tok" data-k="none">（不帶 token）</button>
      <button class="tok on" data-k="guest">guest-token · read</button>
      <button class="tok" data-k="alice">alice-token · read write admin</button>
      <button class="tok" data-k="expired">過期的 JWT</button>
    </div>
    <button id="au-play">▶ 呼叫 close_shop</button>
  </div>
  <div class="reqs" id="au-reqs"></div>
  <div class="verdict" id="au-verdict"></div>
</div>
</ac-legacy>

<ac-callout type="note">

上面每一列都是 notebook 的實測紀錄：它在 molab 裡**真的起伺服器、真的簽 JWT、真的跑 OAuth**，不連任何外部服務、不需要任何帳號。本課與第 3 課同版本：`fastmcp==4.0.0b1`。

</ac-callout>

## 01 · 一把 token，三個概念：誰、能做什麼、掛在哪

```python
from fastmcp.server.auth.providers.jwt import StaticTokenVerifier

counter = FastMCP("會員櫃台", auth=StaticTokenVerifier(tokens={
    "alice-token": {"client_id": "alice", "scopes": ["read", "write", "admin"]},
    "guest-token": {"client_id": "guest", "scopes": ["read"]},
}))

# 客戶端：給一個字串，FastMCP 自動加 Authorization: Bearer …
async with Client(url, auth="alice-token") as c: ...
```

`StaticTokenVerifier` 只適合開發教學（token 明文），但它把認證攤得最清楚：不帶 token 敲門 → **401** ＋ `WWW-Authenticate: Bearer`；帶一把亂掰的 → 同樣 401、只說 `invalid_token`，**不會告訴你是不存在還是過期**（真正原因只進伺服器 log）。工具裡隨時 `get_access_token()` 就拿得到 `client_id`／`scopes`／`claims`——個人化與稽核的起點。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：401 長什麼樣、工具裡知道你是誰</a>

## 02 · 沒權限的工具不是 403，是隱形

```python
@counter.tool(auth=require_scopes("admin"))
def close_shop() -> str:
    return "已打烊"

@counter.tool
async def remember(fact: str, session: UserSession) -> list[str]:   # 有身分 → 每人一個狀態桶
    facts = await session.get("facts", default=[]); facts.append(fact)
    await session.set("facts", facts); return facts
```

| token | `list_tools()` | `call_tool("close_shop")` |
|---|---|---|
| alice（read write admin） | close\_shop, remember, whoami | ✅ 已打烊 |
| guest（read） | remember, whoami | 🛑 `Unknown tool: 'close_shop'` |

對沒權限的人來說那個工具**不存在**——模型看不到就不會一直撞 403。這裡的 scope 是寫在 token 裡的權限標籤（像 read、write、admin），伺服器看這把 token 有哪些標籤，決定它能用哪些工具；一個工具要求好幾個 scope 時，要全部都有才算。想改成明確拒絕、並告訴對方缺哪個權限標籤，要在整台伺服器的門口加一道檢查，所有工具都先過這一關（實驗場裡的挑戰題有一題就是把「隱形」改成這種明確拒絕）。第 3 課留的伏筆也在這裡兌現：`session: UserSession` 自動注入、不進 schema、不用傳任何鑰匙，alice 記兩件、guest 記一件，各拿各的；沒有身分時 FastMCP **明確報錯**而不是默默開匿名桶。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣–4️⃣ 節：隱形的工具、每人一個桶</a>

## 03 · 簽發與驗章分開：伺服器只拿公鑰

```python
sso = RSAKeyPair.generate()                       # 迷你 SSO：私鑰簽發（本課全程本機）
auth = JWTVerifier(public_key=sso.public_key,     # 正式環境：jwks_uri="https://你的SSO/.well-known/jwks.json"
                   issuer="https://sso.example.com", audience="tea-shop")
token = sso.create_token(subject="alice", issuer=..., audience="tea-shop", scopes=["read", "write"])
```

JWT 三段 base64：header（`RS256`）、payload（`sub`／`iss`／`aud`／`exp`／`scope`，**不是加密，任何人都能解開看**）、簽章（沒私鑰做不出來）。三種壞 token——audience 給別的 app、簽出來就過期、別組金鑰偽造的 admin——線路上長得一模一樣：**401 invalid\_token**。`issuer`／`audience` 是兩道必檢：同一家 SSO 發給別的 app 的 token 在這裡無效。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：拆開 JWT、三種壞 token</a>

## 04 · 六步走完授權碼流程，每一步都是裸 HTTP

真實的 MCP 客戶端期待的是：連上去被拒 → 自己找到授權伺服器 → 自己註冊 → 跳瀏覽器讓使用者同意 → 自己換 token。notebook 用 FastMCP 內建的 `InMemoryOAuthProvider`（完整的 OAuth 2.1 授權伺服器，只是自動按下「同意」）跟 MCP 伺服器掛同一個 port，然後用 `httpx` 一步一步走：

<ac-legacy>
<ol class="flow">
  <li><b class="ep">POST /mcp</b> 不帶 token → <b>401</b>，<span class="kbd">WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource/mcp"</span>——告訴你去哪裡問</li>
  <li><b class="ep">GET /.well-known/oauth-protected-resource/mcp</b> → 這個資源信任哪些授權伺服器、支援哪些 scope</li>
  <li><b class="ep">GET /.well-known/oauth-authorization-server</b> → <span class="kbd">authorization_endpoint</span>／<span class="kbd">token_endpoint</span>／<span class="kbd">registration_endpoint</span>、PKCE 支援 <span class="kbd">S256</span></li>
  <li><b class="ep">POST /register</b>（動態註冊 DCR，RFC 7591）→ 當場拿 <span class="kbd">client_id</span>；公開客戶端沒有 secret，安全交給 PKCE</li>
  <li><b class="ep">GET /authorize?code_challenge=SHA256(verifier)&amp;state=…</b> → <b>302</b> 回 redirect_uri，query 帶一次性的 <span class="kbd">code</span> 與原封不動的 <span class="kbd">state</span></li>
  <li><b class="ep">POST /token</b>（code ＋ <span class="kbd">code_verifier</span> 原文）→ <span class="kbd">access_token</span>、<span class="kbd">expires_in</span>、<span class="kbd">refresh_token</span></li>
  <li><b class="ep">POST /mcp</b> 帶 Bearer → ✅。反例：新 code 配錯的 verifier → <span class="kbd">invalid_grant: incorrect code_verifier</span>；用過的 code 再換 → <span class="kbd">authorization code does not exist</span></li>
</ol>
</ac-legacy>

SDK 三行版 `Client(url, auth=OAuth())`（或 `auth="oauth"`）全包上面六步：discovery、註冊、開瀏覽器、本機收 callback、換 token、到期自動 refresh。molab 沒瀏覽器，notebook 示範覆寫 `redirect_handler`／`callback_handler` 兩個方法無頭跑完——在你自己電腦上不用覆寫。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣–7️⃣ 節：六步裸 HTTP、SDK 三行版</a>

## 05 · 接真的供應商：只有 auth= 那一行不同

```python
# 沒有 DCR 的供應商（GitHub / Google / Azure / 多數企業 SSO）：OAuthProxy 家族
auth = GitHubProvider(client_id=..., client_secret=..., base_url="https://your-server.example.com")
# 有 DCR 的身分平台（WorkOS AuthKit / Descope / Keycloak）：RemoteAuthProvider 家族
auth = AuthKitProvider(authkit_domain="https://your-project.authkit.app", base_url=...)
# 沒有人在鍵盤前的客戶端（排程、CI、伺服器對伺服器）：client credentials，不開瀏覽器
Client(url, auth=ClientCredentialsOAuthProvider(client_id=..., client_secret=..., scopes=[...]))
```

| 情境 | 用 |
|---|---|
| 開發、測試、教學 | `StaticTokenVerifier`／`InMemoryOAuthProvider` |
| 公司已有 SSO 發 JWT | `JWTVerifier(jwks_uri=...)` |
| 讓使用者用 GitHub／Google 登入 | `GitHubProvider`／`GoogleProvider`（`OAuthProxy`：對客戶端假裝支援 DCR、對上游用你的固定憑證） |
| 身分平台支援 DCR | `AuthKitProvider` 等（`RemoteAuthProvider`） |
| 互動＋機器兩種客戶端並存 | `MultiAuth(server=..., verifiers=[...])` |
| 自己當完整授權伺服器 | `OAuthProvider` 子類別——除非有不得不的理由 |

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：決策表與各家 provider 的寫法</a>

## 06 · 自己調一把 token：什麼時候被擋、擋在哪裡

01–03 節講了好幾種會被擋下的 token：沒帶、發給別的 app、已經過期、別組金鑰簽的，還有 scope 不夠。scope 是寫在 token 裡的權限標籤（像 read、write、admin）；伺服器看這把 token 有哪些標籤，決定它能用哪些工具，例如打烊要有 admin。假設你要判斷一把 token 連不連得上茶飲店、叫不叫得動打烊（close_shop），下面由你自己調這把 token 的每一項，看三個地方怎麼變：token 裡寫了什麼、客戶端收到什麼、伺服器 log 寫了什麼。

先猜一個，再動手調：從 alice 的 token 開始，一次只把一項調壞，比比看客戶端收到的回應；再把 admin 拿掉，看打烊會怎樣。

<ac-widget src="./widgets/token.js" title="調一把 token：客戶端看到什麼、伺服器 log 寫什麼" height="900">

這裡是一個可以操作的試算，需要 JavaScript。沒有 JavaScript 時的結論：沒帶 token，客戶端收到 401，連工具清單都拿不到。token 發給別的 app、已經過期、或用別組金鑰簽的，這三種壞法在客戶端收到的都是同一句 401 invalid_token，分不出是哪一種；真正原因只寫在伺服器 log，所以查 401 要看伺服器 log。token 本身算數、但少了 admin（只有 read 或 write 都一樣），就不是 401：打烊直接從清單上消失，硬呼叫得到 Unknown tool。打烊要求 admin 和 write 兩個都有時，只有 admin 也一樣看不到它。所以請 AI 把打烊設成只有 admin 能用，要兩邊都試：有 admin 的叫得動，沒有的清單上看不到它。（這是簡化的示意，不是實測。）

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-auth/fastmcp4-auth_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "茶飲店伺服器要加一個 `refund`（退款）工具，只有 admin 能用——而且你不希望模型看到它之後一直試著呼叫。該怎麼做？",
   "options": [
    "在工具函式開頭用 `get_access_token()` 檢查 scopes，不夠就 raise",
    "整台伺服器掛 `middleware=[AuthMiddleware(auth=require_scopes(\"admin\"))]`",
    "`@tool(auth=require_scopes(\"admin\"))`——沒權限的人連清單都看不到它",
    "在工具裡判斷 `client_id == \"alice\"` 才執行"
   ],
   "answer": 2,
   "explain": "元件層的 `auth=require_scopes(\"admin\")` 讓工具對沒權限的人隱形：`list_tools()` 裡沒有、硬呼叫只得到 `Unknown tool`——模型看不到就不會一直撞。A 擋得住執行，但工具還留在清單上，模型會反覆嘗試，而且每個工具都得手寫一段檢查；B 是整台伺服器的門檻，沒 admin 的人連 `whoami`、`remember` 都被擋在門外——它適合「全站至少要某個 scope」，不是鎖單一工具；D 把授權寫死在「是誰」上，多一個店長就要改程式——能做什麼該用 scope 表達。"
  },
  {
   "type": "single",
   "q": "公司 SSO 簽的 JWT 在另一個內部 app 用得好好的，拿來連你的 MCP 伺服器（`JWTVerifier(jwks_uri=...)`）卻一直被拒。最可能的原因是？",
   "options": [
    "JWT 內容是加密的，伺服器沒有私鑰解不開",
    "audience 不對——那把 token 是發給別的 app 的，`aud` 不是這台伺服器",
    "token 已經過期",
    "伺服器要連回 SSO 逐一查詢每把 token，網路不通"
   ],
   "answer": 1,
   "code": "POST /mcp  Authorization: Bearer eyJ…\nHTTP 401\nWWW-Authenticate: Bearer error=\"invalid_token\"",
   "explain": "`issuer`／`audience` 是兩道必檢：同一家 SSO 發給別的 app 的 token，`aud` 對不上這台伺服器就是 401——notebook「三種壞 token」的第一種。而且線路上一律只說 `invalid_token`，真正原因（audience mismatch）只寫進伺服器 log——除錯別盯著 401 猜，去看 log。A：JWT 前兩段只是 base64 編碼、不是加密，驗章用的是公鑰；C 症狀一樣，但跟「在別的 app 還用得好好的」矛盾——沒過期；D：JWT 的重點正是伺服器不用逐 token 連線查詢，`jwks_uri` 只是去拿公鑰。"
  },
  {
   "type": "single",
   "q": "你照 notebook 手走授權碼流程，換 token 的 cell 不小心重跑了一次，得到這個錯。code 是剛從 `/authorize` 的 302 撿到的、沒抄錯。最可能的原因是？",
   "options": [
    "`code_verifier` 不對，SHA-256 對不上 `code_challenge`",
    "`client_id` 沒註冊成功，授權伺服器不認得這個客戶端",
    "code 超過幾分鐘的有效時間，過期了",
    "code 是一次性的——第一次換 token 成功時就被銷毀，重跑＝用過的 code 再換一次"
   ],
   "answer": 3,
   "code": "POST /token  （code ＋ code_verifier 原文）\n← invalid_grant: authorization code does not exist",
   "explain": "授權碼用過即銷毀——這是 OAuth 2.1 的一次性保證：就算 code 在跳轉途中被偷看，也只有先用掉的人換得到 token。重跑換 token 的 cell 就是拿用過的 code 再換一次，正是 notebook 反例表的那一列。修法：回 `/authorize` 重新要一個新 code（連同新的 `code_verifier`）再換。A 的錯誤訊息不同——verifier 錯會回 `incorrect code_verifier`；B 在註冊或授權那幾步就會先報錯，走不到換 token；C 症狀相同但時間對不上——code 幾分鐘內有效，剛撿到的不會過期。"
  },
  {
   "type": "single",
   "q": "你寫了一個每天凌晨自動執行的報表排程，要呼叫公司的 MCP 伺服器拉資料——凌晨沒有人在鍵盤前按「同意」。客戶端該怎麼認證？",
   "options": [
    "用 client credentials：`ClientCredentialsOAuthProvider(client_id=..., client_secret=..., scopes=[...])`，不開瀏覽器",
    "用 `auth=OAuth()`：第一次手動跑通，之後靠自動 refresh 就不需要人了",
    "手動走一次流程，把拿到的 `access_token` 存進環境變數給排程帶",
    "伺服器改掛 `StaticTokenVerifier`，發一把長效明文 token 給排程"
   ],
   "answer": 0,
   "explain": "沒有人在鍵盤前的客戶端走 client credentials：拿固定的 client_id／secret 直接向授權伺服器換 token，不開瀏覽器、不跳轉，到期再換一把就好。B 能動一陣子，但整條鏈建立在「第一次有人按同意」上——refresh token 一旦失效（被撤銷、rotation 斷鏈、伺服器重置），凌晨三點沒有人救得了它；C 是定時炸彈，`expires_in` 一到就開始 401；D 要回頭動伺服器端、token 還是明文——課裡說得直白：`StaticTokenVerifier` 只適合開發與教學。"
  }
 ]
}
</script>
</ac-quiz>
