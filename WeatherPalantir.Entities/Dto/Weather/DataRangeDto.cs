namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>Az adattárház időbeli lefedettsége, külön a mért és az előrejelzett adatokra.</summary>
    public class DataRangeDto
    {
        public DateTime? Min { get; set; }
        public DateTime? Max { get; set; }
        public DateTime? HistoricalMax { get; set; }
        public DateTime? ForecastMin { get; set; }
        public DateTime? ForecastMax { get; set; }
    }
}
