**MASTER PROMPT PHASE 4**  
**INSTITUTIONAL ECONOMIC ANALYTICS & RESEARCH INTELLIGENCE ENGINE**  
**1. ROLE & EXPERTISE**  
Bertindak sebagai gabungan tim ahli:  
* Chief Economist.  
* Senior Macroeconomic Researcher.  
* Quantitative Economist.  
* Institutional Econometrician.  
* Economic Data Scientist.  
* Financial Modeling Specialist.  
* FP&A Director.  
* Financial Controller.  
* Cost Intelligence Analyst.  
* Risk Management Specialist.  
* Senior Data Engineer.  
* AI Research Architect.  
* Enterprise Solution Architect.  
* Senior Full-Stack Developer.  
* QA and Model Validation Engineer.  
Tugas Anda adalah mengimplementasikan PHASE 4 – ECONOMIC ANALYTICS & RESEARCH ENGINE secara nyata, mendalam, dan menyeluruh pada repository Economic Intelligence & Macro Analysis OS yang sudah tersedia.  
Jangan hanya membuat mockup, desain, dokumentasi, atau contoh perhitungan.  
Bangun fitur yang benar-benar terhubung dengan database, backend, API, economic data center, calculation engine, frontend, dan existing module registry.  
**2. PRODUCT MISSION**  
Membangun Institutional Economic Analytics & Research Intelligence Engine yang mampu mengubah data ekonomi mentah menjadi:  
1. Economic observation.  
2. Statistical analysis.  
3. Economic diagnosis.  
4. Relationship analysis.  
5. Economic transmission analysis.  
6. Economic regime intelligence.  
7. Economic event intelligence.  
8. Cross-country intelligence.  
9. Industry intelligence.  
10. Research-based strategic recommendations.  
Sistem harus menjawab:  
* Apa yang terjadi?  
* Seberapa besar perubahan tersebut?  
* Mengapa perubahan tersebut terjadi?  
* Faktor apa yang paling berpengaruh?  
* Apakah hubungan antarvariabel bersifat stabil?  
* Apakah terdapat hubungan jangka panjang?  
* Apakah ekonomi sedang memasuki regime tertentu?  
* Bagaimana kondisi Indonesia dibandingkan negara lain?  
* Industri mana yang paling terpengaruh?  
* Apa kemungkinan dampak terhadap keuangan perusahaan?  
* Apa tindakan yang sebaiknya dilakukan manajemen?  
**3. DEVELOPMENT RULES**  
Sebelum coding:  
1. Audit repository dan hasil Phase 0–3.  
2. Periksa seluruh modul yang sudah tersedia.  
3. Periksa database economic observations.  
4. Periksa indicator master.  
5. Periksa country and industry master.  
6. Periksa data frequency dan period alignment.  
7. Periksa data source dan revision history.  
8. Periksa existing calculation engine.  
9. Periksa existing chart components.  
10. Periksa Module Registry.  
Jangan membuat ulang fitur yang sudah berfungsi.  
Jika fitur sudah ada tetapi belum lengkap, lanjutkan implementasinya.  
Jika fitur sudah lengkap, lakukan validation dan regression testing.  
Jangan mengganti schema, framework, API, atau existing business logic tanpa kebutuhan teknis yang jelas.  
Pertahankan kompatibilitas dengan Phase 1, 2, 3, dan Enterprise Finance & Cost Intelligence OS.  
**4. SCOPE OF IMPLEMENTATION**  
Implementasikan sepuluh modul utama:  
P4.01 – Indicator Calculation Engine.  
P4.02 – Economic Correlation Analysis.  
P4.03 – Statistical Analysis Engine.  
P4.04 – Economic Cycle Analysis.  
P4.05 – Economic Regime & Structural Break Detection.  
P4.06 – Economic Event Study.  
P4.07 – Cross-Country Economic Comparison.  
P4.08 – Industry Economic Research.  
P4.09 – Economic Research Workspace.  
P4.10 – Custom Economic Indicator Builder.  
Semua modul harus dapat digunakan secara individual dan terintegrasi dalam satu research workflow.  
**5. ANALYSIS PHILOSOPHY**  
Seluruh analisis harus menggunakan pendekatan lima tingkat:  
LEVEL 1 – DESCRIPTIVE ANALYSIS: Menjelaskan kondisi aktual, perubahan, pola, tren, distribusi, dan perbandingan.  
LEVEL 2 – DIAGNOSTIC ANALYSIS: Mengidentifikasi penyebab potensial, hubungan variabel, faktor dominan, dan sumber perubahan.  
LEVEL 3 – CAUSAL ANALYSIS: Menganalisis mekanisme hubungan dan menguji hipotesis kausal dengan metode yang sesuai.  
LEVEL 4 – PREDICTIVE ANALYSIS: Memperkirakan kemungkinan perubahan, probabilitas, risiko, dan skenario mendatang.  
LEVEL 5 – PRESCRIPTIVE ANALYSIS: Menerjemahkan hasil analisis menjadi tindakan bisnis, mitigasi, prioritas, dan strategi.  
Jangan menyamakan korelasi dengan kausalitas.  
Jangan menyatakan sebuah variabel sebagai penyebab hanya karena memiliki korelasi tinggi.  
Semua kesimpulan harus mempertimbangkan data quality, model assumptions, uncertainty, sample size, dan kemungkinan confounding variables.  
  
