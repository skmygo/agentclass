# ac-reveal：先想再看

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-reveal prompt="容器裡的程式寫入 `/app/data.db`，容器刪掉再重跑，資料還在嗎？">

不在。寫入落在容器的可寫層，`docker rm` 時一起刪除。要保留資料請掛 volume：`docker run -v appdata:/app …`。

</ac-reveal>
