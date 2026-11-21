namespace WeatherPalantir.Entities.Dto.Location
{
    /// <summary>Egy helyszín a régiójával és országával együtt.</summary>
    public class LocationViewDto
    {
        public int LocationKey { get; set; }
        public string? Name { get; set; }
        public double Latitude { get; set; }
        public double Longitude { get; set; }
        public int? RegionKey { get; set; }
        public string? RegionName { get; set; }
        public string? CountryCode { get; set; }
        public string? CountryName { get; set; }
        public bool IsActive { get; set; }
        public string? Locality { get; set; }
        public string? City { get; set; }
    }
}