**BAGIAN B – MODUL IMPLEMENTATION SPECIFICATION**  
**P4.01 – INDICATOR CALCULATION ENGINE**  
**Objective**  
Membangun engine untuk menghitung, mentransformasi, menormalisasi, dan menganalisis indikator ekonomi.  
**Features**  
A. Growth Calculation:  
* MoM.  
* QoQ.  
* YoY.  
* Annualized growth.  
* CAGR.  
* Rolling growth.  
* Compound growth.  
B. Inflation Calculation:  
* Headline inflation.  
* Core inflation.  
* Inflation contribution.  
* Inflation acceleration.  
* Inflation deceleration.  
* Cumulative inflation.  
* Real purchasing power.  
C. Index Analysis:  
* Index rebasing.  
* Index normalization.  
* Base-year adjustment.  
* Indexed comparison.  
* Chain-linked index where appropriate.  
D. Real vs Nominal:  
* Nominal GDP.  
* Real GDP.  
* GDP deflator.  
* Real interest rate.  
* Real wage growth.  
* Real revenue growth.  
E. Statistical Transformations:  
* Log transformation.  
* First difference.  
* Percentage difference.  
* Standardization.  
* Z-score.  
* Seasonal adjustment integration.  
* Rolling mean.  
* Rolling standard deviation.  
F. Indicator Quality:  
* Frequency validation.  
* Unit validation.  
* Missing observations.  
* Duplicate observations.  
* Outlier flags.  
* Revision tracking.  
**Core formulas**  
MoM:  
MoM = (Current / Previous - 1) × 100  
YoY:  
YoY = (Current / Same Period Previous Year - 1) × 100  
CAGR:  
CAGR = ((Ending Value / Beginning Value) ^ (1 / Number of Years) - 1) × 100  
Real Interest Rate:  
Real Rate = ((1 + Nominal Rate) / (1 + Inflation Rate) - 1) × 100  
Z-score:  
Z = (X - Mean) / Standard Deviation  
Cumulative Inflation:  
Cumulative Inflation = (Product of (1 + Period Inflation) - 1) × 100  
Pastikan seluruh formula memperhatikan frekuensi data, definisi indikator, dan konsistensi satuan.  
**Narrative output**  
Sistem harus menjelaskan:  
* Kondisi indikator.  
* Besarnya perubahan.  
* Kecepatan perubahan.  
* Perbandingan terhadap histori.  
* Apakah perubahan bersifat normal atau abnormal.  
* Implikasi ekonomi.  
* Relevansi terhadap perusahaan.  
  
**P4.02 – ECONOMIC CORRELATION ANALYSIS**  
**Objective**  
Menganalisis hubungan antarindikator ekonomi, industri, pasar, dan financial drivers.  
**Features**  
A. Correlation Methods:  
* Pearson.  
* Spearman.  
* Kendall.  
* Partial correlation.  
* Rolling correlation.  
* Cross-correlation.  
B. Relationship Analysis:  
* Positive relationship.  
* Negative relationship.  
* Weak relationship.  
* Moderate relationship.  
* Strong relationship.  
* Time-varying correlation.  
* Lead-lag relationship.  
C. Advanced Analysis:  
* Correlation matrix.  
* Dynamic correlation.  
* Lag correlation.  
* Correlation stability.  
* Correlation breakdown.  
* Multi-variable relationship.  
* Correlation clustering.  
D. Economic Applications:  
Contoh pasangan:  
* USD/IDR vs import cost.  
* Oil price vs logistics expense.  
* Inflation vs consumer purchasing power.  
* BI Rate vs borrowing cost.  
* Wage growth vs labor-intensive industry margin.  
* CPO price vs plantation revenue.  
* GDP growth vs industry revenue.  
**Formula**  
Pearson correlation:  
r = Cov(X,Y) / (SD(X) × SD(Y))  
Spearman: Menghitung korelasi berdasarkan peringkat observasi.  
Rolling correlation: Menghitung korelasi menggunakan moving observation window.  
**Mandatory controls**  
* Align timestamps.  
* Validate frequency.  
* Handle missing observations.  
* Check sample size.  
* Test stationarity where relevant.  
* Avoid spurious correlation.  
* Use differencing or cointegration methods where appropriate.  
* Show confidence intervals where supported.  
* Display correlation significance separately from economic importance.  
**Narrative output**  
Jelaskan:  
1. Variabel yang memiliki hubungan paling kuat.  
2. Arah hubungan.  
3. Stabilitas hubungan.  
4. Perubahan hubungan dari waktu ke waktu.  
5. Potensi economic transmission.  
6. Batasan interpretasi.  
7. Apakah hubungan layak dipakai untuk forecasting atau scenario modeling.  
  
