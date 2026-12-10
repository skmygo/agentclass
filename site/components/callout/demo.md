# ac-callout：提示框

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-callout type="pitfall" title="容器裡綁 127.0.0.1">

服務綁在 `127.0.0.1` 時，主機用 `-p 8000:8000` 也連不到——容器內的 127.0.0.1 是容器自己。改綁 `0.0.0.0`。

</ac-callout>

<ac-callout type="tip">一句話的提示可以寫成一行。</ac-callout>

## 六種類型

<ac-callout type="note">說明：一般補充。</ac-callout>

<ac-callout type="tip">提示：更好的做法。</ac-callout>

<ac-callout type="key" title="重點">整個單元最重要的一句話。</ac-callout>

<ac-callout type="warning">注意：會出錯。</ac-callout>

<ac-callout type="danger">危險：會造成損失。</ac-callout>

<ac-callout type="pitfall">常見的坑：讀者真的會踩的錯。</ac-callout>

## 預設收合

<ac-callout type="note" title="延伸閱讀：為什麼容器比虛擬機輕" collapsed>

容器共用主機核心，不需要開機整個作業系統；虛擬機要模擬硬體並啟動完整的客體作業系統。

</ac-callout>
