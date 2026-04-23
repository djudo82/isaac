export const externalApiCatalog = [
  {
    id: 'usgs-earthquakes',
    name: 'USGS Earthquake API',
    docs: 'https://earthquake.usgs.gov/fdsnws/event/1/',
    endpoint: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson',
    curl: 'curl "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson"',
    notes: 'Recent earthquakes, magnitudes, coordinates, and timestamps.'
  },
  {
    id: 'noaa-alerts',
    name: 'NOAA Weather Alerts API',
    docs: 'https://www.weather.gov/documentation/services-web-api',
    endpoint: 'https://api.weather.gov/alerts/active',
    curl: 'curl "https://api.weather.gov/alerts/active"',
    notes: 'Active weather warnings and hazard alerts.'
  },
  {
    id: 'noaa-space-weather',
    name: 'NOAA Space Weather API',
    docs: 'https://services.swpc.noaa.gov/json/',
    endpoint: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
    curl: 'curl "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"',
    notes: 'K-index and geomagnetic storm intensity indicators.'
  },
  {
    id: 'open-meteo',
    name: 'Open-Meteo',
    docs: 'https://open-meteo.com/en/docs',
    endpoint: 'https://api.open-meteo.com/v1/forecast?latitude=39.29&longitude=-76.61&hourly=temperature_2m,precipitation',
    curl: 'curl "https://api.open-meteo.com/v1/forecast?latitude=39.29&longitude=-76.61&hourly=temperature_2m,precipitation"',
    notes: 'No-key weather forecast API.'
  },
  {
    id: 'noaa-tides',
    name: 'NOAA Tides & Currents',
    docs: 'https://api.tidesandcurrents.noaa.gov/api/prod/',
    endpoint: 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_level&station=8720218&date=latest&datum=MSL&units=metric&time_zone=gmt&format=json',
    curl: 'curl "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_level&station=8720218&date=latest&datum=MSL&units=metric&time_zone=gmt&format=json"',
    notes: 'Water level and tide metrics.'
  },
  {
    id: 'nasa-neo',
    name: 'NASA NEO API',
    docs: 'https://api.nasa.gov/',
    endpoint: 'https://api.nasa.gov/neo/rest/v1/feed?api_key=DEMO_KEY',
    curl: 'curl "https://api.nasa.gov/neo/rest/v1/feed?api_key=DEMO_KEY"',
    notes: 'Near-earth object approach and hazard classification.'
  },
  {
    id: 'nasa-firms',
    name: 'NASA FIRMS',
    docs: 'https://firms.modaps.eosdis.nasa.gov/',
    endpoint: 'https://firms.modaps.eosdis.nasa.gov/api/',
    curl: 'curl "https://firms.modaps.eosdis.nasa.gov/api/"',
    notes: 'Wildfire hotspot detection.'
  },
  {
    id: 'volcano-rss',
    name: 'Smithsonian Volcano RSS',
    docs: 'https://volcano.si.edu/database/',
    endpoint: 'https://volcano.si.edu/news/WeeklyVolcanoRSS.xml',
    curl: 'curl "https://volcano.si.edu/news/WeeklyVolcanoRSS.xml"',
    notes: 'Volcanic activity and eruption reports.'
  },
  {
    id: 'bgpview',
    name: 'BGPView Outage API',
    docs: 'https://bgpview.docs.apiary.io/',
    endpoint: 'https://api.bgpview.io/status',
    curl: 'curl "https://api.bgpview.io/status"',
    notes: 'Internet routing and outage status.'
  }
];
