using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>Az időjárási viszony dimenzió (dm.DimWeatherCondition): WMO kód, leírás és súlyosság.</summary>
    [Table("DimWeatherCondition", Schema = "dm")]
    public class DimWeatherCondition
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int WeatherConditionKey { get; set; }

        [StringLength(100)]
        public string Description { get; set; } = "";

        [StringLength(50)]
        public string Severity { get; set; } = "";
    }
}
