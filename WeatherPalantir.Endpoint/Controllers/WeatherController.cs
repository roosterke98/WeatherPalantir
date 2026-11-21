using Microsoft.AspNetCore.Mvc;
using WeatherPalantir.Endpoint.Helpers;
using WeatherPalantir.Entities.Dto.Weather;
using WeatherPalantir.Entities.Helpers;
using WeatherPalantir.Logic;

namespace WeatherPalantir.Endpoint.Controllers
{
    /// <summary>Az adattárház (dm séma) elemző lekérdezései.</summary>
    [ApiController]
    [Route("api/weather")]
    public class WeatherController : ControllerBase
    {
        WeatherLogic logic;

        public WeatherController(WeatherLogic logic)
        {
            this.logic = logic;
        }

        /// <summary>
        /// OLAP kocka lekérdezés: a megadott idő- (grain) és földrajzi (level) szintre aggregált mérőszámok,
        /// a szűrők (slice/dice) figyelembevételével.
        /// </summary>
        [HttpGet("cube")]
        public async Task<ActionResult<CubeResultDto>> Cube([FromQuery] CubeQueryParameters parameters, CancellationToken ct)
        {
            if (!parameters.TryBuild(requireMeasures: true, out var query, out var measures, out var error))
                return InvalidQuery(error!);
            return Ok(await logic.ReadCubeAsync(query, measures, ct));
        }

        /// <summary>Időjárási viszonyok (WMO kód) gyakorisága órákban a kiválasztott szeletben.</summary>
        [HttpGet("conditions")]
        public async Task<ActionResult<IEnumerable<ConditionCountDto>>> Conditions([FromQuery] CubeQueryParameters parameters, CancellationToken ct)
        {
            if (!parameters.TryBuild(requireMeasures: false, out var query, out _, out var error))
                return InvalidQuery(error!);
            return Ok(await logic.ReadConditionCountsAsync(query, ct));
        }

        /// <summary>Az időjárási viszonyok óraszáma periódusonként (grain), a súlyosság szerinti csoportosításhoz is.</summary>
        [HttpGet("conditions/series")]
        public async Task<ActionResult<IEnumerable<ConditionSeriesRowDto>>> ConditionSeries([FromQuery] CubeQueryParameters parameters, CancellationToken ct)
        {
            if (!parameters.TryBuild(requireMeasures: false, out var query, out _, out var error))
                return InvalidQuery(error!);
            return Ok(await logic.ReadConditionSeriesAsync(query, ct));
        }

        /// <summary>Szélrózsa adatai: 16 szektor × 5 sebességsáv (0–5, 5–15, 15–25, 25–40, 40+ km/h).</summary>
        [HttpGet("windrose")]
        public async Task<ActionResult<IEnumerable<WindRoseCellDto>>> WindRose([FromQuery] CubeQueryParameters parameters, CancellationToken ct)
        {
            if (!parameters.TryBuild(requireMeasures: false, out var query, out _, out var error))
                return InvalidQuery(error!);
            return Ok(await logic.ReadWindRoseAsync(query, ct));
        }

        /// <summary>
        /// Egy paraméter óránkénti értékeinek gyakorisági eloszlása tagonként; a <paramref name="bin"/> az osztályok
        /// szélessége a paraméter mértékegységében (pl. szélsebességnél km/h).
        /// </summary>
        [HttpGet("histogram")]
        public async Task<ActionResult<IEnumerable<HistogramRowDto>>> Histogram([FromQuery] CubeQueryParameters parameters, [FromQuery] double bin = 1, CancellationToken ct = default)
        {
            if (!parameters.TryBuild(requireMeasures: true, out var query, out var measures, out var error))
                return InvalidQuery(error!);
            if (measures.Count != 1 || measures[0].Aggregation == Aggregation.Vector)
                return InvalidQuery("Az eloszláshoz pontosan egy, nem irány jellegű paramétert kell megadni.");
            if (!(bin > 0) || double.IsInfinity(bin))
                return InvalidQuery("Az osztályszélességnek (bin) pozitív számnak kell lennie.");
            return Ok(await logic.ReadHistogramAsync(query, measures[0], bin, ct));
        }

        [HttpGet("range")]
        public async Task<DataRangeDto> Range(CancellationToken ct)
        {
            return await logic.ReadDataRangeAsync(ct);
        }

        private ActionResult InvalidQuery(string message)
        {
            return Problem(title: "Érvénytelen lekérdezés", detail: message, statusCode: StatusCodes.Status400BadRequest);
        }
    }
}
