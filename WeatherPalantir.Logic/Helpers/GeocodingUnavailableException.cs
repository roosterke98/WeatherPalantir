namespace WeatherPalantir.Logic.Helpers
{
    /// <summary>Az Open-Meteo Geocoding API nem érhető el (hálózati vagy szerverhiba).</summary>
    public class GeocodingUnavailableException : Exception
    {
        public GeocodingUnavailableException(string message, Exception inner) : base(message, inner)
        {
        }
    }
}
