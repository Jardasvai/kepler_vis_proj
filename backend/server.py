from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import pyarrow as pa
import pyarrow.dataset as ds
import pyarrow.ipc as ipc
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent
DATASET_PATH = (APP_ROOT.parent / "dataset_parquet").resolve()
FRONTEND_DIST = (APP_ROOT.parent / "frontend" / "dist").resolve()

app = FastAPI(title="OD Kepler Server")

# 开发期先开 CORS；生产可收紧
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

dataset = ds.dataset(str(DATASET_PATH), format="parquet", partitioning="hive")


@app.get("/api/days")
def list_days():
    days = sorted({p.name.split("=", 1)[1] for p in DATASET_PATH.glob("day=*") if p.is_dir()})
    return {"days": days}

@app.get("/api/query")
def query(
    day: str,
    minLon: float, minLat: float, maxLon: float, maxLat: float,
    limit: int = 200000
):
    # 起点或终点落在视窗内
    f = (
        (ds.field("Start_Lon") >= minLon) & (ds.field("Start_Lon") <= maxLon) &
        (ds.field("Start_Lat") >= minLat) & (ds.field("Start_Lat") <= maxLat)
    ) | (
        (ds.field("End_Lon") >= minLon) & (ds.field("End_Lon") <= maxLon) &
        (ds.field("End_Lat") >= minLat) & (ds.field("End_Lat") <= maxLat)
    )

    # 分区过滤
    f = f & (ds.field("day") == day)

    scanner = dataset.scanner(
        filter=f,
        columns=[
            "Trip_Pickup_DateTime","Trip_Dropoff_DateTime",
            "Start_Lon","Start_Lat","End_Lon","End_Lat",
            "Passenger_Count","Trip_Distance","Total_Amt",
            "Payment_Type","vendor_name"
        ]
    )

    table = scanner.to_table()
    if table.num_rows > limit:
        table = table.slice(0, limit)

    sink = pa.BufferOutputStream()
    with ipc.new_stream(sink, table.schema) as w:
        w.write_table(table)
    buf = sink.getvalue()
    return Response(content=buf.to_pybytes(), media_type="application/vnd.apache.arrow.stream")

# 生产：托管前端 build 产物
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
