import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq

chunk_size = 1_000_000
writer = None

dtypes = {
    "vendor_name": "string",
    "Passenger_Count": "Int32",
    "Trip_Distance": "float32",
    "Start_Lon": "float64",
    "Start_Lat": "float64",
    "End_Lon": "float64",
    "End_Lat": "float64",
    "Rate_Code": "string",
    "store_and_forward": "string",
    "Payment_Type": "string",
    "Fare_Amt": "float32",
    "surcharge": "float32",
    "mta_tax": "float32",
    "Tip_Amt": "float32",
    "Tolls_Amt": "float32",
    "Total_Amt": "float32",
}

for chunk in pd.read_csv(
    "raw_data.csv",
    chunksize=chunk_size,
    dtype=dtypes,
    parse_dates=["Trip_Pickup_DateTime", "Trip_Dropoff_DateTime"],
    na_values=["", " "],
):
    # 统一支付类型
    chunk["Payment_Type"] = chunk["Payment_Type"].astype("string").str.upper()

    table = pa.Table.from_pandas(chunk, preserve_index=False)
    if writer is None:
        writer = pq.ParquetWriter("raw_data.parquet", table.schema, compression="snappy")
    writer.write_table(table)

writer.close()
print("done -> raw_data.parquet")