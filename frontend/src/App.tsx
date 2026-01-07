import React, { useEffect, useState } from "react";
import KeplerGl from "@kepler.gl/components";
import { Provider, useDispatch } from "react-redux";
import { store } from "./store";
import { addDataToMap } from "@kepler.gl/actions";
import { tableFromIPC } from "apache-arrow";
import "mapbox-gl/dist/mapbox-gl.css";

const DEFAULT = {
  day: "2009-01-04",
  bbox: { minLon: -74.05, minLat: 40.65, maxLon: -73.85, maxLat: 40.85 },
  limit: 200000
};


function arrowToKeplerDataset(table: any) {
  const fields = table.schema.fields.map((f: any) => ({
    name: f.name,
    type: f.type.toString()
  }));

  const cols: Record<string, any> = {};
  for (const f of table.schema.fields) cols[f.name] = table.getChild(f.name);

  const rows: any[] = [];
  for (let i = 0; i < table.numRows; i++) {
    rows.push(fields.map(ff => cols[ff.name].get(i)));
  }
  return { fields, rows };
}

function AppInner() {
  const dispatch = useDispatch();
  const [dayOptions, setDayOptions] = useState<string[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>([DEFAULT.day]);
  const [bbox, setBbox] = useState(DEFAULT.bbox);
  const [limit, setLimit] = useState(DEFAULT.limit);
  const [status, setStatus] = useState("");
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [collapsed, setCollapsed] = useState(false);
  const [dayDropdownOpen, setDayDropdownOpen] = useState(false);
  const inputStyle = {
    background: "#0f111a",
    color: "#f6f7fb",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 10,
    padding: "8px 10px",
    outline: "none"
  } as const;

  useEffect(() => {
    async function fetchDays() {
      try {
        const res = await fetch("/api/days");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const days: string[] = Array.isArray(json.days) ? json.days : [];
        setDayOptions(days);
        // Ensure there is at least one selection if available
        if (days.length && (!selectedDays.length || !days.includes(selectedDays[0]))) {
          setSelectedDays([days[0]]);
        }
      } catch (e: any) {
        console.error("Load days failed", e);
        setStatus(`加载日期失败: ${e.message}`);
      }
    }
    fetchDays();
  }, []);

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  async function load() {
    if (!selectedDays.length) {
      setStatus("请选择至少一个日期");
      return;
    }

    setStatus("Loading...");
    try {
      const results = await Promise.all(
        selectedDays.map(async day => {
          const url =
            `/api/query?day=${encodeURIComponent(day)}` +
            `&minLon=${bbox.minLon}&minLat=${bbox.minLat}&maxLon=${bbox.maxLon}&maxLat=${bbox.maxLat}` +
            `&limit=${limit}`;

          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = await res.arrayBuffer();
          const table = tableFromIPC(new Uint8Array(buf));
          const data = arrowToKeplerDataset(table);
          return { day, table, data };
        })
      );

      results.forEach((item, idx) => {
        dispatch(
          addDataToMap({
            datasets: { info: { id: `od-${item.day}`, label: `OD ${item.day}` }, data: item.data },
            options: { centerMap: idx === 0, readOnly: false }
          })
        );
      });

      const total = results.reduce((acc, cur) => acc + cur.table.numRows, 0);
      setStatus(`Loaded ${results.length} day(s), total ${total} rows`);
    } catch (e: any) {
      setStatus(`Error: ${e.message}`);
    }
  }

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          paddingTop: 16,
          pointerEvents: "none",
          zIndex: 10
        }}
      >
        <div
          style={{
            pointerEvents: "auto",
            width: collapsed ? 52 : 480,
            background: "rgba(16,18,27,0.92)",
            color: "#f6f7fb",
            borderRadius: collapsed ? 14 : 14,
            padding: collapsed ? 10 : 18,
            boxShadow: "0 24px 48px rgba(0,0,0,0.35)",
            backdropFilter: "blur(12px)",
            border: "1px solid rgba(255,255,255,0.08)",
            marginTop: 0,
            transition: "width 160ms ease, padding 160ms ease"
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", marginBottom: collapsed ? 6 : 12 }}>
            <button
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? "展开" : "收起"}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#f6f7fb",
                borderRadius: 10,
                padding: "6px 12px",
                cursor: "pointer"
              }}
            >
              {collapsed ? "▼" : "▲"}
            </button>
          </div>
          {collapsed ? null : (
            <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ fontWeight: 700, letterSpacing: 0.3 }}>OD Viewer</div>
            <div style={{ fontSize: 12, opacity: 0.75 }}>Kepler.gl + Arrow</div>
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, opacity: 0.8, marginBottom: 6 }}>
                <span>日期（可多选）</span>
                <button
                  onClick={() => setSelectedDays(dayOptions)}
                  style={{ fontSize: 12, background: "rgba(255,255,255,0.08)", color: "#f6f7fb", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, padding: "4px 8px", cursor: "pointer" }}
                >
                  全选
                </button>
              </div>
              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setDayDropdownOpen(o => !o)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "#0f111a",
                    color: "#f6f7fb",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 10,
                    padding: "10px 12px",
                    cursor: "pointer"
                  }}
                >
                  {selectedDays.length ? `${selectedDays.length} 天已选` : "选择日期"}
                  <span style={{ float: "right", opacity: 0.7 }}>{dayDropdownOpen ? "▲" : "▼"}</span>
                </button>
                {dayDropdownOpen && (
                  <div
                    style={{
                      position: "absolute",
                      zIndex: 20,
                      top: "110%",
                      left: 0,
                      right: 0,
                      maxHeight: 220,
                      overflow: "auto",
                      background: "#0f111a",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: 10,
                      boxShadow: "0 14px 28px rgba(0,0,0,0.4)"
                    }}
                  >
                    {dayOptions.map(d => {
                      const checked = selectedDays.includes(d);
                      return (
                        <div
                          key={d}
                          onClick={() =>
                            setSelectedDays(prev =>
                              prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]
                            )
                          }
                          style={{
                            padding: "10px 12px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            cursor: "pointer",
                            background: checked ? "rgba(79,134,255,0.16)" : "transparent"
                          }}
                        >
                          <span>{d}</span>
                          {checked && <span style={{ color: "#5ac8fa" }}>✔</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 6 }}>BBox (lon/lat) — 左下与右上角经纬度</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <input
                  value={bbox.minLon}
                  onChange={e => setBbox({ ...bbox, minLon: Number(e.target.value) })}
                  style={inputStyle}
                  placeholder="minLon"
                />
                <input
                  value={bbox.maxLon}
                  onChange={e => setBbox({ ...bbox, maxLon: Number(e.target.value) })}
                  style={inputStyle}
                  placeholder="maxLon"
                />
                <input
                  value={bbox.minLat}
                  onChange={e => setBbox({ ...bbox, minLat: Number(e.target.value) })}
                  style={inputStyle}
                  placeholder="minLat"
                />
                <input
                  value={bbox.maxLat}
                  onChange={e => setBbox({ ...bbox, maxLat: Number(e.target.value) })}
                  style={inputStyle}
                  placeholder="maxLat"
                />
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 12, opacity: 0.8, minWidth: 48 }}>Limit</div>
              <input
                value={limit}
                onChange={e => setLimit(Number(e.target.value))}
                style={{ ...inputStyle, width: 120 }}
              />
              <button
                onClick={load}
                style={{
                  background: "linear-gradient(135deg,#5ac8fa,#4f86ff)",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px 18px",
                  cursor: "pointer",
                  fontWeight: 600,
                  boxShadow: "0 10px 24px rgba(79,134,255,0.35)",
                  transition: "transform 120ms ease, box-shadow 120ms ease"
                }}
                onMouseDown={e => (e.currentTarget.style.transform = "translateY(1px)")}
                onMouseUp={e => (e.currentTarget.style.transform = "translateY(0)")}
              >
                Load
              </button>
              <div style={{ fontSize: 12, opacity: 0.8 }}>{status}</div>
            </div>

            <div style={{ fontSize: 12, opacity: 0.75, lineHeight: 1.5 }}>
              在 Kepler 左侧 → Add Layer → 选 <b>Arc</b>；source: Start_Lon/Start_Lat，target: End_Lon/End_Lat。
            </div>
          </div>
            </>
          )}
        </div>
      </div>

      <KeplerGl
        id="map"
        width={size.w}
        height={size.h}
        mapboxApiAccessToken={import.meta.env.VITE_MAPBOX_TOKEN || ""}
      />
    </div>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <AppInner />
    </Provider>
  );
}
