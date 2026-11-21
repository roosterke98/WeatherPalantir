using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>Az idő dimenzió (dm.DimTime) órás felbontásban.</summary>
    [Table("DimTime", Schema = "dm")]
    public class DimTime
    {
        [Key]
        [StringLength(10)]
        public string TimeKey { get; set; } = "";

        [Column(TypeName = "datetime")]
        public DateTime Datetime { get; set; }

        public DateOnly Date { get; set; }

        public int Year { get; set; }

        public int Month { get; set; }

        public int Day { get; set; }

        public int Hour { get; set; }
    }
}