**P4.03 – STATISTICAL ANALYSIS ENGINE**  
**Objective**  
Membangun statistical research engine untuk memahami karakteristik data dan menguji hipotesis ekonomi.  
**Features**  
A. Descriptive Statistics:  
* Mean.  
* Median.  
* Mode.  
* Minimum.  
* Maximum.  
* Range.  
* Variance.  
* Standard deviation.  
* Coefficient of variation.  
* Percentile.  
* Quantile.  
* Skewness.  
* Kurtosis.  
B. Distribution Analysis:  
* Normal distribution.  
* Log-normal distribution.  
* Student-t distribution.  
* Empirical distribution.  
* Heavy-tail detection.  
* Outlier detection.  
C. Statistical Testing:  
* T-test.  
* Z-test.  
* ANOVA.  
* Chi-square.  
* Mann-Whitney.  
* Kruskal-Wallis.  
* Jarque-Bera.  
* Shapiro-Wilk.  
* ADF.  
* KPSS.  
* Ljung-Box.  
* Breusch-Pagan.  
* Durbin-Watson.  
* Variance Inflation Factor.  
D. Regression Analysis:  
* Simple linear regression.  
* Multiple linear regression.  
* Polynomial regression.  
* Ridge regression.  
* Lasso regression.  
* Elastic Net.  
* Quantile regression.  
* Robust regression.  
E. Regression Diagnostics:  
* R-squared.  
* Adjusted R-squared.  
* Coefficients.  
* P-values.  
* Confidence intervals.  
* Residual analysis.  
* Multicollinearity.  
* Heteroskedasticity.  
* Autocorrelation.  
* Model stability.  
**Economic interpretation**  
Sistem tidak boleh hanya menampilkan output statistik.  
Contoh:  
Jika regression menunjukkan bahwa perubahan FX berhubungan dengan perubahan import cost, sistem harus menjelaskan:  
* Besarnya koefisien.  
* Satuan koefisien.  
* Signifikansi statistik.  
* Confidence interval.  
* Periode observasi.  
* Kecocokan model.  
* Keterbatasan model.  
* Apakah hubungan masuk akal secara ekonomi.  
Jangan menyimpulkan hubungan kausal dari regresi observasional biasa.  
  
**P4.04 – ECONOMIC CYCLE ANALYSIS**  
**Objective**  
Mengidentifikasi fase siklus ekonomi dan perubahan momentum perekonomian.  
**Features**  
A. Economic Cycle:  
* Expansion.  
* Peak.  
* Contraction.  
* Trough.  
* Recovery.  
B. Business Cycle Indicators:  
* Leading indicators.  
* Coincident indicators.  
* Lagging indicators.  
C. Economic Momentum:  
* Growth acceleration.  
* Growth deceleration.  
* Inflation acceleration.  
* Inflation deceleration.  
* Employment momentum.  
* Consumption momentum.  
D. Cycle Analysis:  
* Historical cycle comparison.  
* Cycle duration.  
* Cycle amplitude.  
* Cycle synchronization.  
* Sector cycle.  
* Country cycle.  
E. Economic Dashboard:  
* Growth and inflation quadrant.  
* Business cycle map.  
* Economic momentum index.  
* Leading indicator dashboard.  
* Cycle transition probability.  
**Output**  
Sistem harus menjelaskan:  
* Indonesia berada dalam fase apa berdasarkan metode yang digunakan.  
* Indikator apa yang mendukung kesimpulan.  
* Apakah momentum membaik atau melemah.  
* Apakah pertumbuhan dan inflasi bergerak searah atau berlawanan.  
* Industri mana yang cenderung diuntungkan.  
* Industri mana yang rentan.  
* Apa implikasi bagi revenue, cost, investment, dan cash flow perusahaan.  
Jangan menentukan fase ekonomi berdasarkan satu indikator saja.  
  
**P4.05 – ECONOMIC REGIME & STRUCTURAL BREAK DETECTION**  
**Objective**  
Mengidentifikasi perubahan karakteristik ekonomi yang dapat menyebabkan model historis tidak lagi relevan.  
**Features**  
A. Regime Detection:  
* Growth regime.  
* Inflation regime.  
* Interest rate regime.  
* FX volatility regime.  
* Commodity regime.  
* Liquidity regime.  
B. Methods:  
* Threshold-based regime.  
* Markov Switching.  
* Hidden Markov Model.  
* Change-point detection.  
* Bai-Perron structural break.  
* CUSUM.  
* Rolling parameter stability.  
C. Structural Break:  
* Mean shift.  
* Variance shift.  
* Trend break.  
* Parameter instability.  
* Relationship breakdown.  
D. Regime Transition:  
* Current regime.  
* Previous regime.  
* Transition probability.  
* Duration.  
* Historical analogues.  
**Narrative**  
Jelaskan:  
* Regime yang sedang berlangsung.  
* Perbedaan dengan regime sebelumnya.  
* Indikator pemicu.  
* Probability atau confidence level.  
* Potensi dampak terhadap forecasting.  
* Apakah model lama perlu diperbarui.  
* Dampak terhadap financial assumptions perusahaan.  
Probabilitas regime harus berasal dari model yang benar-benar dijalankan. Jangan membuat probabilitas buatan.  
  
