namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>Egy időjárási viszony óraszáma a kiválasztott szeletben.</summary>
    public class ConditionCountDto
    {
        public int? WeatherConditionKey { get; set; }
        public string Description { get; set; } = "";
        public string? Severity { get; set; }
        public int Hours { get; set; }
    }
}
