namespace WeatherPalantir.Entities.Dto.Region
{
    public class RegionViewDto
    {
        public int RegionKey { get; set; }
        public string CountryCode { get; set; } = "";
        public string RegionName { get; set; } = "";
        public string? CountryName { get; set; }
    }
}
