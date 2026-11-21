using WeatherPalantir.Data;
using WeatherPalantir.Entities.Dto.Weather;
using WeatherPalantir.Entities.Helpers;

namespace WeatherPalantir.Logic
{
    /// <summary>Az adattárház (dm séma) elemző lekérdezései: kocka, időjárási viszonyok, szélrózsa, eloszlás.</summary>
    public class WeatherLogic
    {
        WeatherRepository repository;

        public WeatherLogic(WeatherRepository repository)
        {
            this.repository = repository;
        }

        public Task<CubeResultDto> ReadCubeAsync(CubeQuery query, IReadOnlyList<MeasureDefinition> measures, CancellationToken ct)
        {
            return repository.QueryCubeAsync(query, measures, ct);
        }

        public Task<List<ConditionCountDto>> ReadConditionCountsAsync(CubeQuery query, CancellationToken ct)
        {
            return repository.GetConditionCountsAsync(query, ct);
        }

        public Task<List<ConditionSeriesRowDto>> ReadConditionSeriesAsync(CubeQuery query, CancellationToken ct)
        {
            return repository.GetConditionSeriesAsync(query, ct);
        }

        public Task<List<WindRoseCellDto>> ReadWindRoseAsync(CubeQuery query, CancellationToken ct)
        {
            return repository.GetWindRoseAsync(query, ct);
        }

        public Task<List<HistogramRowDto>> ReadHistogramAsync(CubeQuery query, MeasureDefinition measure, double binWidth, CancellationToken ct)
        {
            return repository.GetHistogramAsync(query, measure, binWidth, ct);
        }

        public Task<DataRangeDto> ReadDataRangeAsync(CancellationToken ct)
        {
            return repository.GetDataRangeAsync(ct);
        }
    }
}
