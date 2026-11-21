using WeatherPalantir.Entities.Helpers;

namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>
    /// Egy OLAP-jellegű lekérdezés leírása: időbeli és térbeli részletességi szint (roll-up / drill-down),
    /// valamint a dimenziók menti szűrések (slice / dice).
    /// </summary>
    public class CubeQuery
    {
        public DateTime From { get; set; }
        public DateTime To { get; set; }
        public TimeGrain Grain { get; set; } = TimeGrain.Day;
        public GeoLevel Level { get; set; } = GeoLevel.Region;
        public DataKind Kind { get; set; } = DataKind.All;
        public List<string> Measures { get; set; } = [];
        public List<int> LocationKeys { get; set; } = [];
        public List<int> RegionKeys { get; set; } = [];
        public List<string> CountryCodes { get; set; } = [];
        public List<int> ConditionKeys { get; set; } = [];
    }
}
