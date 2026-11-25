using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;
using WeatherPalantir.Data;
using WeatherPalantir.Entities.Dto.Location;
using WeatherPalantir.Entities.Dto.Region;
using WeatherPalantir.Entities.Dto.WeatherCondition;
using WeatherPalantir.Entities.Entity;

namespace WeatherPalantir.Logic
{
    /// <summary>A dimenziótáblák (helyszín, régió, időjárási viszony) lekérdezése.</summary>
    public class DimensionLogic
    {
        Repository<DimLocation> locationRepository;
        Repository<DimRegion> regionRepository;
        Repository<DimWeatherCondition> conditionRepository;

        public DimensionLogic(Repository<DimLocation> locationRepository, Repository<DimRegion> regionRepository,
            Repository<DimWeatherCondition> conditionRepository)
        {
            this.locationRepository = locationRepository;
            this.regionRepository = regionRepository;
            this.conditionRepository = conditionRepository;
        }

        public async Task<List<LocationViewDto>> ReadLocationsAsync(CancellationToken ct)
        {
            var query = from l in locationRepository.GetAll()
                        orderby l.Name
                        select new LocationViewDto
                        {
                            LocationKey = l.LocationKey,
                            Name = l.Name,
                            Latitude = (double)l.Latitude,
                            Longitude = (double)l.Longitude,
                            RegionKey = l.RegionKey,
                            RegionName = l.Region!.RegionName,
                            CountryCode = l.Region!.CountryCode,
                            CountryName = l.Region!.CountryName,
                            IsActive = l.IsActive,
                            Locality = l.Locality,
                            City = l.City
                        };
            return await query.ToListAsync(ct);
        }

        public async Task<List<RegionViewDto>> ReadRegionsAsync(CancellationToken ct)
        {
            var query = from r in regionRepository.GetAll()
                        orderby r.CountryCode, r.RegionName
                        select new RegionViewDto
                        {
                            RegionKey = r.RegionKey,
                            CountryCode = r.CountryCode,
                            RegionName = r.RegionName,
                            CountryName = r.CountryName
                        };
            return await query.ToListAsync(ct);
        }

        public async Task<List<WeatherConditionViewDto>> ReadWeatherConditionsAsync(CancellationToken ct)
        {
            return await conditionRepository.GetAll()
                .OrderBy(w => w.WeatherConditionKey)
                .Select(w => new WeatherConditionViewDto
                {
                    WeatherConditionKey = w.WeatherConditionKey,
                    Description = w.Description,
                    Severity = w.Severity
                })
                .ToListAsync(ct);
        }

        /// <summary>Megkeresi azt a régiót (megye / tartomány), amelynek határán belül a pont esik.</summary>
        public async Task<RegionViewDto?> FindRegionAsync(double latitude, double longitude, CancellationToken ct)
        {
            // A geography pont koordinátasorrendje: X = hosszúság, Y = szélesség.
            var point = new Point(longitude, latitude) { SRID = 4326 };
            var query = from r in regionRepository.GetAll()
                        where r.Boundary.Intersects(point)
                        select new RegionViewDto
                        {
                            RegionKey = r.RegionKey,
                            CountryCode = r.CountryCode,
                            RegionName = r.RegionName,
                            CountryName = r.CountryName
                        };
            return await query.FirstOrDefaultAsync(ct);
        }
    }
}