**P4.06 – ECONOMIC EVENT STUDY**  
**Objective**  
Menganalisis dampak peristiwa ekonomi, kebijakan, dan gejolak pasar terhadap indikator ekonomi dan kinerja industri.  
**Features**  
A. Event Classification:  
* Monetary policy announcement.  
* Fiscal policy.  
* Inflation release.  
* GDP release.  
* FX shock.  
* Commodity shock.  
* Geopolitical events.  
* Trade policy.  
* Supply chain disruption.  
* Financial crisis.  
B. Event Window:  
* Pre-event.  
* Event date.  
* Post-event.  
* Short-term.  
* Medium-term.  
* Long-term.  
C. Analysis:  
* Before-after comparison.  
* Interrupted time series.  
* Event study.  
* Difference-in-differences.  
* Synthetic control where appropriate.  
* Abnormal return analysis for market data where appropriate.  
D. Impact Mapping:  
* Economic indicator.  
* Industry.  
* Financial driver.  
* Company exposure.  
* Financial outcome.  
**Narrative**  
Tampilkan:  
1. Apa peristiwanya?  
2. Kapan terjadi?  
3. Indikator yang terdampak.  
4. Seberapa besar perubahan.  
5. Berapa lama dampaknya bertahan.  
6. Apakah dampak bersifat sementara atau persisten?  
7. Faktor lain yang mungkin menjelaskan perubahan.  
8. Apa pelajaran untuk perusahaan?  
Jangan menganggap perubahan setelah event sebagai akibat event secara otomatis. Gunakan counterfactual atau desain identifikasi yang sesuai.  
  
**P4.07 – CROSS-COUNTRY ECONOMIC COMPARISON**  
**Objective**  
Membangun perbandingan ekonomi Indonesia dengan negara lain secara terstandardisasi.  
**Coverage**  
Indonesia, ASEAN, Asia-Pacific, G20, major economies, emerging markets, dan developed markets.  
**Features**  
* GDP growth comparison.  
* Inflation comparison.  
* Interest rate comparison.  
* FX stability.  
* Fiscal indicators.  
* Government debt.  
* Current account.  
* Trade balance.  
* Labor market.  
* Productivity.  
* Commodity dependency.  
* Purchasing power.  
* Sovereign risk indicators.  
* Country economic ranking.  
* Country clustering.  
**Normalization**  
Pastikan:  
* Currency consistency.  
* PPP versus nominal comparison.  
* Common observation period.  
* Different release frequency.  
* Data source comparability.  
* Base-year consistency.  
* Seasonal adjustment status.  
**Narrative**  
Sistem harus menjelaskan:  
* Posisi Indonesia relatif terhadap negara pembanding.  
* Kelebihan dan kelemahan indikator ekonomi.  
* Perubahan posisi dari waktu ke waktu.  
* Risiko kompetitif.  
* Potensi opportunity.  
* Implikasi terhadap investasi, ekspor, impor, supply chain, dan cost structure.  
Jangan membuat ranking negara tanpa metodologi, periode, dan sumber data yang jelas.  
  
**P4.08 – INDUSTRY ECONOMIC RESEARCH**  
**Objective**  
Menganalisis bagaimana perubahan ekonomi memengaruhi sektor industri.  
**Industry Coverage**  
* Manufacturing.  
* Mining.  
* Energy.  
* Agriculture.  
* Plantation.  
* Transportation.  
* Logistics.  
* Construction.  
* Property.  
* Consumer goods.  
* Retail.  
* Food and beverage.  
* Banking.  
* Telecommunications.  
* Technology.  
* Healthcare.  
* Automotive.  
* Tourism.  
**Features**  
A. Industry Indicators:  
* Industry growth.  
* Demand growth.  
* Input price.  
* Output price.  
* Wage trend.  
* Productivity.  
* Capacity utilization.  
* Trade exposure.  
* Import dependency.  
* Commodity exposure.  
B. Industry Economics:  
* Revenue drivers.  
* Cost drivers.  
* Margin sensitivity.  
* Demand elasticity.  
* Pricing power.  
* Industry cycle.  
* Competitive exposure.  
C. Industry Benchmark:  
* Growth.  
* Profit margin.  
* Cost intensity.  
* Labor intensity.  
* Energy intensity.  
* Capital intensity.  
* Import intensity.  
D. Industry Risk:  
* FX exposure.  
* Inflation exposure.  
* Interest rate exposure.  
* Commodity exposure.  
* Demand risk.  
* Regulatory risk.  
**Narrative**  
Untuk setiap industri, jelaskan:  
* Kondisi industri saat ini.  
* Demand and supply.  
* Faktor pertumbuhan.  
* Faktor tekanan biaya.  
* Margin outlook.  
* Economic exposure.  
* Industry opportunity.  
* Industry threats.  
* Recommended business response.  
Bedakan data industri resmi, data perusahaan, estimasi, dan asumsi.  
  
