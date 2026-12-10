# ac-filetree：檔案樹

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-filetree>

```tree
flask-demo/
  app.py            # 服務本體
  *Dockerfile       # 建置映像的步驟
  tests/
    test_health.py
```

```dockerfile title="flask-demo/Dockerfile"
FROM python:3.12-slim
COPY . /app
CMD ["python", "/app/app.py"]
```

</ac-filetree>
