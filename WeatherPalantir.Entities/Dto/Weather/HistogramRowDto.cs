namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>Egy mérőszám gyakorisági eloszlásának egy osztálya: a <c>Bin</c>-edik, rögzített szélességű sávba eső órák száma.</summary>
    public class HistogramRowDto
    {
        public string MemberKey { get; set; } = "";
        public string MemberName { get; set; } = "";
        public int Bin { get; set; }
        public int Hours { get; set; }
    }
}