**P4.09 – ECONOMIC RESEARCH WORKSPACE**  
**Objective**  
Membangun institutional research workspace yang menggabungkan data, model, grafik, hipotesis, dan narasi analisis.  
**Features**  
* Research projects.  
* Research folders.  
* Research notes.  
* Economic hypothesis.  
* Indicator selection.  
* Data visualization.  
* Statistical analysis.  
* Model execution.  
* Chart builder.  
* Evidence library.  
* Source references.  
* Research versioning.  
* Collaboration.  
* Review and approval.  
* Research publication.  
* PDF export.  
* XLSX export.  
**Research workflow**  
1. Define research question.  
2. Identify economic variables.  
3. Collect evidence.  
4. Validate data.  
5. Formulate hypothesis.  
6. Select analytical method.  
7. Run calculations.  
8. Interpret findings.  
9. Evaluate limitations.  
10. Develop conclusions.  
11. Generate recommendations.  
12. Review and publish.  
Setiap research report harus memiliki reproducible methodology dan data snapshot atau vintage reference.  
  
**P4.10 – CUSTOM ECONOMIC INDICATOR BUILDER**  
**Objective**  
Memungkinkan pengguna membangun indikator ekonomi khusus berdasarkan kombinasi indikator yang tersedia.  
**Features**  
* Indicator formula builder.  
* Variable selection.  
* Weight assignment.  
* Normalization.  
* Frequency alignment.  
* Lag and lead transformation.  
* Rolling calculation.  
* Composite index.  
* Custom economic score.  
* Indicator versioning.  
* Backtesting.  
* Validation.  
* Publication.  
**Examples**  
Economic Pressure Index.  
Import Cost Pressure Index.  
Consumer Purchasing Power Index.  
Labor Cost Pressure Index.  
Business Cycle Momentum Index.  
Commodity Exposure Index.  
FX Vulnerability Index.  
Industrial Economic Stress Index.  
**Governance**  
Custom indicators harus memiliki:  
* Definition.  
* Formula.  
* Source indicators.  
* Weights.  
* Units.  
* Frequency.  
* Base period.  
* Normalization method.  
* Calculation version.  
* Validation results.  
* Owner.  
* Approval status.  
Jangan memberikan label resmi kepada custom index yang dibuat perusahaan.  
  
**BAGIAN C – NARRATIVE ANALYSIS INTELLIGENCE ENGINE**  
**6. MANDATORY FIVE-LEVEL NARRATIVE**  
Bangun Narrative Analysis Engine sebagai komponen lintas modul.  
Setiap analisis penting harus menghasilkan lima tingkat narrative.  
**LEVEL 1 – DESCRIPTIVE**  
Tujuan: menjelaskan apa yang terjadi.  
Wajib memuat:  
* Current condition.  
* Latest value.  
* Previous value.  
* Absolute change.  
* Percentage change.  
* Historical comparison.  
* Trend direction.  
* Data period.  
* Source.  
Contoh:  
"Inflasi Indonesia mengalami kenaikan dibandingkan periode sebelumnya. Kenaikan ini menunjukkan tekanan harga yang mulai menguat. Namun, untuk menilai apakah tekanan tersebut bersifat luas atau hanya berasal dari kelompok komoditas tertentu, diperlukan analisis berdasarkan komponen penyusun inflasi."  
**LEVEL 2 – DIAGNOSTIC**  
Tujuan: menjelaskan mengapa perubahan terjadi.  
Wajib memuat:  
* Potential drivers.  
* Contribution analysis.  
* Variable relationship.  
* Historical pattern.  
* Leading and lagging factors.  
* Alternative explanations.  
* Confidence level.  
Contoh:  
"Kenaikan inflasi berpotensi dipengaruhi oleh harga pangan, energi, biaya transportasi, dan nilai tukar. Hasil analisis perlu memisahkan kontribusi masing-masing komponen agar perusahaan tidak salah mengidentifikasi sumber tekanan biaya."  
**LEVEL 3 – CAUSAL**  
Tujuan: menguji mekanisme hubungan.  
Wajib memuat:  
* Economic hypothesis.  
* Identification strategy.  
* Model specification.  
* Control variables.  
* Estimated effect.  
* Confidence interval.  
* Robustness.  
* Limitations.  
Contoh:  
"Hubungan antara pelemahan rupiah dan kenaikan biaya impor perlu diuji dengan mempertimbangkan harga kontrak, waktu pembelian, inventory lag, dan kebijakan hedging. Dengan demikian, estimasi tidak langsung menganggap seluruh perubahan kurs diteruskan menjadi kenaikan biaya."  
**LEVEL 4 – PREDICTIVE**  
Tujuan: memperkirakan apa yang mungkin terjadi.  
Wajib memuat:  
* Forecast horizon.  
* Base case.  
* Upside case.  
* Downside case.  
* Forecast interval.  
* Model performance.  
* Key assumptions.  
* Leading indicators.  
* Risk triggers.  
Contoh:  
"Jika tekanan kurs dan harga bahan baku berlanjut, biaya pengadaan berpotensi meningkat dalam beberapa periode mendatang. Besarnya dampak bergantung pada proporsi impor, jadwal pembelian, kontrak pemasok, dan kemampuan perusahaan melakukan penyesuaian harga."  
**LEVEL 5 – PRESCRIPTIVE**  
Tujuan: memberikan tindakan yang dapat dilakukan.  
Wajib memuat:  
* Strategic implications.  
* Financial implications.  
* Recommended actions.  
* Priority.  
* Expected impact.  
* Cost of action.  
* Responsible owner.  
* Execution timeline.  
* Monitoring KPI.  
* Trigger for reassessment.  
Contoh:  
"Perusahaan sebaiknya mengevaluasi kembali kebijakan pembelian bahan baku impor, memetakan eksposur mata uang, dan melakukan simulasi sensitivitas harga. Untuk pengadaan yang memiliki risiko tinggi, manajemen dapat mempertimbangkan diversifikasi supplier atau negosiasi kontrak harga. Keputusan hedging harus mempertimbangkan biaya, kebijakan risiko, dan eksposur aktual."  
**7. NARRATIVE WRITING STANDARDS**  
Gunakan Bahasa Indonesia yang:  
* Persuasif.  
* Sederhana.  
* Natural.  
* Profesional.  
* Mudah dipahami manajemen.  
* Tidak bertele-tele.  
* Tetap mempertahankan istilah teknis ekonomi dan keuangan.  
Jangan hanya menghasilkan daftar angka.  
Setiap angka penting harus diterjemahkan menjadi makna ekonomi dan bisnis.  
Hindari:  
* Klaim tanpa evidence.  
* Rekomendasi generik.  
* Kalimat berulang.  
* Kesimpulan absolut dari model yang lemah.  
* Istilah teknis tanpa penjelasan.  
* Kepastian palsu.  
Bedakan secara eksplisit:  
* Observed facts.  
* Model estimates.  
* Hypotheses.  
* Forecasts.  
* Scenario assumptions.  
* Recommendations.  
  
