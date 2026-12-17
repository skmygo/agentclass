# ac-quiz：測驗

五種題型：單選、多選、填空（可多格）、排序、配對。作答後立刻回饋；第一次答錯先不給答案，可以再試一次或直接看答案。
上方即時計分；重新整理頁面後作答狀態還在（存在這台瀏覽器）。

## 資料放在 JSON 檔

<ac-quiz id="perm-quiz" src="./linux-basics.json">
</ac-quiz>

## 內嵌資料、單題

<ac-quiz id="port-quiz" title="快問快答：常見埠號">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "SSH 預設使用哪一個 TCP 埠？",
      "options": ["21", "22", "80", "443"],
      "answer": 1,
      "hint": "想一想：遠端登入用的是哪一個服務？",
      "explain": "21 是 FTP、80 是 HTTP、443 是 HTTPS。可以用 `ss -tlnp | grep :22` 看 sshd 有沒有在聽。"
    },
    {
      "type": "fill",
      "q": "HTTPS 的預設埠是 ___。",
      "answer": ["443"],
      "case_sensitive": false
    }
  ]
}
</script>
</ac-quiz>
