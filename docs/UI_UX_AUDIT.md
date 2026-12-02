# UI_UX_AUDIT.md
**Phase:** PHASE 0 – Repository Audit  

## 1. Existing UI/UX State
- `src/App.tsx`: Kosong (`<div></div>`).
- `src/index.css`: Hanya `@import "tailwindcss";` (Tailwind CSS v4.3.3).
- `index.html`: Title placeholder `My Google AI Studio App`, belum memuat font `Inter` dan `IBM Plex Mono`.
- `lucide-react` (`^0.546.0`) dan `motion` (`^12.23.24`) sudah tersedia.
- Belum ada library visualisasi chart maupun komponen UI.

## 2. OpenUI Verification Report
Berdasarkan verifikasi dokumentasi resmi dan registry npm (`openui.com`, `@openuidev/react-ui`):
1. **Identitas OpenUI:** OpenUI (dikembangkan oleh Thesys) adalah open-source **Generative UI framework & React component library** (`@openuidev/react-ui`, `@openuidev/react-lang`, `@openuidev/react-headless`) yang memetakan output LLM streaming menjadi komponen UI terstruktur (cards, tables, charts, forms, `AgentInterface`) berbasis design system custom.
2. **Kompatibilitas Framework:** Mendeklarasikan peer dependencies `react >= 19.0.0` dan `react-dom >= 19.0.0`, sehingga **kompatibel dengan React 19.0.1** di repository ini (juga membutuhkan `zustand ^4.5.5` dan `zod ^3.25 || ^4.0`).
3. **Evaluasi Cakupan Komponen:**
   - **Kuat untuk:** AI Research Workspace (`AgentInterface`, streaming structured insights, generative evidence cards, dynamic tables).
   - **Terbatas untuk:** Terminal makroekonomi data-dense khusus seperti **Yield Curve interaktif**, **Forecast Fan Chart (confidence bands P10/P50/P90)**, **Financial Impact Waterfall Chart**, **Correlation Matrix**, dan **Macro Heatmap**.
   - **Potensi Risiko CSS:** Stylesheet `@openuidev/react-ui/styles/index.css` perlu diisolasi/diverifikasi terhadap cascade layer Tailwind CSS v4 (`@import "tailwindcss";`).
4. **Rekomendasi Arsitektur UI/UX:**
   - Gunakan **OpenUI (`@openuidev/react-ui`, `@openuidev/react-lang`, `@openuidev/react-headless`)** untuk layer Generative UI & AI Research Workspace (atau OpenUI-compatible design tokens + structured renderer jika terjadi konflik stylesheet Tailwind v4).
   - Gunakan **Apache ECharts (`echarts`)** untuk seluruh visualisasi kuantitatif data-dense (Fan Chart, Yield Curve, Waterfall, Heatmap, Correlation Matrix, Multi-axis Macro Series).
   - Terapkan design tokens terpusat **Institutional Economic Intelligence Terminal**:
     - Background `#080D17`, Surface `#111827`, Elevated `#192235`, Border `#273449`
     - Primary `#6578FF`, Accent `#22C9A0`, Warning `#F5B942`, Danger `#F15B68`
     - Text `#F2F5FC`, Secondary `#929EB3`
     - Font: `Inter` (UI) & `IBM Plex Mono` (tabular numeric values).
