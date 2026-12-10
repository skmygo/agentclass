# ac-term／ac-glossary：術語與詞彙表

以下範例與 `docs/AUTHORING.md` 的寫法相同。

容器（<ac-term def="把程式和需要的函式庫打包在一起、與主機其他程式隔離執行的單位。">container</ac-term>）共用主機的核心。

<ac-term>映像</ac-term>是唯讀的<ac-term>層</ac-term>疊。

<ac-glossary>

- **映像（image）**：建置好的唯讀檔案系統加上啟動設定，是建立容器的範本。
- **層（layer）**：Dockerfile 每個改動檔案系統的指令產生一層。

</ac-glossary>
