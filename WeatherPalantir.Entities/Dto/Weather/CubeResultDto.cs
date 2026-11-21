using WeatherPalantir.Entities.Helpers;

namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>A kocka-lekérdezés eredménye: a periódusok listája és tagonként, periódusonként egy sor.</summary>
    public class CubeResultDto
    {
        public TimeGrain Grain { get; set; }
        public GeoLevel Level { get; set; }
        public List<string> Measures { get; set; } = [];
        public List<DateTime> Periods { get; set; } = [];
        public List<CubeRowDto> Rows { get; set; } = [];
    }
}
