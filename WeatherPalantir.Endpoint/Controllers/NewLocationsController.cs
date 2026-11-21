using Microsoft.AspNetCore.Mvc;
using WeatherPalantir.Entities.Dto.Geocoding;
using WeatherPalantir.Entities.Dto.NewLocation;
using WeatherPalantir.Logic;
using WeatherPalantir.Logic.Helpers;

namespace WeatherPalantir.Endpoint.Controllers
{
    /// <summary>
    /// Új helyszínek felvétele: a frontend keresőjében kiválasztott települések a meta.NewLocation sorba kerülnek,
    /// ahonnan az ETL folyamat tölti be őket az adattárházba.
    /// </summary>
    [ApiController]
    [Route("api")]
    public class NewLocationsController : ControllerBase
    {
        NewLocationLogic logic;
        GeocodingLogic geocodingLogic;

        public NewLocationsController(NewLocationLogic logic, GeocodingLogic geocodingLogic)
        {
            this.logic = logic;
            this.geocodingLogic = geocodingLogic;
        }

        /// <summary>Typeahead keresés az Open-Meteo Geocoding API-n keresztül.</summary>
        [HttpGet("geocoding/search")]
        public async Task<ActionResult<IEnumerable<GeocodingResultDto>>> Search([FromQuery] string name, [FromQuery] int count = 10,
            [FromQuery] string? countryCode = null, [FromQuery] string language = "hu", CancellationToken ct = default)
        {
            // Az Open-Meteo 1 karakteres keresésre üres listát ad, 2 karakternél pedig csak pontos egyezést.
            if (string.IsNullOrWhiteSpace(name) || name.Trim().Length < 2) return Ok(Array.Empty<GeocodingResultDto>());
            try
            {
                return Ok(await geocodingLogic.SearchAsync(name.Trim(), count, countryCode, language, ct));
            }
            catch (GeocodingUnavailableException ex)
            {
                return Problem(title: "Geocoding hiba", detail: ex.Message, statusCode: StatusCodes.Status502BadGateway);
            }
        }

        [HttpGet("newlocations")]
        public async Task<IEnumerable<NewLocationViewDto>> List(CancellationToken ct)
        {
            return await logic.ReadAsync(ct);
        }

        [HttpPost("newlocations")]
        public async Task<ActionResult<NewLocationViewDto>> Create([FromBody] NewLocationCreateDto dto, CancellationToken ct)
        {
            if (dto.Latitude is < -90 or > 90 || dto.Longitude is < -180 or > 180)
                return Problem(title: "Érvénytelen koordináta", detail: "A szélesség −90 és 90, a hosszúság −180 és 180 közé kell essen.", statusCode: 400);
            if (string.IsNullOrWhiteSpace(dto.CountryCode) || dto.CountryCode.Trim().Length > 10)
                return Problem(title: "Érvénytelen országkód", detail: "Az országkód megadása kötelező.", statusCode: 400);
            if (dto.CityName?.Length > 100 || dto.Locality?.Length > 200 || dto.City?.Length > 200)
                return Problem(title: "Túl hosszú név", detail: "A helyszín neve legfeljebb 100, a település és a város neve legfeljebb 200 karakter lehet.", statusCode: 400);

            // Bármely ország helyszíne felvehető: ha az ország még nem szerepel az adattárházban,
            // az ETL a helyszínnel együtt betölti az ország régióinak (megyéinek) határait is.
            if (await logic.IsTrackedAsync(dto.Latitude, dto.Longitude, ct))
                return Problem(title: "Már szerepel", detail: "Ez a helyszín már szerepel az adattárházban vagy feldolgozásra vár.", statusCode: 409);

            var created = await logic.CreateAsync(dto);
            return CreatedAtAction(nameof(List), null, created);
        }
    }
}
