# WeatherPalantír
Thesis project's webapplication. Past weather and forecast analysis connected to Datawarehouse

Meteorológiai adattárház (MS SQL, `Weather` adatbázis, `dm` csillagséma) fölé épülő elemző webalkalmazás.

## A solution felépítése

| Projekt | Szerep |
|---|---|
| `WeatherPalantir.Entities` | Modellek: DTO-k, felsorolások, a paraméterek (mértékek) nyilvántartása |
| `WeatherPalantir.Data` | Adatelérés (Dapper, Microsoft.Data.SqlClient): OLAP-lekérdezések, dimenziók, `meta` táblák |
| `WeatherPalantir.Logic` | Üzleti logika: geokódolás (Open-Meteo), régióhatárok GeoJSON-ná alakítása |
| `WeatherPalantir.Endpoint` | ASP.NET Core (.NET 10) REST API, a lebuildelt kliens kiszolgálása |
| `WeatherPalantir.Client` | React 19 + D3.js 7 kliens (Vite) |

Függőségek: `Endpoint` → `Logic` → `Data` → `Entities`.

## Futtatás

Fejlesztői mód (két terminál):

```bash
cd WeatherPalantir.Endpoint
dotnet run --launch-profile http          # http://localhost:5262
```

```bash
cd WeatherPalantir.Client
npm install
npm run dev                               # http://localhost:5173 (a /api hívásokat a Vite továbbítja)
```

Éles mód: `npm run build` a klienst a `WeatherPalantir.Endpoint/wwwroot` mappába fordítja,
így a `dotnet run` után az alkalmazás egyben elérhető a http://localhost:5262 címen.

A kapcsolati sztring a `WeatherPalantir.Endpoint/appsettings.json` fájlban található (`ConnectionStrings:Weather`).

## API végpontok

| Végpont | Leírás |
|---|---|
| `GET /api/measures` | Paraméterek: aggregálás módja, ajánlott grafikon, térképes megjelenítés |
| `GET /api/locations`, `/api/regions`, `/api/conditions` | Dimenziók (DimLocation, DimRegion, DimWeatherCondition) |
| `GET /api/regions/geojson` | Régióhatárok (DimRegion.Boundary) GeoJSON-ként |
| `GET /api/weather/range` | Az adattárház időbeli lefedettsége |
| `GET /api/weather/cube` | OLAP kocka: `from`, `to`, `grain` (hour/day/month/year/all), `level` (location/region/country/all), `kind` (all/historical/forecast), `measures`, szűrők: `countries`, `regions`, `locations`, `conditions` |
| `GET /api/weather/conditions` | Időjárási viszonyok gyakorisága |
| `GET /api/weather/windrose` | Szélrózsa (16 szektor × 5 sebességsáv) |
| `GET /api/errorlog`, `/api/errorlog/packages` | ETL hibanapló (meta.ErrorLog) |
| `GET /api/geocoding/search?name=` | Open-Meteo Geocoding API proxy, régió-illesztéssel |
| `GET/POST /api/newlocations` | Betöltési sor (meta.NewLocation) |

### Aggregálás

A kocka kétlépcsős aggregálást végez: először helyszínenként és periódusonként (időbeli roll-up),
majd a választott földrajzi szintre (térbeli roll-up).

- **átlag**: hőmérséklet, páratartalom, sugárzás stb.
- **összeg** időben, átlag helyszínek között: csapadék, eső, hó
- **maximum**: széllökés
- **vektoros átlag**: szélirány

## Felület

A nézetek (Elemzés, Új helyszín, ETL napló) a bal oldali, gombbal elrejthető menüből érhetők el.
A fejlécben világos és sötét mód közt lehet váltani; a választást a böngésző megjegyzi.

- **Elemzés**
  - A térképen egyszerre egy ország látszik, ehhez legfeljebb 3 ország adható hozzá.
  - Kattintás egy megyére: ha több ország látszik, először csak a kattintott ország marad meg.
    A következő kattintás csak a megyét mutatja. Ezután egy helyszínre kattintva a helyszínre szeletel.
  - A szűrősávban kezdő- és záródátum, időbeli és földrajzi szint, adattípus, valamint az elsődleges és másodlagos paraméter választható.
  - A choropleth térkép színskálával mutatja az értékeket. Szélirányhoz irányvonalak, csapadékhoz buborékok tartoznak.
  - Az időcsúszka lejátszható.
  - A KPI kártyák a csúszka aktuális periódusát összegzik.
  - Az időjárási viszonyok grafikonjára kattintva szűrni lehet.
  - Az idősor az időbeli lefúrást (kattintás) és az időszak kijelölését (húzás) támogatja. Szélirány esetén szélrózsa és iránytű jelenik meg.
  - A pivot táblázat paraméterei két lista között mozgathatók, és a tábla CSV-be exportálható.
- **Új helyszín**
  - Typeahead keresés az Open-Meteo Geocoding API-val.
  - A kiválasztott helyszín a `meta.NewLocation` táblába kerül, `Pending` állapotban.
  - Bármely ország helyszíne felvehető. Új ország esetén az ETL tölti be a régióhatárokat is.
  - Az ETL minden óra egészkor fut; a felület mutatja a következő betöltés idejét.
- **ETL napló**
  - A `meta.ErrorLog` bejegyzései szűréssel és napi idővonallal.
