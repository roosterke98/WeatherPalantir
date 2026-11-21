namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>Egy időjárási viszony óraszáma egy periódusban (a viszonyok időbeli megoszlásához).</summary>
    public class ConditionSeriesRowDto
    {
        public DateTime? Period { get; set; }
        public int? WeatherConditionKey { get; set; }
        public string Description { get; set; } = "";
        public string? Severity { get; set; }
        public int Hours { get; set; }
    }
}
