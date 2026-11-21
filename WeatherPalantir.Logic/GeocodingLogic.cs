using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using WeatherPalantir.Entities.Dto.Geocoding;
using WeatherPalantir.Logic.Helpers;

namespace WeatherPalantir.Logic
{
    /// <summary>
    /// Az Open-Meteo Geocoding API (geocoding-api.open-meteo.com) hívása. A találatokat kiegészíti azzal,
    /// hogy a pont az adattárház melyik régiójába (dm.DimRegion) esik. Ha egyikbe sem (új ország),
    /// a helyszín ettől még felvehető – az ETL tölti be az új ország régióhatárait.
    /// </summary>
    public class GeocodingLogic
    {
        HttpClient http;
        DimensionLogic dimensionLogic;
        NewLocationLogic newLocationLogic;
        ILogger<GeocodingLogic> logger;

        public GeocodingLogic(HttpClient http, DimensionLogic dimensionLogic, NewLocationLogic newLocationLogic, ILogger<GeocodingLogic> logger)
        {
            this.http = http;
            this.dimensionLogic = dimensionLogic;
            this.newLocationLogic = newLocationLogic;
            this.logger = logger;
        }

        public async Task<List<GeocodingResultDto>> SearchAsync(string name, int count, string? countryCode, string language, CancellationToken ct)
        {
            var url = $"v1/search?name={Uri.EscapeDataString(name)}&count={Math.Clamp(count, 1, 20)}&language={Uri.EscapeDataString(language)}&format=json";
            if (!string.IsNullOrWhiteSpace(countryCode)) url += $"&countryCode={Uri.EscapeDataString(countryCode)}";

            GeocodingResponse? response;
            try
            {
                response = await http.GetFromJsonAsync<GeocodingResponse>(url, ct);
            }
            catch (HttpRequestException ex)
            {
                logger.LogWarning(ex, "Open-Meteo geocoding hívás sikertelen: {Name}", name);
                throw new GeocodingUnavailableException("Az Open-Meteo Geocoding API jelenleg nem érhető el.", ex);
            }

            var results = new List<GeocodingResultDto>();
            foreach (var g in response?.Results ?? [])
            {
                var region = await dimensionLogic.FindRegionAsync(g.Latitude, g.Longitude, ct);
                var tracked = await newLocationLogic.IsTrackedAsync(g.Latitude, g.Longitude, ct);
                results.Add(new GeocodingResultDto
                {
                    Id = g.Id,
                    Name = g.Name,
                    Latitude = g.Latitude,
                    Longitude = g.Longitude,
                    CountryCode = g.CountryCode,
                    Country = g.Country,
                    Admin1 = g.Admin1,
                    Admin2 = g.Admin2,
                    Population = g.Population,
                    Elevation = g.Elevation,
                    RegionKey = region?.RegionKey,
                    RegionName = region?.RegionName,
                    Supported = region != null,
                    AlreadyTracked = tracked
                });
            }
            return results;
        }

        private class GeocodingResponse
        {
            [JsonPropertyName("results")] public List<GeocodingItem>? Results { get; set; }
        }

        private class GeocodingItem
        {
            [JsonPropertyName("id")] public long Id { get; set; }
            [JsonPropertyName("name")] public string Name { get; set; } = "";
            [JsonPropertyName("latitude")] public double Latitude { get; set; }
            [JsonPropertyName("longitude")] public double Longitude { get; set; }
            [JsonPropertyName("elevation")] public double? Elevation { get; set; }
            [JsonPropertyName("country_code")] public string? CountryCode { get; set; }
            [JsonPropertyName("country")] public string? Country { get; set; }
            [JsonPropertyName("admin1")] public string? Admin1 { get; set; }
            [JsonPropertyName("admin2")] public string? Admin2 { get; set; }
            [JsonPropertyName("population")] public int? Population { get; set; }
        }
    }
}
