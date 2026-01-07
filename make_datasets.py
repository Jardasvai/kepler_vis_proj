import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq
from pathlib import Path

in_csv = "raw_data.csv"
out_dir = Path("dataset_parquet")
out_dir.mkdir(exist_ok=True)

chunk_size = 1_000_000
writers = {}  # day -> ParquetWriter

def get_writer(day, schema):
    part_dir = out_dir / f"day={day}"
    part_dir.mkdir(parents=True, exist_ok=True)
    file_path = part_dir / "part-0.parquet"
    if day not in writers:
        writers[day] = pq.ParquetWriter(str(file_path), schema, compression="snappy")
    return writers[day]

keep_cols = [
    "Trip_Pickup_DateTime","Trip_Dropoff_DateTime",
    "Start_Lon","Start_Lat","End_Lon","End_Lat",
    "Passenger_Count","Trip_Distance","Total_Amt","Payment_Type","vendor_name"
]

for chunk in pd.read_csv(
    in_csv,
    chunksize=chunk_size,
    na_values=["", " "],
    parse_dates=["Trip_Pickup_DateTime", "Trip_Dropoff_DateTime"],
):
    chunk = chunk[keep_cols].copy()
    chunk["day"] = chunk["Trip_Pickup_DateTime"].dt.strftime("%Y-%m-%d")
    chunk["Payment_Type"] = chunk["Payment_Type"].astype("string").str.upper()

    # 过滤坏点，展示更干净
    for c in ["Start_Lon","Start_Lat","End_Lon","End_Lat"]:
        chunk[c] = pd.to_numeric(chunk[c], errors="coerce")
    m = (
        chunk["Start_Lon"].between(-180, 180) &
        chunk["Start_Lat"].between(-90, 90) &
        chunk["End_Lon"].between(-180, 180) &
        chunk["End_Lat"].between(-90, 90)
    )
    chunk = chunk[m]

    for day, df_day in chunk.groupby("day"):
        df_day = df_day.drop(columns=["day"])
        table = pa.Table.from_pandas(df_day, preserve_index=False)
        w = get_writer(day, table.schema)
        w.write_table(table)

for w in writers.values():
    w.close()

print("done -> dataset_parquet/day=YYYY-MM-DD/part-0.parquet")
