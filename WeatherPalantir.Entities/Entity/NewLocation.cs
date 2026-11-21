using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>
    /// Az új helyszínek betöltési sora (meta.NewLocation). Az alkalmazás <c>Pending</c> állapotban veszi fel a sort,
    /// az ETL dolgozza fel és állítja át az állapotát.
    /// </summary>
    [Table("NewLocation", Schema = "meta")]
    public class NewLocation
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int QueueId { get; set; }

        [Precision(9, 6)]
        public decimal Latitude { get; set; }

        [Precision(9, 6)]
        public decimal Longitude { get; set; }

        /// <summary>Az ország ISO alpha-2 kódja.</summary>
        [StringLength(10)]
        public string CountryCode { get; set; } = "";

        [StringLength(100)]
        public string? CityName { get; set; }

        [StringLength(20)]
        public string Status { get; set; } = "Pending";

        /// <summary>A felvétel ideje; az adatbázis alapértéke (GETDATE()) tölti ki.</summary>
        [Column(TypeName = "datetime")]
        public DateTime RequestDate { get; set; }

        [Column(TypeName = "datetime")]
        public DateTime? FinishDate { get; set; }

        public string? ErrorMessage { get; set; }

        [StringLength(200)]
        public string? Locality { get; set; }

        [StringLength(200)]
        public string? City { get; set; }
    }
}
