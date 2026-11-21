namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>Egy tag (pl. régió) egy periódusban: a mérőszámok aggregált értékei és az alapjukul szolgáló helyszínek, órák száma.</summary>
    public class CubeRowDto
    {
        public DateTime? Period { get; set; }
        public string MemberKey { get; set; } = "";
        public string MemberName { get; set; } = "";
        public int LocationCount { get; set; }
        public int HourCount { get; set; }
        public Dictionary<string, double?> Values { get; set; } = [];
    }
}
