using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace WeatherPalantir.Entities.Entity
{
    /// <summary>Az országkódok szótára (meta.CountryDictionary): alpha-2, alpha-3 és numerikus ISO kód.</summary>
    [Table("CountryDictionary", Schema = "meta")]
    public class CountryDictionary
    {
        [Key]
        [StringLength(2)]
        public string Alpha2Code { get; set; } = "";

        [StringLength(3)]
        public string Alpha3Code { get; set; } = "";

        [StringLength(100)]
        public string CountryName { get; set; } = "";

        public int? NumericCode { get; set; }
    }
}
