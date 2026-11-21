using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>
    /// A ténytábla (dm.FactWeather): helyszínenként és óránként egy sor a mért vagy előrejelzett értékekkel.
    /// A mértékek mind decimal(8,2) típusúak, kivéve a légnyomást, a telítési hiányt és a párolgást.
    /// </summary>
    [Table("FactWeather", Schema = "dm")]
    public class FactWeather
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public long FactKey { get; set; }

        [StringLength(10)]
        public string TimeKey { get; set; } = "";

        public int LocationKey { get; set; }

        public int? WeatherConditionKey { get; set; }

        public bool IsForecast { get; set; }

        [Precision(8, 2)] public decimal? Temperature { get; set; }
        [Precision(8, 2)] public decimal? ApparentTemperature { get; set; }
        [Precision(8, 2)] public decimal? Precipitation { get; set; }
        [Precision(8, 2)] public decimal? PrecipitationProbability { get; set; }
        [Precision(8, 2)] public decimal? Rain { get; set; }
        [Precision(8, 2)] public decimal? Snowfall { get; set; }
        [Precision(8, 2)] public decimal? WindDirection { get; set; }
        [Precision(8, 2)] public decimal? WindSpeed { get; set; }
        [Precision(8, 2)] public decimal? WindGusts { get; set; }
        [Precision(8, 2)] public decimal? DirectNormalIrradiance { get; set; }
        [Precision(8, 2)] public decimal? DiffuseHorizontalIrradiance { get; set; }
        [Precision(8, 2)] public decimal? ShortwaveRadiation { get; set; }
        [Precision(8, 2)] public decimal? RelativeHumidity { get; set; }
        [Precision(8, 2)] public decimal? DewPoint { get; set; }
        [Precision(8, 2)] public decimal? CloudCover { get; set; }
        [Precision(8, 2)] public decimal? Visibility { get; set; }
        [Precision(6, 2)] public decimal? SurfacePressure { get; set; }
        [Precision(5, 2)] public decimal? VapourPressureDeficit { get; set; }
        [Precision(5, 2)] public decimal? Evapotranspiration { get; set; }

        public virtual DimTime? Time { get; set; }

        public virtual DimLocation? Location { get; set; }

        public virtual DimWeatherCondition? WeatherCondition { get; set; }
    }
}
