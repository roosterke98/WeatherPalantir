using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using NetTopologySuite.Simplify;
using WeatherPalantir.Data;
using WeatherPalantir.Entities.Entity;
using WeatherPalantir.Logic.Helpers;

namespace WeatherPalantir.Logic
{
    /// <summary>
    /// A dm.DimRegion geography határaiból GeoJSON FeatureCollection-t állít elő a térképhez, országonként.
    /// Egy ország határai memóriában gyorsítótárazódnak; a kulcs része az ország régióinak aktuális állapota
    /// (darabszám, legnagyobb kulcs, nevek lenyomata), így az ETL által utólag betöltött vagy módosított
    /// ország a következő kérésnél újraindítás nélkül megjelenik.
    /// </summary>
    public class RegionGeoJsonLogic
    {
        /// <summary>Egy szélességi fok hossza méterben (az egyszerűsítési tűréshez).</summary>
        private const double MetersPerDegree = 111_320;

        Repository<DimRegion> regionRepository;
        Repository<CountryDictionary> countryRepository;
        IMemoryCache cache;
        IConfiguration config;

        public RegionGeoJsonLogic(Repository<DimRegion> regionRepository, Repository<CountryDictionary> countryRepository,
            IMemoryCache cache, IConfiguration config)
        {
            this.regionRepository = regionRepository;
            this.countryRepository = countryRepository;
            this.cache = cache;
            this.config = config;
        }

        /// <summary>A megadott országok régióhatárai; üres lista esetén az összes országé.</summary>
        public async Task<object> ReadFeatureCollectionAsync(IReadOnlyCollection<string> countries, CancellationToken ct)
        {
            // A régiók kulcsai és nevei (a határok nélkül) olcsón lekérdezhetők; ebből készül az országonkénti lenyomat.
            var regions = await regionRepository.GetAll()
                .Select(r => new { r.CountryCode, r.RegionKey, r.RegionName })
                .ToListAsync(ct);

            var versions = regions
                .GroupBy(r => r.CountryCode)
                .Where(g => countries.Count == 0 || countries.Contains(g.Key, StringComparer.OrdinalIgnoreCase))
                .OrderBy(g => g.Key)
                .Select(g => new
                {
                    CountryCode = g.Key,
                    Version = $"{g.Count()}-{g.Max(r => r.RegionKey)}-{string.Join("|", g.OrderBy(r => r.RegionKey).Select(r => $"{r.RegionKey}:{r.RegionName}")).GetHashCode()}"
                })
                .ToList();

            var features = new List<object>();
            foreach (var v in versions)
            {
                features.AddRange(await ReadCountryFeaturesAsync(v.CountryCode, v.Version, ct));
            }

            return new { type = "FeatureCollection", features };
        }

        private async Task<List<object>> ReadCountryFeaturesAsync(string countryCode, string version, CancellationToken ct)
        {
            var key = $"regions-geojson:{countryCode}:{version}";
            if (cache.TryGetValue(key, out List<object>? cached) && cached != null) return cached;

            var regions = await (from r in regionRepository.GetAll()
                                 where r.CountryCode == countryCode
                                 join c in countryRepository.GetAll() on r.CountryCode equals c.Alpha3Code into countries
                                 from c in countries.DefaultIfEmpty()
                                 orderby r.RegionKey
                                 select new { r.RegionKey, r.RegionName, r.CountryCode, DictionaryName = c.CountryName, r.Boundary })
                                .ToListAsync(ct);

            // Egyes országok határai rendkívül részletesek (régiónként több tízezer pont), ezért egyszerűsítjük őket.
            // A Douglas–Peucker algoritmus ugyanaz, mint a SQL Server geography Reduce() metódusáé.
            // A tűrés méterben van megadva, a geometria fokban: egy szélességi fok ~111 km.
            var tolerance = config.GetValue("Map:BoundaryReduceMeters", 250.0) / MetersPerDegree;

            var features = regions.Select(r => (object)new
            {
                type = "Feature",
                id = r.RegionKey,
                properties = new
                {
                    regionKey = r.RegionKey,
                    regionName = r.RegionName,
                    countryCode = r.CountryCode,
                    countryName = CountryNames.Of(r.CountryCode, r.DictionaryName)
                },
                geometry = new
                {
                    type = "MultiPolygon",
                    coordinates = GeoJsonConverter.ToMultiPolygon(tolerance > 0 ? DouglasPeuckerSimplifier.Simplify(r.Boundary, tolerance) : r.Boundary)
                }
            }).ToList();

            // A régi állapotok kulcsai maguktól kiöregednek.
            cache.Set(key, features, new MemoryCacheEntryOptions { SlidingExpiration = TimeSpan.FromHours(6) });
            return features;
        }
    }
}
