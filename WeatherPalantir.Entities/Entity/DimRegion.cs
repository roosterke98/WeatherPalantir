using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using NetTopologySuite.Geometries;

namespace WeatherPalantir.Entities.Entity
{

    [Table("DimRegion", Schema = "dm")]
    public class DimRegion
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int RegionKey { get; set; }

        [StringLength(3)]
        public string CountryCode { get; set; } = "";

        [StringLength(100)]
        public string? CountryName { get; set; }

        [StringLength(100)]
        public string RegionName { get; set; } = "";

        public Geometry Boundary { get; set; } = null!;

        public virtual ICollection<DimLocation>? Locations { get; set; }
    }
}
