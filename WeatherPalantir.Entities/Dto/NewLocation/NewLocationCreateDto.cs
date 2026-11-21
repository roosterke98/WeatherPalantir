namespace WeatherPalantir.Entities.Dto.NewLocation
{
    /// <summary>Új helyszín felvétele a betöltési sorba (a keresőből vagy a térképre kattintva).</summary>
    public class NewLocationCreateDto
    {
        public double Latitude { get; set; }
        public double Longitude { get; set; }

        /// <summary>Az ország ISO alpha-2 kódja.</summary>
        public string CountryCode { get; set; } = "";

        public string? CityName { get; set; }

        /// <summary>A fordított geokódolás (BigDataCloud) „locality” értéke: település / településrész.</summary>
        public string? Locality { get; set; }

        /// <summary>A fordított geokódolás „city” értéke: város vagy járás.</summary>
        public string? City { get; set; }
    }
}
