# grad_project (Kepler.gl + FastAPI)

## 项目结构
- backend/: FastAPI + PyArrow 数据接口 (`/api/query`, `/api/days`)，读取 `dataset_parquet/day=*` 分区输出 Arrow IPC。
- frontend/: Vite + React + Kepler.gl 地图前端，Arrow 解码后用 Kepler 展示。
- dataset_parquet/: Parquet 分区数据（已在 `.gitignore` 中忽略）。

## 前置依赖
- Node.js >= 18（建议 LTS）
- Python >= 3.9（建议虚拟环境）
- Mapbox Access Token（前端 `.env` 中配置 `VITE_MAPBOX_TOKEN`）

## 后端启动
```bash
python -m venv .venv
. .venv/Scripts/activate  # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.server:app --reload --host 0.0.0.0 --port 8000
```
说明：
- `/api/days` 会列出 `dataset_parquet/day=*` 目录中的所有日期。
- `/api/query` 通过查询参数 `day`、`bbox`、`limit` 过滤并返回 Arrow Stream。

## 前端开发/预览
```bash
cd frontend
npm install
# 开发
npm run dev
# 预览 build 产物
npm run build && npm run preview
```
配置：在 `frontend/.env` 写入
```
VITE_MAPBOX_TOKEN=pk.xxx
```

## 依赖说明（前端）
直接依赖已在 `frontend/package.json` 声明，核心包含：
- 可视化：`@kepler.gl/actions` `@kepler.gl/components` `@kepler.gl/reducers`
- 地图底图：`mapbox-gl@1.13.x`（与 Kepler 3.2.x 兼容）
- React/Redux：`react` `react-dom` `redux` `react-redux` `react-palm`
- Arrow 解码：`apache-arrow`
- Node polyfill：`assert` `process`（Vite alias 用到）
开发依赖：Vite + TS + ESLint（模板生成）。

## 依赖说明（后端）
`requirements.txt` 固定：`pandas`、`pyarrow`、`fastapi==0.110.0`、`uvicorn[standard]==0.29.0`；如需上传功能再加 `python-multipart`。

## 常见问题
- Mapbox token 缺失会导致地图不显示；确保 `.env` 已设置并重启 `npm run dev`。
- 如果浏览器报 `process is not defined`，确认已安装 `process` 包并保持 `vite.config.ts` 中的 alias 配置。
- 大数据目录已被忽略（见 `.gitignore`）；上传前运行 `npm run build` 确认前端可编译。
