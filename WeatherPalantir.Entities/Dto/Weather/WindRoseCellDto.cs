namespace WeatherPalantir.Entities.Dto.Weather
{
    /// <summary>A szélrózsa egy cellája: égtáj-szektor × szélsebesség-sáv, órák száma.</summary>
    public class WindRoseCellDto
    {
        public int Sector { get; set; }
        public int SpeedBand { get; set; }
        public int Hours { get; set; }
    }
}