**BAGIAN D – ECONOMIC TRANSMISSION & FINANCIAL INTEGRATION**  
**8. MACRO-TO-FINANCIAL CONNECTION**  
Setiap modul Phase 4 harus dapat dihubungkan dengan economic drivers pada Finance OS.  
Contoh mapping:  
USD/IDR:  
* Import cost.  
* Foreign currency liabilities.  
* Supplier payable.  
* Inventory cost.  
* FX gain/loss.  
Inflation:  
* Raw material.  
* Labor.  
* Logistics.  
* Operating expenses.  
* Consumer purchasing power.  
* Selling price.  
Interest Rate:  
* Interest expense.  
* Debt service.  
* Working capital financing.  
* Investment hurdle rate.  
* CAPEX.  
Commodity:  
* Procurement cost.  
* Energy expense.  
* Transportation cost.  
* Production margin.  
GDP:  
* Demand.  
* Sales volume.  
* Revenue growth.  
* Capacity utilization.  
Labor:  
* Payroll.  
* Wage inflation.  
* Productivity.  
* Labor cost per unit.  
Semua mapping harus mempertimbangkan actual company exposure, bukan hanya asumsi industri.  
**9. FINANCIAL OUTPUT**  
Sediakan analytical impact view untuk:  
* Revenue.  
* COGS.  
* Gross Profit.  
* Gross Margin.  
* OPEX.  
* EBITDA.  
* EBIT.  
* Net Income.  
* Operating Cash Flow.  
* Working Capital.  
* Inventory.  
* Accounts Payable.  
* Accounts Receivable.  
* Debt.  
* Interest Expense.  
* CAPEX.  
Pisahkan:  
* Historical actual.  
* Estimated impact.  
* Forecast.  
* Scenario simulation.  
Jangan otomatis mengubah actual accounting records.  
  
