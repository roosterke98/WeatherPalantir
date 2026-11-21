using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>A helyszín dimenzió (dm.DimLocation). Az ETL tölti; a település és a város a fordított geokódolásból származik.</summary>
    [Table("DimLocation", Schema = "dm")]
    public class DimLocation
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int LocationKey { get; set; }

        [StringLength(100)]
        public string? Name { get; set; }

        [Precision(9, 6)]
        public decimal Latitude { get; set; }

        [Precision(9, 6)]
        public decimal Longitude { get; set; }

        public int? RegionKey { get; set; }

        public bool IsActive { get; set; }

        /// <summary>Település / településrész.</summary>
        [StringLength(200)]
        public string? Locality { get; set; }

        /// <summary>Város vagy járás.</summary>
        [StringLength(200)]
        public string? City { get; set; }

        public virtual DimRegion? Region { get; set; }
    }
}
