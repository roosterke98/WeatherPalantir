using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WeatherPalantir.Entities.Entity
{

    [Table("DimTime", Schema = "dm")]
    public class DimTime
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int TimeKey { get; set; }

        [Column(TypeName = "datetime")]
        public DateTime Datetime { get; set; }

        public DateOnly Date { get; set; }

        public int Year { get; set; }

        public int Month { get; set; }

        public int Day { get; set; }

        public int Hour { get; set; }
    }
}
