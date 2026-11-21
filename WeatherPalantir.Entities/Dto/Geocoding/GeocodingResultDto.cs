namespace WeatherPalantir.Entities.Dto.Geocoding
{
    /// <summary>Az Open-Meteo Geocoding API egy találata, kiegészítve az adattárház régió-illesztésével.</summary>
    public class GeocodingResultDto
    {
        public long Id { get; set; }
        public string Name { get; set; } = "";
        public double Latitude { get; set; }
        public double Longitude { get; set; }
        public string? CountryCode { get; set; }
        public string? Country { get; set; }
        public string? Admin1 { get; set; }
        public string? Admin2 { get; set; }
        public int? Population { get; set; }
        public double? Elevation { get; set; }
        public int? RegionKey { get; set; }
        public string? RegionName { get; set; }

        /// <summary>Igaz, ha a pont egy már nyilvántartott régióba esik (különben új országot / régiót jelent).</summary>
        public bool Supported { get; set; }

        public bool AlreadyTracked { get; set; }
    }
}
