ISAAC Backend (`isaac-backend`)

ISAAC stands for Integrated Seismic & Atmospheric Alert Core – a predictive alert engine for regional risk forecasting. It synthesizes real-time seismic, volcanic, solar, and atmospheric data to generate actionable alerts (risk score + advisory level).



🌍 What It Does

ISAAC:
- Pulls real USGS, NOAA, satellite, and historical data
- Normalizes and fuses geophysical indicators (e.g. solar Bz, foreshocks, tremors)
- Computes a real-time riskScore and alert level (🟢, 🟡, 🟠, 🔴)
- Returns structured API responses for dashboards or public apps
- Supports manual override and future ML-based corrections



⚙️ Developer Setup

1. Clone the repo
git clone https://github.com/your-name/isaac-backend.git
cd isaac-backend

2. Install dependencies
npm install

3. Create .env from template
cp .env.example .env

Fill in real values or leave defaults

4. Run daily pipeline manually
node cron/run-daily.js

5. Serve API endpoints locally (e.g. via SvelteKit or Vercel dev)
Required Files & Structure:

isaac-backend/
├── src/
│   ├── api/           # API routes: /latest, /forecast, /feedback
│   ├── config.js      # Validated ENV loader
│   ├── data/          # Cached and historical report JSON
│   ├── logic/         # Core formula engine
│   ├── ml/            # (Future) ML integration
│   └── utils/         # Helpers (decay, normalize, logger)
├── cron/
│   └── run-daily.js   # Scheduled data ingestion + risk calculation
├── .env
├── vercel.json
├── package.json
🧠 Risk Calculation Formula (V6.1)
ISAAC’s Sentinel Omega Risk Index blends multiple factors:


riskScore = 
    (S × wS) + (T × wT) + (M × wM) +
    (Bz × wBz × decay) +
    (X × wX × decay) +
    (A × wA) + (Qf × wQf) +
    (ET × wET) + (L × wL) +
    (Gt × wGt) + (Cr × wCr) +
    (Fo × wFo × Fo_pattern_score) +
    (V × wV)
V: Volcanic score = (SO2 / 500) × (1 + ΔCr / 2) × (Fo_v / 10) + 0.5 × VEI_hist

Fo Pattern: Derived from foreshock clustering, b-values, and hypocenter migration

Decay functions: Account for time since last event

Weights: Tuned per region (src/logic/weights.js)

🚨 Alert Levels
Level	Range	Meaning	Emoji
🔴 Red	850+	High chance of major quake or eruption	🔴
🟠 Orange	500–849	Elevated risk, M6.0+ possible soon	🟠
🟡 Yellow	250–499	Advisory – tension building	🟡
🟢 Green	<250	Normal geologic background activity	🟢

🛰️ API Endpoints
Endpoint	Description
/api	Metadata and current risk score
/api/latest	Full structured risk snapshot
/api/forecast	Time-decayed risk projection
/api/feedback	Accepts structured user feedback (POST)

Example call:

curl https://your-deployment.vercel.app/api/latest

🔮 Future Plans
✅ Replace all mock data with real API fetchers (done)

🚧 Integrate machine learning correction layer (optional toggle)

🔔 Push alerts to subscribed endpoints

📈 Add web dashboard for real-time visualization

📡 Add more sensors: GNSS, atmospheric radar, ground deformation

🧾 License
MIT © 