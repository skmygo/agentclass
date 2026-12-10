# ac-tabs：內容分頁

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-tabs group="os">
<ac-tab label="macOS">

用 Homebrew 安裝：

```bash
brew install --cask docker
```

</ac-tab>
<ac-tab label="Ubuntu">

用官方 apt 套件庫安裝 Docker Engine。

</ac-tab>
</ac-tabs>

## 同 group 一起切換

<ac-tabs group="os">
<ac-tab label="macOS">

設定檔在 `~/.docker/config.json`。

</ac-tab>
<ac-tab label="Ubuntu">

daemon 設定在 `/etc/docker/daemon.json`。

</ac-tab>
</ac-tabs>
