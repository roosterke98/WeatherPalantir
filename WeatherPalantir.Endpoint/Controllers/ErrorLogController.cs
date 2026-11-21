using Microsoft.AspNetCore.Mvc;
using WeatherPalantir.Entities.Dto.ErrorLog;
using WeatherPalantir.Logic;

namespace WeatherPalantir.Endpoint.Controllers
{
    /// <summary>Az ETL (SSIS) folyamat által a meta.ErrorLog táblába írt hibák lekérdezése.</summary>
    [ApiController]
    [Route("api/errorlog")]
    public class ErrorLogController : ControllerBase
    {
        ErrorLogLogic logic;

        public ErrorLogController(ErrorLogLogic logic)
        {
            this.logic = logic;
        }

        [HttpGet]
        public async Task<IEnumerable<ErrorLogViewDto>> Get([FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] string? package,
            [FromQuery] string? search, [FromQuery] int top = 500, CancellationToken ct = default)
        {
            return await logic.ReadAsync(from, to, package, search, top, ct);
        }

        [HttpGet("packages")]
        public async Task<IEnumerable<string>> Packages(CancellationToken ct)
        {
            return await logic.ReadPackagesAsync(ct);
        }
    }
}