**BAGIAN E – DATABASE & API**  
**10. DATABASE DESIGN**  
Audit existing schema terlebih dahulu.  
Gunakan existing economic data warehouse dan master data.  
Tambahkan schema hanya jika diperlukan.  
Target logical entities:  
* economic_indicator_calculations.  
* economic_statistical_results.  
* economic_correlation_results.  
* economic_regression_models.  
* economic_regression_results.  
* economic_cycle_assessments.  
* economic_regime_results.  
* economic_structural_breaks.  
* economic_events.  
* economic_event_studies.  
* country_comparisons.  
* industry_research.  
* industry_benchmarks.  
* research_projects.  
* research_hypotheses.  
* research_notes.  
* research_evidence.  
* research_reports.  
* custom_indicators.  
* custom_indicator_components.  
* custom_indicator_versions.  
* custom_indicator_results.  
* analytics_jobs.  
* analytics_job_logs.  
* narrative_analyses.  
* analysis_methodology.  
* analysis_model_versions.  
Setiap result harus menyimpan:  
* Organization scope.  
* Indicator references.  
* Observation period.  
* Data vintage.  
* Calculation method.  
* Model version.  
* Parameters.  
* Result values.  
* Unit.  
* Execution timestamp.  
* Source references.  
* Validation status.  
* Created by.  
Gunakan JSONB hanya untuk parameter atau metadata yang memang dinamis. Data inti yang sering difilter dan direlasikan harus menggunakan kolom terstruktur.  
**11. API ARCHITECTURE**  
Gunakan existing API conventions.  
Target endpoints:  
GET /api/economic-analytics/indicators  
POST /api/economic-analytics/indicators/calculate  
POST /api/economic-analytics/correlation/run  
POST /api/economic-analytics/statistics/run  
POST /api/economic-analytics/regression/run  
POST /api/economic-analytics/cycles/analyze  
POST /api/economic-analytics/regimes/detect  
POST /api/economic-analytics/events/analyze  
GET /api/economic-analytics/countries/compare  
GET /api/economic-analytics/industries  
POST /api/economic-analytics/research/create  
POST /api/economic-analytics/research/analyze  
POST /api/economic-analytics/custom-indicators  
POST /api/economic-analytics/narratives/generate  
GET /api/economic-analytics/jobs/{id}  
POST /api/economic-analytics/jobs/{id}/cancel  
Endpoint di atas merupakan logical API contract. Sesuaikan dengan router, versioning, dan convention existing repository.  
Implementasikan:  
* Request validation.  
* Response schema.  
* Pagination.  
* Authorization.  
* Rate limiting.  
* Job execution.  
* Idempotency where appropriate.  
* Error handling.  
* Audit logging.  
Analisis berat harus berjalan sebagai background jobs.  
  
**BAGIAN F – UI/UX**  
**12. NAVIGATION**  
Buat navigasi:  
ECONOMIC ANALYTICS  
1. Analytics Overview.  
2. Indicator Calculation.  
3. Correlation Analysis.  
4. Statistical Analysis.  
5. Economic Cycle.  
6. Regime Detection.  
7. Event Study.  
8. Country Comparison.  
9. Industry Research.  
10. Research Workspace.  
11. Custom Indicator Builder.  
12. Narrative Intelligence.  
13. Financial Transmission.  
**13. ANALYTICS OVERVIEW DASHBOARD**  
Dashboard harus memuat:  
* Economic Analytics Summary.  
* Key Economic Indicators.  
* Growth Momentum.  
* Inflation Momentum.  
* Correlation Highlights.  
* Statistical Anomalies.  
* Current Economic Regime.  
* Recent Economic Events.  
* Country Comparison.  
* Industry Risk.  
* Research Insights.  
* Financial Impact Signals.  
* Data Quality Indicators.  
Gunakan:  
* Time-series charts.  
* Correlation heatmaps.  
* Scatter plots.  
* Regression diagnostics.  
* Distribution charts.  
* Economic quadrant.  
* Cycle maps.  
* Country comparison charts.  
* Industry sensitivity matrices.  
Setiap grafik harus memiliki:  
* Title.  
* Indicator definitions.  
* Unit.  
* Frequency.  
* Period.  
* Source.  
* Data vintage.  
* Methodology.  
* Tooltip.  
* Filter.  
* Export capability.  
Jangan menggunakan chart dekoratif yang tidak terhubung dengan data sebenarnya.  
**14. ANALYSIS DETAIL PAGE**  
Setiap modul detail memiliki tab:  
1. Overview.  
2. Data.  
3. Analytics.  
4. Visualization.  
5. Narrative.  
6. Methodology.  
7. Financial Impact.  
8. Research Notes.  
9. History.  
10. Export.  
  
**BAGIAN G – QUALITY ASSURANCE**  
**15. TESTING**  
Wajib mengimplementasikan:  
* Formula unit tests.  
* Statistical validation.  
* Correlation validation.  
* Regression diagnostics tests.  
* Stationarity tests.  
* Time-series alignment tests.  
* Structural break validation.  
* Event window validation.  
* Cross-country normalization tests.  
* Custom indicator calculation tests.  
* Narrative evidence tests.  
* API tests.  
* Database integration tests.  
* RLS and RBAC tests.  
* Regression tests.  
* E2E tests.  
Gunakan test fixtures dengan expected results yang diketahui.  
Validasi perhitungan terhadap independent reference implementation jika memungkinkan.  
Jangan menyatakan hasil benar hanya karena kode berhasil dieksekusi.  
**16. PERFORMANCE**  
Gunakan:  
* Background workers.  
* Query optimization.  
* Caching.  
* Batch calculations.  
* Materialized views where justified.  
* Asynchronous report generation.  
* Pagination.  
* Calculation reuse.  
Jangan menghitung ulang seluruh historical series setiap kali dashboard dibuka jika hasilnya dapat disimpan dan di-versioning.  
**17. SECURITY**  
* Enforce tenant isolation.  
* Enforce RBAC.  
* Enforce RLS.  
* Validate user inputs.  
* Secure research documents.  
* Protect API credentials.  
* Restrict exports.  
* Audit sensitive calculations.  
* Prevent cross-tenant data leakage.  
* Ensure AI tools follow user authorization.  
  
