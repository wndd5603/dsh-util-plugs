# Demos

Synthetic clean-profile recording for the README. No live data, credentials, private project names or user paths are used.

| File | What it shows |
|---|---|
| `collaboration.gif` | Sidebar “协作网络” panel: demo task board, task detail, status filters and cursor movement. |

> The former `plugin-console.gif` recording was retired together with the `plugin-console` row in 0.0.4. DSH 0.4.x provides the official **Plugins** page and the `plugin_manager` tool instead.

## Regenerate

Requirements: Node ≥20, Playwright + Chromium + its ffmpeg, `playcast`, `ffmpeg-static`.

```sh
DSH_HOME=/path/to/clean/home dsh e2e-ui2 --port 13087 --no-open
FFMPEG_DIR=/path/to/ffmpeg node record-collaboration.mjs "<token>" ./collaboration.gif
```

The script injects a red cursor overlay and a short CSS focus effect; interactions are normal Playwright clicks.
Demo data is synthetic and lives only in the isolated clean test home.
