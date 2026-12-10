# ac-compare：並排對照

以下範例與 `docs/AUTHORING.md` 的寫法相同。

<ac-compare>
<ac-pane label="每次都重裝套件" tone="bad">

```dockerfile
COPY . .
RUN pip install -r requirements.txt
```

任何檔案改動都讓這層失效。

</ac-pane>
<ac-pane label="善用層快取" tone="good">

```dockerfile
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
```

只有 `requirements.txt` 改了才重裝。

</ac-pane>
</ac-compare>
