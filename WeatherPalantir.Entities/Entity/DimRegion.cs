using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using NetTopologySuite.Geometries;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>A régió (megye, tartomány) dimenzió (dm.DimRegion) a határvonalával együtt.</summary>
    [Table("DimRegion", Schema = "dm")]
    public class DimRegion
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int RegionKey { get; set; }

        /// <summary>Az ország ISO alpha-3 kódja.</summary>
        [StringLength(3)]
        public string CountryCode { get; set; } = "";

        [StringLength(100)]
        public string RegionName { get; set; } = "";

        /// <summary>A régió határa (SQL Server geography, SRID 4326).</summary>
        public Geometry Boundary { get; set; } = null!;

        public virtual CountryDictionary? Country { get; set; }

        public virtual ICollection<DimLocation>? Locations { get; set; }
    }
}
