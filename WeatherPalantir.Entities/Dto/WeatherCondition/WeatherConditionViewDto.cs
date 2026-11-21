namespace WeatherPalantir.Entities.Dto.WeatherCondition
{
    public class WeatherConditionViewDto
    {
        public int WeatherConditionKey { get; set; }
        public string Description { get; set; } = "";
        public string Severity { get; set; } = "";
    }
}
