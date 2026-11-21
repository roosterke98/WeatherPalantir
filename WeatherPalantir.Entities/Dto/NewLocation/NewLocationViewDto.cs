namespace WeatherPalantir.Entities.Dto.NewLocation
{
    /// <summary>A betöltési sor (meta.NewLocation) egy eleme.</summary>
    public class NewLocationViewDto
    {
        public int QueueId { get; set; }
        public double Latitude { get; set; }
        public double Longitude { get; set; }
        public string CountryCode { get; set; } = "";
        public string? CityName { get; set; }
        public string Status { get; set; } = "";
        public DateTime RequestDate { get; set; }
        public DateTime? FinishDate { get; set; }
        public string? ErrorMessage { get; set; }
        public string? Locality { get; set; }
        public string? City { get; set; }
    }
}