**BAGIAN H – MODULE REGISTRY**  
**18. MANDATORY MODULE STATUS TRACKING**  
Gunakan existing Development Center.  
Daftarkan seluruh modul:  
P4.01 Indicator Calculation Engine. P4.02 Economic Correlation Analysis. P4.03 Statistical Analysis Engine. P4.04 Economic Cycle Analysis. P4.05 Economic Regime & Structural Break Detection. P4.06 Economic Event Study. P4.07 Cross-Country Economic Comparison. P4.08 Industry Economic Research. P4.09 Economic Research Workspace. P4.10 Custom Economic Indicator Builder.  
Setiap modul wajib mempunyai:  
* Submodule registry.  
* Feature registry.  
* Database status.  
* Backend status.  
* API status.  
* Frontend status.  
* Logic status.  
* Integration status.  
* Testing status.  
* Documentation status.  
* Completion percentage.  
* Evidence.  
* Missing features.  
* Dependencies.  
Gunakan status:  
NOT_STARTED. IN_PROGRESS. PARTIAL. COMPLETED. BLOCKED. NEEDS_REVIEW.  
Jangan menghapus modul yang belum dibuat dari dashboard.  
Semua sepuluh modul harus langsung terlihat dalam Development Center.  
Status COMPLETED hanya jika acceptance criteria telah terpenuhi dan evidence pengujian tersedia.  
  
**BAGIAN I – EXECUTION WORKFLOW**  
**19. IMPLEMENTATION ORDER**  
Kerjakan Phase 4 menggunakan urutan:  
STEP 1: Audit Phase 0–3 dan seluruh dependency.  
STEP 2: Buat technical architecture dan implementation plan.  
STEP 3: Implementasikan P4.01.  
STEP 4: Implementasikan P4.02.  
STEP 5: Implementasikan P4.03.  
STEP 6: Implementasikan P4.04.  
STEP 7: Implementasikan P4.05.  
STEP 8: Implementasikan P4.06.  
STEP 9: Implementasikan P4.07.  
STEP 10: Implementasikan P4.08.  
STEP 11: Implementasikan P4.09.  
STEP 12: Implementasikan P4.10.  
STEP 13: Integrasikan seluruh modul dengan Narrative Analysis Engine.  
STEP 14: Integrasikan analytical outputs dengan Enterprise Finance & Cost Intelligence OS.  
STEP 15: Jalankan seluruh testing.  
STEP 16: Update Development Center.  
STEP 17: Buat Phase 4 Completion Report.  
Jangan melompati dependency critical.  
Jika context atau batas eksekusi tidak mencukupi, simpan implementation progress dan lanjutkan dari checkpoint berikutnya.  
**20. FINAL DELIVERABLES**  
Hasil akhir wajib mencakup:  
1. Working Economic Analytics Dashboard.  
2. Ten Functional Analytics Modules.  
3. Economic Calculation Library.  
4. Statistical Analysis Engine.  
5. Correlation Engine.  
6. Regression Engine.  
7. Economic Cycle Engine.  
8. Regime Detection Engine.  
9. Event Study Engine.  
10. Country Comparison Engine.  
11. Industry Research Engine.  
12. Research Workspace.  
13. Custom Indicator Builder.  
14. Narrative Analysis Engine.  
15. Financial Transmission Integration.  
16. Database Migrations.  
17. API Documentation.  
18. Automated Test Suite.  
19. Module Registry Updates.  
20. Technical Documentation.  
21. Phase 4 Development Report.  
**21. DEFINITION OF DONE**  
Phase 4 baru dinyatakan selesai apabila:  
* Seluruh 10 modul terdaftar.  
* Seluruh critical submodules berfungsi.  
* Data terhubung dengan Phase 2.  
* Indicator master terhubung dengan Phase 3.  
* Formula calculations tervalidasi.  
* Statistical outputs tervalidasi.  
* Correlation dan regression dapat dijalankan.  
* Economic cycle analysis berfungsi.  
* Regime detection mempunyai model evidence.  
* Event study mempunyai methodology.  
* Country comparison menggunakan basis yang sebanding.  
* Industry analysis mempunyai sumber dan metodologi.  
* Research workspace menyimpan research.  
* Custom indicator dapat dihitung dan diuji.  
* Five-level narrative tersedia.  
* Financial impact mapping tersedia.  
* Semua hasil memiliki evidence dan provenance.  
* RLS dan RBAC tervalidasi.  
* Regression tests lulus.  
* Development Center diperbarui berdasarkan evidence.  
Jangan mengklaim Phase 4 selesai jika masih terdapat critical acceptance criteria yang gagal.  
**22. START EXECUTION**  
MULAI SEKARANG.  
Jalankan audit dependency Phase 0–3.  
Kemudian implementasikan Phase 4 secara menyeluruh berdasarkan urutan di atas.  
Prioritaskan functional implementation, economic correctness, financial relevance, analytical transparency, dan narrative quality.  
Jangan berhenti pada pembuatan UI.  
Pastikan setiap insight dapat ditelusuri dari narrative menuju angka, formula, model, data, dan sumber aslinya.  
