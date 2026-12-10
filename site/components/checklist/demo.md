# ac-checklist：動手清單

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-checklist id="flask-docker" title="在自己的機器上做一次">

- [ ] 執行 `docker build -t flask-demo .`，最後一行應該是 `naming to docker.io/library/flask-demo`
- [ ] 執行 `docker run --rm -p 8000:8000 flask-demo`
- [ ] 另開終端機執行 `curl localhost:8000/health`，應該看到 `{"status":"ok"}`

</ac-checklist>
