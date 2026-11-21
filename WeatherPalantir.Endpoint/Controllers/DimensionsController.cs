using Microsoft.AspNetCore.Mvc;
using WeatherPalantir.Entities.Dto.Location;
using WeatherPalantir.Entities.Dto.Region;
using WeatherPalantir.Entities.Dto.WeatherCondition;
using WeatherPalantir.Entities.Helpers;
using WeatherPalantir.Logic;

namespace WeatherPalantir.Endpoint.Controllers
{
    /// <summary>A dimenziótáblák és a paraméter-metaadatok lekérdezése.</summary>
    [ApiController]
    [Route("api")]
    public class DimensionsController : ControllerBase
    {
        DimensionLogic logic;
        RegionGeoJsonLogic geoJsonLogic;

        public DimensionsController(DimensionLogic logic, RegionGeoJsonLogic geoJsonLogic)
        {
            this.logic = logic;
            this.geoJsonLogic = geoJsonLogic;
        }

        /// <summary>Az elemezhető időjárási paraméterek, aggregálási módjuk és javasolt megjelenítésük.</summary>
        [HttpGet("measures")]
        public IEnumerable<object> GetMeasures()
        {
            return Measures.All.Select(m => new
            {
                m.Key,
                m.Label,
                m.Unit,
                Aggregation = m.Aggregation.ToString().ToLowerInvariant(),
                m.Chart,
                m.MapEncodings,
                m.ColorScheme,
                m.Group
            });
        }

        [HttpGet("locations")]
        public async Task<IEnumerable<LocationViewDto>> GetLocations(CancellationToken ct)
        {
            return await logic.ReadLocationsAsync(ct);
        }

        [HttpGet("regions")]
        public async Task<IEnumerable<RegionViewDto>> GetRegions(CancellationToken ct)
        {
            return await logic.ReadRegionsAsync(ct);
        }

        /// <summary>
        /// A régiók (megyék, tartományok) határai GeoJSON formátumban a térképes megjelenítéshez.
        /// A <c>countries</c> paraméterben (vesszővel elválasztott alpha-3 kódok) megadott országokra szűkíthető,
        /// így a kliens csak a ténylegesen megjelenített országok határait tölti le.
        /// </summary>
        [HttpGet("regions/geojson")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<object> GetRegionGeoJson([FromQuery] string? countries, CancellationToken ct)
        {
            var codes = (countries ?? string.Empty).Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            return await geoJsonLogic.ReadFeatureCollectionAsync(codes, ct);
        }

        [HttpGet("conditions")]
        public async Task<IEnumerable<WeatherConditionViewDto>> GetConditions(CancellationToken ct)
        {
            return await logic.ReadWeatherConditionsAsync(ct);
        }
    }
}
